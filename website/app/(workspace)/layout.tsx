import type { ReactNode } from "react";
import { getWorkspaceProjects } from "../../api/projects/server";
import { Sidebar } from "../components/sidebar";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const projects = await getWorkspaceProjects();
  return (
    <div className="workspace">
      <a className="skip-link" href="#workspace-main">Skip to content</a>
      <Sidebar projects={projects} />
      <main className="main-scroll" id="workspace-main" tabIndex={-1}>{children}</main>
    </div>
  );
}
