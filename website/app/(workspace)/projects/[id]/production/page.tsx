import Link from "next/link";
import { getServerApi, getWorkspaceProject } from "../../../../../api/server";
import { Icon } from "../../../../components/icons";
import { ProductionThread } from "../../../../components/production-thread";
import styles from "../../../../components/production-chats.module.css";

export default async function ProductionPage({ params, searchParams }: PageProps<"/projects/[id]/production">) {
  const project = await getWorkspaceProject((await params).id);
  const { api } = await getServerApi();
  const chatsApi = api.projects({ projectId: project.id }).chats;
  const query = await searchParams;
  const noSources = query.noSources === "1";
  const filter = noSources ? { noSources: "1" as const } : {};
  const result = await chatsApi.prod.get({ query: filter });
  if (result.error) throw new Error("Unable to load production chats.");

  const chats = result.data;
  const active = chats.find((chat) => String(chat.id) === query.chat);
  const messages = active ? await chatsApi({ chatId: active.id }).messages.get() : null;
  if (messages?.error && messages.status !== 404) throw new Error("Unable to load this conversation.");

  const path = `/projects/${project.id}/production`;
  const listPath = noSources ? `${path}?noSources=1` : path;
  const conversationPrefix = noSources ? `${listPath}&chat=` : `${path}?chat=`;

  return (
    <section className={styles.page} aria-labelledby="production-title">
      <header className={styles.heading}>
        <h2 id="production-title">Production chats</h2>
        <nav className={styles.filters} aria-label="Filter production chats">
          <Link href={path} aria-current={!noSources ? "page" : undefined}>All chats</Link>
          <Link href={`${path}?noSources=1`} aria-current={noSources ? "page" : undefined}>No sources</Link>
        </nav>
      </header>

      {chats.length === 0 ? (
        <p className="empty-result">{noSources ? "No chats with missing sources." : "No production chats yet."}</p>
      ) : (
        <div className={styles.panes} data-open={Boolean(active)}>
          <ul className={`entity-list ${styles.list}`} aria-label="Conversations">
            {chats.map((chat) => (
              <li key={chat.id}>
                <Link
                  className="entity-row"
                  href={`${conversationPrefix}${chat.id}`}
                  aria-current={chat.id === active?.id ? "page" : undefined}
                >
                  <Icon name="chat" size={16} />
                  <span className="row-label"><strong>{chat.title}</strong></span>
                  <time dateTime={new Date(chat.createdAt).toISOString()}>
                    {new Date(chat.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
                  </time>
                </Link>
              </li>
            ))}
          </ul>

          <div className={styles.detail}>
            {active ? (
              <>
                <Link className={styles.back} href={listPath}>Back to chats</Link>
                <ProductionThread
                  key={active.id}
                  projectId={project.id}
                  title={active.title}
                  messages={messages?.data ?? []}
                />
              </>
            ) : <p className={`empty-result ${styles.placeholder}`}>Select a conversation</p>}
          </div>
        </div>
      )}
    </section>
  );
}
