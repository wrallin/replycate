import Link from "next/link";
import styles from "./debug-autotests.module.css";

export function DebugTabs({ projectId, current }: { projectId: number; current: "conversation" | "tests" }) {
  const projectPath = `/projects/${projectId}`;
  return (
    <nav className={styles.tabs} aria-label="Debug sections">
      <Link href={`${projectPath}/new`} aria-current={current === "conversation" ? "location" : undefined}>Conversation</Link>
      <Link href={`${projectPath}/tests`} aria-current={current === "tests" ? "page" : undefined}>Autotests</Link>
    </nav>
  );
}
