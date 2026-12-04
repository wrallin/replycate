"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import type { Autotest, AutotestFields, AutotestResult } from "../../api/types";
import { Icon } from "./icons";
import { Button } from "./ui/button";
import { Input, Textarea } from "./ui/field";
import styles from "./debug-autotests.module.css";

type AutotestRun = { state: "running" } | { state: "error" } | { state: "finished"; result: AutotestResult; expanded: boolean };

function AutotestEditor({ test, files, onClose, onSave, onDelete }: {
  test?: Autotest;
  files: string[];
  onClose: () => void;
  onSave: (fields: AutotestFields) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [question, setQuestion] = useState(test?.question ?? "");
  const [requiredFiles, setRequiredFiles] = useState(test?.requiredFiles ?? []);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const savedPaths = test?.requiredFiles ?? [];
  const choices = Array.from(new Set([...savedPaths, ...files]));
  const search = query.trim().toLowerCase();
  const filteredFiles = choices.filter(path => path.toLowerCase().includes(search));
  const canSave = Boolean(question.trim() && requiredFiles.length);

  useEffect(() => { input.current?.focus(); }, []);

  function chooseFile(path: string, selected: boolean) {
    setRequiredFiles(current => selected ? [...current, path] : current.filter(file => file !== path));
  }

  async function submit() {
    if (busy || (!deleting && !canSave)) return;
    setBusy(true);
    setError("");
    try {
      if (deleting && onDelete) await onDelete();
      else await onSave({ question: question.trim(), requiredFiles });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <form className={`entity-form ${styles.editor}`} onSubmit={(event) => {
      event.preventDefault();
      void submit();
    }}>
      {deleting ? <p>Delete this autotest?</p> : (
        <>
          <label>Question
            <Textarea ref={input} value={question} onChange={(event) => setQuestion(event.target.value)} required
              maxLength={2000} rows={2} readOnly={busy} />
          </label>
          <fieldset className={styles.materialPicker} disabled={busy}>
            <legend>Answer must cite</legend>
            {choices.length > 8 && (
              <Input aria-label="Find a material" placeholder="Find a material…" value={query}
                onChange={event => setQuery(event.target.value)} />
            )}
            {filteredFiles.length > 0 ? (
              <div className={styles.materialOptions}>
                {filteredFiles.map(path => {
                  const selected = requiredFiles.includes(path);
                  return (
                    <label className={styles.materialOption} key={path}>
                      <Input variant="plain" type="checkbox" checked={selected} disabled={!selected && requiredFiles.length >= 5}
                        onChange={event => chooseFile(path, event.target.checked)} />
                      <span>{path}</span>
                    </label>
                  );
                })}
              </div>
            ) : <p>{choices.length ? "No matching materials." : "Add a material to the project first."}</p>}
            {choices.length > 5 && <p className="subtle" role="status">{requiredFiles.length} of 5 selected</p>}
          </fieldset>
        </>
      )}
      {error && <p className="error-text" role="alert">{error}</p>}
      <div className={styles.actions}>
        {onDelete && !deleting && <Button variant="ghost" size="compact" type="button" className={styles.delete} disabled={busy}
          onClick={() => { setDeleting(true); setError(""); }}>Delete</Button>}
        <Button size="compact" type="button" disabled={busy}
          onClick={deleting ? () => { setDeleting(false); setError(""); } : onClose}>Cancel</Button>
        <Button variant={deleting ? "danger" : "primary"} size="compact" type="submit"
          disabled={busy || (!deleting && !canSave)}>
          {busy && (deleting ? "Deleting…" : "Saving…")}
          {!busy && (deleting ? "Delete autotest" : "Save autotest")}
        </Button>
      </div>
    </form>
  );
}

function AutotestAnswers({ run }: { run: AutotestRun }) {
  if (run.state === "running") return <p className="subtle">Running…</p>;
  if (run.state === "error") return <p className={styles.error}>Couldn’t run this autotest. Try again.</p>;
  const { live, draft } = run.result;

  return (
    <details className={styles.answers} open={run.expanded || undefined}>
      <summary>
        <span data-passed={live.passed}>Deployed {live.passed ? "passed" : "failed"}</span>
        {draft && <span data-passed={draft.passed}>Staged {draft.passed ? "passed" : "failed"}</span>}
      </summary>
      <div className={styles.comparison}>
        <AutotestAnswer title="Deployed answer" result={live} />
        {draft && <AutotestAnswer title="Staged answer" result={draft} />}
      </div>
    </details>
  );
}

function AutotestAnswer({ title, result }: {
  title: string;
  result: AutotestResult["live"];
}) {
  return (
    <div>
      <h4>{title}</h4>
      <p>{result.answer}</p>
      <dl className={styles.references}>
        <dt>Cited</dt><dd>{result.citedFiles.join(", ") || "None"}</dd>
        {result.missingFiles.length > 0 && <><dt>Missing</dt><dd>{result.missingFiles.join(", ")}</dd></>}
        {result.ambiguousFiles.length > 0 && <>
          <dt>Ambiguous</dt><dd>{result.ambiguousFiles.join(", ")}<br />Edit the autotest and select the exact path.</dd>
        </>}
      </dl>
    </div>
  );
}

export function DebugAutotests({ projectId, revision, hasStagedChanges, initialAutotests, files }: {
  projectId: number;
  revision: string;
  hasStagedChanges: boolean;
  initialAutotests: Autotest[];
  files: string[];
}) {
  const autotestsApi = api.projects({ projectId }).tests;
  const [tests, setTests] = useState(initialAutotests);
  const [editor, setEditor] = useState<string | null>(null);
  const [runs, setRuns] = useState<Record<string, AutotestRun>>({});
  const [progress, setProgress] = useState("");
  const [stale, setStale] = useState(false);
  const running = useRef(false);
  const mounted = useRef(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const editorTrigger = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (editor !== null || !editorTrigger.current) return;
    const trigger = editorTrigger.current;
    editorTrigger.current = null;
    if (trigger.isConnected && !trigger.disabled) {
      trigger.focus();
    } else {
      addButton.current?.focus();
    }
  }, [editor]);

  function openEditor(id: string, trigger: HTMLButtonElement) {
    editorTrigger.current = trigger;
    setEditor(id);
  }

  async function saveAutotest(autotestId: string | undefined, fields: AutotestFields) {
    const response = autotestId !== undefined
      ? await autotestsApi({ autotestId }).put(fields)
      : await autotestsApi.post(fields);
    if (response.status === 409) {
      throw new Error("The tests changed. Reload this page and try again.");
    }
    if (response.error) throw new Error("Couldn’t save this test. Try again.");

    const saved = response.data;
    if (autotestId !== undefined) {
      setTests(current => current.map(item => item.id === autotestId ? saved : item));
    } else {
      setTests(current => [...current, saved]);
    }

    clearResult(saved.id);
    setEditor(null);
  }

  async function deleteAutotest(test: Autotest) {
    const response = await autotestsApi({ autotestId: test.id }).delete();
    if (response.error) throw new Error("Couldn’t delete this test. Try again.");
    setTests((current) => current.filter((item) => item.id !== test.id));
    clearResult(test.id);
    setEditor(null);
  }

  function clearResult(id: string) {
    setRuns((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  async function runAutotests(items: Autotest[], expanded = false) {
    if (running.current || !items.length || stale || editor) return;
    running.current = true;
    if (!expanded) setRuns({});

    try {
      for (const [index, test] of items.entries()) {
        if (!mounted.current) break;
        setProgress(`Running ${index + 1} of ${items.length}…`);
        setRuns((current) => ({ ...current, [test.id]: { state: "running" } }));
        try {
          const response = await autotestsApi({ autotestId: test.id }).run.post({ revision });
          if (!mounted.current) break;
          if (response.status === 409) {
            setStale(true);
            setRuns({});
            break;
          }
          if (response.error) throw response.error;
          const result = response.data;
          setRuns((current) => ({ ...current, [test.id]: { state: "finished", result, expanded } }));
        } catch {
          if (mounted.current) setRuns((current) => ({ ...current, [test.id]: { state: "error" } }));
        }
      }
    } finally {
      running.current = false;
      if (mounted.current) setProgress("");
    }
  }

  const runnableTests = tests.filter(test => test.requiredFiles.length > 0);
  const editing = editor !== null;
  const busy = progress !== "";
  const canRun = !busy && !editing && !stale;

  return (
    <section className={styles.tests} aria-labelledby="debug-autotests-heading">
      <header className={styles.heading}>
        <div>
          <h2 id="debug-autotests-heading">Autotests</h2>
          <p className="subtle">
            {hasStagedChanges ? "Comparing staged and deployed replies." : "Testing the deployed chatbot."}
          </p>
        </div>
        <div className={styles.actions}>
          <Button ref={addButton} type="button" disabled={busy || editing || tests.length >= 30}
            onClick={(event) => openEditor("new", event.currentTarget)}>
            <Icon name="plus" size={16} /> Add autotest
          </Button>
          {tests.length > 0 && <Button type="button" variant="primary" disabled={!canRun || !runnableTests.length}
            onClick={() => void runAutotests(runnableTests)}>Run all</Button>}
        </div>
      </header>
      {progress && <p className="subtle" role="status">{progress}</p>}
      {stale && <div className="load-error" role="alert">
        The project changed. Reload to test the current versions.
        <Button type="button" variant="plain" onClick={() => window.location.reload()}>Reload</Button>
      </div>}
      {tests.length >= 30 && <p className="subtle">30-test limit reached.</p>}
      {editor === "new" && <AutotestEditor files={files} onClose={() => setEditor(null)} onSave={(fields) => saveAutotest(undefined, fields)} />}
      {!tests.length && !editing && <p className="empty-result">No autotests yet.</p>}
      {!!tests.length && (
        <ul className={styles.list}>
          {tests.map(test => {
            if (editor === test.id) {
              return (
                <li key={test.id}>
                  <AutotestEditor test={test} files={files} onSave={fields => saveAutotest(test.id, fields)}
                    onDelete={() => deleteAutotest(test)} onClose={() => setEditor(null)} />
                </li>
              );
            }

            const result = runs[test.id];
            const expectation = test.requiredFiles.length
              ? `Must cite ${test.requiredFiles.join(", ")}`
              : "Edit this test to choose materials.";
            return (
              <li key={test.id}>
                <div className={styles.row}>
                  <div className={styles.question}>
                    <h3>{test.question}</h3>
                    <p className="subtle">{expectation}</p>
                  </div>
                  <div className={styles.actions}>
                    <Button type="button" variant="ghost" size="compact" disabled={busy || editing}
                      aria-label={`Edit test: ${test.question}`} onClick={(event) => openEditor(test.id, event.currentTarget)}>Edit</Button>
                    <Button type="button" size="compact" disabled={!canRun || !test.requiredFiles.length} aria-label={`Run test: ${test.question}`}
                      onClick={() => void runAutotests([test], true)}>Run</Button>
                  </div>
                </div>
                {result && <AutotestAnswers run={result} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
