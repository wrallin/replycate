import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { Project, Chat } from "../lib/api";
import { destinations, type View } from "../lib/navigation";
import { Icon } from "./icons";
import { Modal } from "./modal";
import type { Navigate } from "./workspace-links";

export function SearchDialog({ projects, chats, go, onClose }: { projects: Project[]; chats: Chat[]; go: Navigate; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listId = useId();
  const rows = useRef<HTMLDivElement>(null);
  const norm = (text: string) => text.toLocaleLowerCase("ru").replaceAll("ё", "е");
  const needle = norm(query.trim());
  const items: { name: string; detail: string; icon: string; view: View }[] = [
    ...destinations.map(item => ({ name: item.title, detail: "Раздел", icon: item.icon, view: { screen: item.screen } })),
    ...projects.map(p => ({ name: p.name, detail: "Проект", icon: "folder", view: { screen: "project" as const, id: p.id } })),
    ...chats.map(chat => ({ name: chat.title, detail: "Чат", icon: "chat", view: { screen: "chat" as const, id: chat.id } })),
  ].filter(i => norm(i.name).includes(needle)).slice(0, 40);
  const selected = Math.min(index, items.length - 1);

  useEffect(() => {
    rows.current?.children[selected]?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  function open(view: View) { onClose(); go(view); }
  function keys(event: KeyboardEvent<HTMLInputElement>) {
    if (selected < 0 || event.nativeEvent.isComposing) return;
    if (event.key === "Enter") { event.preventDefault(); open(items[selected].view); return; }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    setIndex((selected + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
  }
  return <Modal title="Поиск" onClose={onClose} className="search-modal">
    <label className="search-input"><Icon name="search"/><input data-autofocus value={query}
      onChange={event => { setQuery(event.target.value); setIndex(0); }} onKeyDown={keys}
      role="combobox" aria-autocomplete="list" aria-controls={listId} aria-expanded="true"
      aria-activedescendant={selected >= 0 ? listId + selected : undefined}
      placeholder="Раздел, проект или чат…" aria-label="Найти раздел, проект или чат"/></label>
    <div className="search-results" role="listbox" id={listId} aria-label="Результаты поиска" ref={rows}>
      {items.map((item, i) => <div className="search-option" role="option" aria-selected={selected === i} id={listId + i}
        key={item.detail + ("id" in item.view ? item.view.id : item.view.screen)}
        onMouseDown={event => event.preventDefault()} onClick={() => open(item.view)}>
        <Icon name={item.icon}/><span>{item.name}</span><small>{item.detail}</small>
      </div>)}
    </div>
    {!items.length && <p className="subtle" role="status">Ничего не найдено.</p>}
  </Modal>;
}
