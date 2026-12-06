"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { archiveSources, searchSources } from "../../api/sources/client";
import type { getProjectSources } from "../../api/sources/server";
import { Icon } from "./icons";
import { MaterialUpload } from "./material-upload";
import { formatMaterialDate, materialError } from "./material-utils";
import { Modal } from "./modal";
import { SourceDialog } from "./source-dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/field";
import "./documents.css";

type Source = NonNullable<Awaited<ReturnType<typeof getProjectSources>>["data"]>[number];

type OpenDocument = { sourceId: number; version?: number; sectionId?: number };

export function Documents({ projectId, sources, stagedIds }: { projectId: number; sources: Source[]; stagedIds: Set<number> }) {
  const router = useRouter();
  const [opened, setOpened] = useState<OpenDocument | null>(null);
  const libraryKey = sources.map(source => source.versions[0]?.id ?? source.id).join(",");

  return (
    <>
      <MaterialUpload projectId={projectId} empty={!sources.length}>
        {sources.length > 0 && <MaterialLibrary key={libraryKey}
          projectId={projectId} sources={sources} stagedIds={stagedIds} onOpen={setOpened} />}
      </MaterialUpload>
      {opened && <SourceDialog projectId={projectId} {...opened} onClose={() => setOpened(null)}
        onChanged={() => router.refresh()} />}
    </>
  );
}

interface Selectable extends Source {
  selected: boolean
}

function MaterialLibrary({ projectId, sources, stagedIds, onOpen }: {
  projectId: number;
  sources: Source[];
  stagedIds: Set<number>;
  onOpen: (document: OpenDocument) => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Awaited<ReturnType<typeof searchSources>>["data"]>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectables, setSelectables] = useState<Selectable[]>(() =>
    sources.map(source => ({ ...source, selected: false }))
  );
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [archiveError, setArchiveError] = useState("");
  const selectedIds: number[] = [];
  for (const material of selectables) {
    if (material.selected) selectedIds.push(material.id);
  }
  const count = selectedIds.length;
  const requestId = useRef(0);

  let searchCaption = "No matching passages. Try a different phrase.";
  if (hits && hits.length > 0) {
    const label = hits.length === 1 ? "passage" : "passages";
    searchCaption = `${hits.length} matching ${label}`;
  }

  function changeQuery(value: string) {
    requestId.current++;
    setQuery(value);
    setHits(null);
    setError("");
    setLoading(false);
  }

  async function search() {
    if (!query.trim() || loading) return;
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const result = await searchSources(projectId, query.trim());
      if (id !== requestId.current) return;
      if (result.error) setError("Couldn’t search your materials. Try again.");
      else setHits(result.data);
    } catch {
      if (id === requestId.current) setError("Check your connection and try again.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }

  function setSelected(selected: boolean, id?: number) {
    setSelectables(current => current.map(item => {
      if (id !== undefined && item.id !== id) return item;
      return { ...item, selected };
    }));
  }

  async function archiveSelected() {
    if (!count || archiving) return;
    setArchiving(true);
    setArchiveError("");
    try {
      const { error } = await archiveSources(projectId, selectedIds);
      if (error) {
        setArchiveError(materialError(error, "Couldn’t archive the selected materials. Try again."));
        return;
      }
      setConfirmingArchive(false);
      setSelectables(current => current.filter(item => !item.selected));
      router.refresh();
    } catch {
      setArchiveError("Check your connection and try again.");
    } finally {
      setArchiving(false);
    }
  }

  return (
    <>
      <form className="doc-search" role="search" aria-label="Search material content"
        onSubmit={event => { event.preventDefault(); void search(); }}>
        <Icon name="search" size={16} />
        <Input variant="plain" aria-label="Search material content" value={query} placeholder="Search material content…"
          onChange={event => changeQuery(event.target.value)} />
        {query && <Button type="button" variant="ghost" size="icon" aria-label="Clear search" onClick={() => changeQuery("")}><Icon name="x" size={14} /></Button>}
        <Button type="submit" size="compact" disabled={!query.trim() || loading}>{loading ? "Searching…" : "Search"}</Button>
      </form>
      {error && <p className="doc-error-text" role="alert">{error}</p>}
      {hits === null ? (
        <>
          <div className="doc-selection" role="group" aria-label="Material selection">
            <Button type="button" size="compact" disabled={count === selectables.length} onClick={() => setSelected(true)}>
              <Icon name="check" size={14} />Select all
            </Button>
            {count > 0 && <>
              <Button type="button" variant="ghost" size="compact" onClick={() => setSelected(false)}>Deselect all</Button>
              <span className="doc-selection-count" role="status">{count} selected</span>
              <Button type="button" variant="danger" size="compact" className="doc-archive-selected"
                onClick={() => {
                  setArchiveError("");
                  setConfirmingArchive(true);
                }}>
                <Icon name="archive" size={14} />Archive selected
              </Button>
            </>}
          </div>
          <ul className="doc-list" aria-label="Materials">
            {selectables.map((source) => {
              const latest = source.versions[0];
              return (
                <li key={source.id} className="doc-row">
                  <Input variant="plain" type="checkbox" checked={source.selected} aria-label={`Select ${source.title}`}
                    onChange={event => setSelected(event.currentTarget.checked, source.id)} />
                  <Button type="button" variant="plain" className="doc-read" onClick={() => onOpen({ sourceId: source.id })}>
                    <span className="doc-file"><Icon name="file" size={18} /></span>
                    <span className="doc-row-copy">
                      <strong>{source.title}</strong>
                      {latest && <small>{stagedIds.has(source.id) && "Staged · "}Version {latest.number} · <time dateTime={new Date(latest.createdAt).toISOString()}>{formatMaterialDate(latest.createdAt)}</time></small>}
                    </span>
                    <Icon name="chevron-right" size={16} />
                  </Button>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <>
          <p className="doc-search-caption" role="status">{searchCaption}</p>
          <ul className="doc-list" aria-label="Matching passages">
            {hits.map(hit => (
              <li key={hit.id}>
                <Button type="button" variant="plain" className="doc-hit" onClick={() => onOpen({ sourceId: hit.sourceId, version: hit.version, sectionId: hit.id })}>
                  <strong><Icon name="file" size={16} />{hit.title || hit.page || "Material"}</strong>
                  <span>{hit.context}</span>
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      {confirmingArchive && (
        <Modal title={`Archive ${count} ${count === 1 ? "material" : "materials"}?`} onClose={() => { if (!archiving) setConfirmingArchive(false); }}>
          <div className="doc-archive-confirm">
            <p>Debug will stop using the selected materials now. Deploy to remove them from production.</p>
            {archiveError && <p className="doc-error-text" role="alert">{archiveError}</p>}
            <div className="doc-dialog-actions">
              <Button type="button" data-autofocus disabled={archiving} onClick={() => setConfirmingArchive(false)}>Cancel</Button>
              <Button type="button" variant="danger" disabled={archiving} onClick={archiveSelected}>
                {archiving ? "Archiving…" : "Archive"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
