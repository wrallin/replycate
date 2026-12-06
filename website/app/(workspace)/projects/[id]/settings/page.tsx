import { getWorkspaceProject } from "../../../../../api/projects/server";
import { ProjectPromptForm } from "../../../../components/project-prompt-form";

export default async function ProjectSettingsPage({ params }: PageProps<"/projects/[id]/settings">) {
  const project = await getWorkspaceProject((await params).id);
  return <ProjectPromptForm key={project.id} projectId={project.id}
    livePrompt={project.systemPrompt} draftPrompt={project.draftSystemPrompt} />;
}
