import { useLayoutEffect, useRef, useState } from "react";
import { api, errorText, unwrap, type Chat, type Project } from "../lib/api";
import { Modal } from "./modal";
import { Icon } from "./icons";

export type Entity = { kind: "new-project" } | { kind: "project"; item: Project } | { kind: "chat"; item: Chat };

export function EntityDialog({ entity, onClose, onSave }: { entity: Entity; onClose: () => void; onSave: (result: "create" | "rename" | "delete", id: number) => void }) {
  const creating = entity.kind === "new-project";
  const project = entity.kind !== "chat";
  const noun = project ? "проект" : "чат";
  const original = entity.kind === "chat" ? entity.item.title : entity.kind === "project" ? entity.item.name : "";
  const [name, setName] = useState(original);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const cancel = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (confirmDelete) cancel.current?.focus();
  }, [confirmDelete]);

  async function submit() {
    if (busy || (!confirmDelete && !name.trim())) return;
    setBusy(true);
    setError("");
    try {
      if (entity.kind === "new-project") {
        const item = unwrap(await api().projects.post({ name: name.trim() }));
        onSave("create", item.id);
      } else {
        const id = entity.item.id;
        if (confirmDelete) {
          if (project) unwrap(await api().projects({ projectId: id }).delete());
          else unwrap(await api().chats({ chatId: id }).delete());
        } else if (project) unwrap(await api().projects({ projectId: id }).patch({ name: name.trim() }));
        else unwrap(await api().chats({ chatId: id }).patch({ title: name.trim() }));
        onSave(confirmDelete ? "delete" : "rename", id);
      }
    } catch (e) { setError(errorText(e)); setBusy(false); }
  }

  const title = confirmDelete ? `Удалить ${noun}?` : creating ? "Новый проект" : project ? "Настройки проекта" : "Настройки чата";
  return <Modal title={title} onClose={() => { if (!busy) onClose(); }}>
    <form className="entity-form" onSubmit={e => { e.preventDefault(); void submit(); }}>
      {confirmDelete
        ? <p>«{original}» будет удалён{project ? " вместе с чатами, документами и их версиями" : " вместе со всеми сообщениями"}. Восстановить его будет невозможно.</p>
        : <label>Название<input data-autofocus required value={name} onChange={e => setName(e.target.value)} placeholder={project ? "Название проекта" : "Название чата"} /></label>}
      {error && <p className="error-text" role="alert">{error}</p>}
      <div className="dialog-actions">
        {!creating && !confirmDelete && <button className="link-danger" type="button" disabled={busy} onClick={() => { setError(""); setConfirmDelete(true); }}><Icon name="trash" size={15}/>Удалить</button>}
        <button ref={cancel} type="button" className="secondary-button" disabled={busy} onClick={() => confirmDelete ? setConfirmDelete(false) : onClose()}>Отмена</button>
        <button className={confirmDelete ? "danger-button" : "primary-button"} disabled={busy || (!confirmDelete && (!name.trim() || name.trim() === original))}>{busy ? "Сохраняем…" : confirmDelete ? "Удалить" : creating ? "Создать" : "Сохранить"}</button>
      </div>
    </form>
  </Modal>;
}
