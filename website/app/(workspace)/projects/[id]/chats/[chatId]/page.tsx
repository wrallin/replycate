import { TestChatPage } from "../../../../../components/test-chat-page";

export default async function ChatPage({ params }: PageProps<"/projects/[id]/chats/[chatId]">) {
  const { id, chatId } = await params;
  return <TestChatPage projectParam={id} chatParam={chatId} />;
}
