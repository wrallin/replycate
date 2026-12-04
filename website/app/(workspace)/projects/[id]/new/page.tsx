import { TestChatPage } from "../../../../components/test-chat-page";

export default async function NewProjectChatPage({ params }: PageProps<"/projects/[id]/new">) {
  const { id } = await params;
  return <TestChatPage projectParam={id} />;
}
