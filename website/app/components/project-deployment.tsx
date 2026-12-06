"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { publishProject, readProjectDeployment } from "../../api/projects/client";
import type { getProjectDeployment } from "../../api/projects/server";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { SourceDialog } from "./source-dialog";
import { Button } from "./ui/button";
import styles from "./project-deployment.module.css";

export function ProjectDeployment({ projectId, deployment }: { projectId: number; deployment: Awaited<ReturnType<typeof getProjectDeployment>> }) {
  const router = useRouter();
  const [review, setReview] = useState<typeof deployment | null>(null);
  const [reading, setReading] = useState<{ sourceId: number; version: number; title: string } | null>(null);
  const [pending, setPending] = useState<"review" | "deploy" | null>(null);
  const [refreshing, refresh] = useTransition();
  const [notice, setNotice] = useState("");
  const count = deployment.changes.length + Number(deployment.instructionsChanged);
  const hasStagedChanges = Boolean(review?.instructionsChanged || review?.changes.length);
  const deployedTitles = new Map(review?.deployed.materials.map(material => [material.sourceId, material.title]));

  async function openReview() {
    if (pending) return;
    setPending("review");
    setNotice("");
    setReview(deployment);
    try {
      const latest = await readProjectDeployment(projectId);
      if (latest.error) throw latest.error;
      setReview(latest.data);
      if (latest.data.revision !== deployment.revision) refresh(() => router.refresh());
    } catch {
      setNotice("Couldn’t refresh the list. Close and reopen it to try again.");
    } finally {
      setPending(null);
    }
  }

  async function deploy() {
    if (!review || pending) return;
    setPending("deploy");
    setNotice("");
    try {
      const result = await publishProject(projectId, review.revision);
      if (result.status === 409) {
        const latest = await readProjectDeployment(projectId);
        if (latest.error) throw latest.error;
        setReview(latest.data);
        setNotice("The staged changes were updated. Review the current list before deploying.");
      } else {
        if (result.error) throw result.error;
        setReview(null);
      }
      refresh(() => router.refresh());
    } catch {
      setNotice("Couldn’t deploy these changes. Check your connection and try again.");
    } finally {
      setPending(null);
    }
  }

  function versionLink(sourceId: number, version: number | null, title: string) {
    if (version === null) return "—";
    return <Button type="button" variant="plain" className={styles.version} disabled={pending !== null}
      aria-label={`Read ${title}, version ${version}`} onClick={() => setReading({ sourceId, version, title })}>
      v{version}
    </Button>;
  }

  return (
    <>
      <Button type="button" aria-haspopup="dialog" size="compact" variant={count ? "primary" : "secondary"}
        disabled={refreshing || pending !== null} onClick={() => void openReview()}>
        <Icon name={count ? "layers" : "check"} size={15} />{count ? "Deploy" : "Deployed"}
        {count > 0 && <span className={styles.count} aria-label={`${count} staged changes`}>{count}</span>}
      </Button>
      {reading && <SourceDialog projectId={projectId} sourceId={reading.sourceId} version={reading.version}
        versionTitle={reading.title} onClose={() => setReading(null)} />}
      {review && !reading && <Modal title={hasStagedChanges ? "Staged changes" : "Deployment"}
        className={styles.dialog} onClose={() => { if (!pending) setReview(null); }}>
        {review.instructions && <details className={styles.instructions}>
          <summary>System instructions</summary>
          <dl>
            <dt>Deployed</dt><dd>{review.instructions.live || "Default instructions"}</dd>
            <dt>Staged</dt><dd>{review.instructions.staged || "Default instructions"}</dd>
          </dl>
        </details>}
        {review.changes.length > 0 && <table className={styles.materials}>
          <thead><tr><th>Material</th><th>Deployed</th><th>Staged</th></tr></thead>
          <tbody>{review.changes.map(change => <tr key={change.sourceId}>
            <th scope="row">{change.title}<small>{change.kind}</small></th>
            <td>{versionLink(change.sourceId, change.from, deployedTitles.get(change.sourceId) ?? change.title)}</td>
            <td>{versionLink(change.sourceId, change.to, change.title)}</td>
          </tr>)}</tbody>
        </table>}
        <p className="subtle">{hasStagedChanges
          ? "Deploy to use these changes in production chats." : "Production is up to date."}</p>
        <details className={styles.deployed} open={!hasStagedChanges}>
          <summary>Currently deployed</summary>
          <h3>System instructions</h3>
          <p>{review.deployed.systemPrompt || "Default instructions"}</p>
          <h3>Materials</h3>
          {review.deployed.materials.length ? <ul>
            {review.deployed.materials.map(material => <li key={material.sourceId}>
              <span>{material.title}</span>{versionLink(material.sourceId, material.number, material.title)}
            </li>)}
          </ul> : <p>No deployed materials.</p>}
        </details>
        {notice && <p className={styles.notice} role="alert">{notice}</p>}
        <div className="dialog-actions">
          <Button type="button" disabled={pending !== null} onClick={() => setReview(null)}>Close</Button>
          {hasStagedChanges && <Button type="button" variant="primary"
            disabled={pending !== null} onClick={() => void deploy()}>{pending === "deploy" ? "Deploying…" : "Deploy changes"}</Button>}
        </div>
      </Modal>}
    </>
  );
}
