import { getProjectAutotests } from "../../../../../api/autotests/server";
import { getProjectDeployment, getWorkspaceProject } from "../../../../../api/projects/server";
import { DebugTabs } from "../../../../components/debug-tabs";
import { DebugAutotests } from "../../../../components/debug-autotests";

export default async function ProjectAutotestsPage({ params }: PageProps<"/projects/[id]/tests">) {
  const project = await getWorkspaceProject((await params).id);
  const [tests, deployment] = await Promise.all([
    getProjectAutotests(project.id), getProjectDeployment(project.id),
  ]);
  if (tests.error) throw new Error("Couldn’t load the tests.");

  return (
    <>
      <DebugTabs projectId={project.id} current="tests" />
      <DebugAutotests
        key={deployment.revision}
        projectId={project.id}
        revision={deployment.revision}
        hasStagedChanges={deployment.instructionsChanged || deployment.changes.length > 0}
        initialAutotests={tests.data}
      />
    </>
  );
}
