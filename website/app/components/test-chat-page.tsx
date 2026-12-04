import { notFound } from "next/navigation";
import { getServerApi, getWorkspaceProject } from "../../api/server";
import { ChatView } from "./chat";
import { DebugTabs } from "./debug-tabs";

export async function TestChatPage({ projectParam, chatParam }: { projectParam: string; chatParam?: string }) {
  const project = await getWorkspaceProject(projectParam);
  const { api } = await getServerApi();
  const chatId = chatParam === undefined ? undefined : Number(chatParam);
  if (chatParam !== undefined && (!/^[1-9]\d*$/.test(chatParam) || Number(chatParam) > 2147483647)) notFound();

  const [chats, sources, messages] = await Promise.all([
    api.projects({ projectId: project.id }).chats.test.get(),
    api.projects({ projectId: project.id }).sources.get(),
    chatId === undefined ? null : api.projects({ projectId: project.id }).chats({ chatId }).messages.get(),
  ]);
  if (messages?.status === 404) notFound();
  if (chats.error || sources.error || messages?.error) throw new Error("Unable to load the debug chat.");

  const chat = chats.data.find((item) => item.id === chatId);
  if (chatId !== undefined && !chat) notFound();
  return (
    <>
      <DebugTabs projectId={project.id} current="conversation" />
      <ChatView
        key={chat?.id ?? `new-${project.id}`}
        project={project}
        chat={chat}
        chats={chats.data}
        sourceCount={sources.data.length}
        initialMessages={messages?.data ?? []}
      />
    </>
  );
}
