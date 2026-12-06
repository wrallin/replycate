import { getApiKeys, getWidgetSettings } from "../../../../../api/connections/server";
import { getWorkspaceProject } from "../../../../../api/projects/server";
import { ApiKeys } from "./api-keys";
import { WidgetSettings } from "./widget-settings";
import styles from "./connect.module.css";

export default async function ConnectPage({ params }: PageProps<"/projects/[id]/connect">) {
  const project = await getWorkspaceProject((await params).id);
  const [keys, widget] = await Promise.all([getApiKeys(), getWidgetSettings(project.id)]);
  if (keys.error) throw new Error("Your API keys could not be loaded.");
  if (widget.error) throw new Error("Your widget settings could not be loaded.");

  const chatsPath = `/api/v1/projects/${project.id}/chats`;
  return (
    <section className={`project-section ${styles.connect}`} aria-labelledby="connect-heading">
      <h2 id="connect-heading">Connect your chatbot</h2>
      <WidgetSettings projectId={project.id} initialSettings={widget.data} />
      <ApiKeys initialKeys={keys.data} />
      <section className={styles.section} aria-labelledby="api-example-heading">
        <h3 id="api-example-heading">Server-side example</h3>
        <p>Run the example with Bun or Node.js 22 or later. Set <code>ALLIED_API_URL</code> to this app’s origin and <code>ALLIED_API_KEY</code> to your key in your server environment.</p>
        <a className="auth-switch" href="/examples/allied-chat.mjs" download>Download allied-chat.mjs</a>
        <pre className={styles.example} tabIndex={0} aria-label="API example commands"><code>{`export ALLIED_PROJECT_ID=${project.id}
CHAT_ID=$(bun allied-chat.mjs create "Support")
bun allied-chat.mjs send "$CHAT_ID" "How do I return my order?"
bun allied-chat.mjs history "$CHAT_ID"`}</code></pre>
        <p className="subtle">Save the chat ID with the visitor’s session on your server to restore their conversation later.</p>
      </section>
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
