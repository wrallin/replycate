import { getWorkspaceProject } from "../../../../../api/server";

export default async function ConnectPage({ params }: PageProps<"/projects/[id]/connect">) {
  const project = await getWorkspaceProject((await params).id);
  const chatsPath = `/api/projects/${project.id}/chats`;
  return (
    <section className="project-section" aria-labelledby="connect-heading">
      <h2 id="connect-heading">Connect to the chat API</h2>
      <a className="auth-switch" href={`${chatsPath}/prod`}><code>GET {chatsPath}/prod</code></a>
      <a className="auth-switch" href={`${chatsPath}/test`}><code>GET {chatsPath}/test</code></a>
      <h3>Create a production chat</h3>
      <code>POST {chatsPath}/prod</code>
      <code>{'{"title":"Support"}'}</code>
      <h3>Send a message</h3>
      <code>POST {chatsPath}/:chatId/messages</code>
      <code>{'{"content":"How do I return my order?"}'}</code>
    </section>
  );
}
