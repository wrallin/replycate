import type { ReactNode } from "react";
import { getProjectDeployment, getWorkspaceProject } from "../../../../api/projects/server";
import { ProjectDeployment } from "../../../components/project-deployment";
import { ProjectSettingsButton } from "../../../components/project-buttons";
import { ProjectTabs } from "../../../components/project-tabs";

type Props = { children: ReactNode; params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const project = await getWorkspaceProject((await params).id);
  return { title: project.name };
}

export default async function ProjectLayout({ children, params }: Props) {
  const project = await getWorkspaceProject((await params).id);
  const deployment = await getProjectDeployment(project.id);
  return (
    <div className="content project-workspace">
      <header className="page-heading detail-heading">
        <h1>{project.name}</h1>
        <div className="project-heading-actions">
          <ProjectDeployment key={project.id} projectId={project.id} deployment={deployment} />
          <ProjectSettingsButton project={project} />
        </div>
      </header>
      <ProjectTabs projectId={project.id} />
      {children}
    </div>
  );
}
