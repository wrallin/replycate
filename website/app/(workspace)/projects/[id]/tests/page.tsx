import { getProjectDeployment, getServerApi, getWorkspaceProject } from "../../../../../api/server";
import { DebugTabs } from "../../../../components/debug-tabs";
import { DebugAutotests } from "../../../../components/debug-autotests";

export default async function ProjectAutotestsPage({ params }: PageProps<"/projects/[id]/tests">) {
  const project = await getWorkspaceProject((await params).id);
  const { api } = await getServerApi();
  const [tests, sources, deployment] = await Promise.all([
    api.projects({ projectId: project.id }).tests.get(), api.projects({ projectId: project.id }).sources.get(), getProjectDeployment(project.id),
  ]);
  if (tests.error || sources.error) throw new Error("Couldn’t load the tests or materials.");

  return (
    <>
      <DebugTabs projectId={project.id} current="tests" />
      <DebugAutotests
        key={deployment.revision}
        projectId={project.id}
        revision={deployment.revision}
        hasStagedChanges={deployment.instructionsChanged || deployment.changes.length > 0}
        initialAutotests={tests.data}
        files={sources.data.map(source => source.title)}
      />
    </>
  );
}
