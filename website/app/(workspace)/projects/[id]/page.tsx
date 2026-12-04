import { getProjectDeployment, getServerApi, getWorkspaceProject } from "../../../../api/server";
import { Documents } from "../../../components/documents";

export default async function ProjectPage({ params }: PageProps<"/projects/[id]">) {
  const project = await getWorkspaceProject((await params).id);
  const { api } = await getServerApi();
  const [result, deployment] = await Promise.all([api.projects({ projectId: project.id }).sources.get(), getProjectDeployment(project.id)]);
  if (result.error) throw new Error("Your product materials could not be loaded.");
  return <Documents key={project.id} projectId={project.id} sources={result.data}
    stagedIds={new Set(deployment.changes.map(change => change.sourceId))} />;
}
