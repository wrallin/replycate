import { notFound } from "next/navigation";
import { getChatMessages, getTestChats } from "../../api/chats/server";
import { getWorkspaceProject } from "../../api/projects/server";
import { getProjectSources } from "../../api/sources/server";
import { ChatView } from "./chat";
import { DebugTabs } from "./debug-tabs";

export async function TestChatPage({ projectParam, chatParam }: { projectParam: string; chatParam?: string }) {
  const project = await getWorkspaceProject(projectParam);
  const chatId = chatParam === undefined ? undefined : Number(chatParam);
  if (chatParam !== undefined && (!/^[1-9]\d*$/.test(chatParam) || Number(chatParam) > 2147483647)) notFound();

  const [chats, sources, messages] = await Promise.all([
    getTestChats(project.id),
    getProjectSources(project.id),
    chatId === undefined ? null : getChatMessages(project.id, chatId),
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
