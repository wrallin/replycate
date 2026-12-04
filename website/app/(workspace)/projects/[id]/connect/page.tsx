import { getServerApi, getWorkspaceProject } from "../../../../../api/server";
import { ApiKeys } from "./api-keys";
import styles from "./connect.module.css";

export default async function ConnectPage({ params }: PageProps<"/projects/[id]/connect">) {
  const project = await getWorkspaceProject((await params).id);
  const { api } = await getServerApi();
  const keys = await api["api-keys"].get();
  if (keys.error) throw new Error("Your API keys could not be loaded.");

  const chatsPath = `/api/v1/projects/${project.id}/chats`;
  return (
    <section className={`project-section ${styles.connect}`} aria-labelledby="connect-heading">
      <h2 id="connect-heading">Connect your chatbot</h2>
      <ApiKeys initialKeys={keys.data} />
      <section className={styles.section} aria-labelledby="routes-heading">
        <h3 id="routes-heading">Chat endpoints</h3>
        <p>Send <code>Authorization: Bearer &lt;apiKey&gt;</code> with each request.</p>
        <ul className={styles.routes}>
          <li><code>GET {chatsPath}</code></li>
          <li><code>POST {chatsPath}</code> with <code>{'{"title":"Support"}'}</code></li>
          <li><code>GET {chatsPath}/:chatId</code></li>
          <li><code>GET {chatsPath}/:chatId/messages</code></li>
          <li><code>POST {chatsPath}/:chatId/messages</code> with <code>{'{"content":"Hello"}'}</code></li>
        </ul>
      </section>
    </section>
  );
}
