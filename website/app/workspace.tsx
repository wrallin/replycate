"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorText, unwrap, type Chat, type Project } from "./lib/api";
import { destinations, href, readView, type View } from "./lib/navigation";
import { Icon, BrandMark } from "./components/icons";
import { ChatRows, ViewLink } from "./components/workspace-links";
import { ChatView } from "./components/chat";
import { KnowledgeView, ProjectDocuments, SourceDialog } from "./components/documents";
import { EntityDialog, type Entity } from "./components/entity-dialog";
import { SearchDialog } from "./components/search-dialog";
import { Modal } from "./components/modal";

type Source = { projectId: number; sourceId: number; version: number; sectionId?: number };

export default function Workspace({ initialView }: { initialView: View }) {
  const [view, setView] = useState<View>(initialView);
  const [projects, setProjects] = useState<Project[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [entity, setEntity] = useState<Entity | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [shortcut, setShortcut] = useState("⌘ K");
  const [filter, setFilter] = useState("");
  const generation = useRef(0);
  const main = useRef<HTMLElement>(null);

  const refresh = useCallback(async () => {
    const revision = ++generation.current;
    setError("");
    try {
      const [allProjects, generalChats] = await Promise.all([api().projects.get().then(unwrap), api().chats.get().then(unwrap)]);
      const scoped = await Promise.all(allProjects.map(async project => {
        const result = await api().projects({ projectId: project.id }).chats.get();
        return result.response.status === 404 ? [] : [{ project, chats: unwrap(result) }];
      }));
      if (revision !== generation.current) return;
      const groups = scoped.flat();
      setProjects(groups.map(group => group.project));
      setChats([...generalChats, ...groups.flatMap(group => group.chats)].sort((a, b) => b.id - a.id));
    } catch (e) { if (revision === generation.current) setError(errorText(e)); }
    finally { if (revision === generation.current) setLoading(false); }
  }, []);

  useEffect(() => {
    setShortcut(/mac|iphone|ipad/i.test(navigator.platform) ? "⌘ K" : "Ctrl K");
    const pop = () => {
      const params = new URLSearchParams(location.search);
      setView(readView(key => params.get(key)));
      setFilter(""); setDrawer(false); setSearch(false); setSource(null); setEntity(null);
    };
    const hotkey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!document.querySelector("dialog[open]")) setSearch(true);
      }
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("keydown", hotkey);
    void refresh();
    return () => {
      ++generation.current;
      window.removeEventListener("popstate", pop);
      window.removeEventListener("keydown", hotkey);
    };
  }, [refresh]);

  function go(next: View, replace = false) {
    if (href(next) !== location.pathname + location.search) {
      if (replace) history.replaceState(null, "", href(next));
      else history.pushState(null, "", href(next));
    }
    setView(next); setDrawer(false); setFilter("");
    requestAnimationFrame(() => {
      main.current?.scrollTo({ top: 0 });
      if (next.screen !== "new") main.current?.focus({ preventScroll: true });
    });
  }

  const activeChat = view.screen === "chat" ? chats.find(chat => chat.id === view.id) : undefined;
  const scope = view.screen === "project" ? view.id : view.screen === "new" ? view.projectId : activeChat?.projectId;
  const project = projects.find(item => item.id === scope) ?? null;
  const section = view.screen === "project" ? "projects" : view.screen === "chat" ? "chats" : view.screen;
  const sectionTitle = destinations.find(item => item.screen === section)!.title;
  const isChat = view.screen === "chat" || view.screen === "new";
  const detail = view.screen === "project" ? project?.name : view.screen === "chat" ? activeChat?.title : "";

  useEffect(() => { document.title = (detail || sectionTitle) + " · Allied"; }, [detail, sectionTitle]);

  const manageChat = (item: Chat) => setEntity({ kind: "chat", item });
  function created(chat: Chat) {
    ++generation.current;
    setChats(old => [chat, ...old.filter(c => c.id !== chat.id)]);
    go({ screen: "chat", id: chat.id }, true);
    void refresh();
  }

  function sidebar() {
    return <>
      <ViewLink view={{ screen: "new" }} go={go} className="brand" label="Allied — новый чат"><BrandMark/><span>Allied<span className="brand-product">Chatting</span></span></ViewLink>
      <button className="sidebar-search" type="button" onClick={() => { setDrawer(false); setSearch(true); }}><Icon name="search" size={16}/> Поиск <kbd>{shortcut}</kbd></button>
      <nav aria-label="Разделы" className="nav-links">{destinations.map(item => <ViewLink key={item.screen} view={{ screen: item.screen }} go={go} current={section === item.screen} className="nav-link"><Icon name={item.icon} size={18}/>{item.title}</ViewLink>)}</nav>
      <div className="sidebar-projects">
        <div className="sidebar-section-head"><span>Мои проекты</span>{projects.length > 0 && <button type="button" className="icon-button" aria-label="Создать проект" title="Создать проект" onClick={() => { setDrawer(false); setEntity({ kind: "new-project" }); }}><Icon name="plus" size={15}/></button>}</div>
        <div className="project-shortcuts">{projects.slice(0, 12).map(item => <ViewLink view={{ screen: "project", id: item.id }} go={go} current={view.screen === "project" && item.id === view.id} className="project-shortcut" key={item.id}><Icon name="folder" size={15}/><span>{item.name}</span></ViewLink>)}
          {!projects.length && !loading && <button type="button" className="create-shortcut" onClick={() => { setDrawer(false); setEntity({ kind: "new-project" }); }}><Icon name="plus" size={14}/>Новый проект</button>}
        </div>
      </div>
    </>;
  }

  const query = filter.trim().toLocaleLowerCase("ru");
  return <div className="workspace">
    <a href="#main" className="skip">К содержимому</a>
    <aside className="sidebar">{sidebar()}</aside>
    <div className="stage">
      <main id="main" tabIndex={-1} ref={main} className={`main-scroll ${isChat ? "is-chat" : ""}`}>
        <div className={`content ${isChat ? "conversation" : ""}`}>
          <button type="button" className="mobile-menu icon-button" aria-label="Открыть навигацию" aria-haspopup="dialog" aria-expanded={drawer} onClick={() => setDrawer(true)}><Icon name="menu" size={21}/></button>
          {error && <div className="load-error" role="alert">{error}<button onClick={() => void refresh()}>Повторить</button></div>}
          {(view.screen === "projects" || view.screen === "chats") && <section className="directory">
            <div className="page-heading"><h1>{sectionTitle}</h1>{view.screen === "projects"
              ? <button className="primary-button" onClick={() => setEntity({ kind: "new-project" })}><Icon name="plus" size={16}/>Новый проект</button>
              : <ViewLink view={{ screen: "new" }} go={go} className="primary-button"><Icon name="plus" size={16}/>Новый чат</ViewLink>}</div>
            {(view.screen === "projects" ? projects.length > 0 : chats.length > 0) && <label className="collection-filter"><Icon name="search" size={16}/><input type="search" value={filter} onChange={e => setFilter(e.target.value)} placeholder={view.screen === "projects" ? "Найти проект…" : "Найти чат…"} aria-label="Фильтр по названию"/></label>}
            {loading ? <p className="subtle" role="status">Загружаем…</p> : view.screen === "chats"
              ? <ChatRows chats={chats.filter(c => c.title.toLocaleLowerCase("ru").includes(query))} projects={projects} go={go} empty={query ? "Чаты с таким названием не найдены." : "Чатов пока нет. Создайте новый чат, чтобы сохранить первый разговор."} onManage={manageChat}/>
              : <div className="project-list">{projects.filter(p => p.name.toLocaleLowerCase("ru").includes(query)).map(p => <div className="project-row" key={p.id}>
                <ViewLink view={{ screen: "project", id: p.id }} go={go}><span className="row-icon"><Icon name="folder"/></span><strong>{p.name}</strong><Icon name="chevron-right" size={15}/></ViewLink>
                <button className="icon-button" aria-label={`Настройки проекта «${p.name}»`} onClick={() => setEntity({ kind: "project", item: p })}><Icon name="more"/></button></div>)}
                {!projects.some(p => p.name.toLocaleLowerCase("ru").includes(query)) && <div className="empty-row"><Icon name="folder"/><p>{query ? "Проекты с таким названием не найдены." : "Создайте проект, чтобы собрать документы и задавать по ним вопросы."}</p></div>}
              </div>}
          </section>}
          {view.screen === "project" && (project ? <section className="project-page">
            <div className="page-heading"><h1>{project.name}</h1><button className="icon-button" aria-label="Настройки проекта" onClick={() => setEntity({ kind: "project", item: project })}><Icon name="more" size={21}/></button></div>
            <ProjectDocuments key={project.id} projectId={project.id}/>
            <div className="project-chats"><div className="section-line"><h2>Чаты проекта</h2>
              <ViewLink view={{ screen: "new", projectId: project.id }} go={go} className="secondary-button"><Icon name="plus" size={15}/>Новый чат</ViewLink>
            </div>
            <ChatRows chats={chats.filter(c => c.projectId === project.id)} projects={projects} go={go} empty="Здесь сохраняются разговоры по документам проекта." onManage={manageChat}/></div>
          </section> : <p role="status" className="subtle">{loading ? "Открываем проект…" : "Проект недоступен."}</p>)}
          {view.screen === "knowledge" && <KnowledgeView/>}
          {isChat && (view.screen === "new" && scope && !project ? <p role="status" className="subtle">{loading ? "Открываем проект…" : "Проект недоступен."}</p> :
            <ChatView key={href(view) + (activeChat?.title ?? "")} chatId={view.screen === "chat" ? view.id : null} project={project}
              onCreated={created} onManageChat={manageChat} onOpenSource={(projectId, sourceId, version, sectionId) => setSource({ projectId, sourceId, version, sectionId })}/>)}
        </div>
      </main>
    </div>
    {drawer && <Modal title="Навигация" className="drawer" onClose={() => setDrawer(false)}>{sidebar()}</Modal>}
    {search && <SearchDialog projects={projects} chats={chats} go={go} onClose={() => setSearch(false)}/>}
    {entity && <EntityDialog entity={entity} onClose={() => setEntity(null)} onSave={(result, id) => {
      setEntity(null);
      if (result === "create") { setLoading(true); go({ screen: "project", id }); }
      if (result === "delete" && (view.screen === "chat" || view.screen === "project") && view.id === id && entity.kind === view.screen) go({ screen: entity.kind === "chat" ? "chats" : "projects" });
      void refresh();
    }}/>}
    {source && <SourceDialog key={source.sourceId + "-" + source.version} {...source} onClose={() => setSource(null)}/>}
  </div>;
}
