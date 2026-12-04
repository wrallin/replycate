"use client";

import { useState, type FormEvent } from "react";
import { Icon } from "./icons";
import { Modal } from "./modal";
import { Button } from "./ui/button";
import { Input } from "./ui/field";

export function NameDialog({ title, initialName = "", onSave, onDelete, onClose, label = "Name",
  saveLabel = "Save changes", deleteConfirmation = "This will permanently delete the conversation and its messages." }: {
  title: string;
  initialName?: string;
  label?: string;
  saveLabel?: string;
  deleteConfirmation?: string;
  onSave: (name: string) => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const trimmedName = name.trim();
  const canSubmit = !busy && (confirmDelete || Boolean(trimmedName));
  const saveButtonLabel = busy ? "Saving…" : saveLabel;
  const deleteButtonLabel = busy ? "Deleting…" : "Delete permanently";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const deleteAction = confirmDelete ? onDelete : undefined;
    if (!deleteAction && !trimmedName) return;

    setBusy(true);
    setError("");
    try {
      if (deleteAction) {
        await deleteAction();
      } else {
        await onSave(trimmedName);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <Modal title={confirmDelete ? "Confirm deletion" : title} onClose={() => { if (!busy) onClose(); }}>
      <form className="entity-form" onSubmit={submit}>
        {confirmDelete ? <p>{deleteConfirmation}</p> : (
          <label>{label}<Input data-autofocus required value={name} onChange={(event) => setName(event.target.value)} /></label>
        )}
        {error && <p className="error-text" role="alert">{error}</p>}
        <div className="dialog-actions">
          {onDelete && !confirmDelete && <Button type="button" variant="plain" className="link-danger" disabled={busy} onClick={() => {
            setConfirmDelete(true);
            setError("");
          }}>
            <Icon name="trash" size={15} /> Delete
          </Button>}
          <Button type="button" reflectedLight={canSubmit && !confirmDelete ? "right" : undefined} disabled={busy} onClick={confirmDelete ? () => setConfirmDelete(false) : onClose}>
            Cancel
          </Button>
          <Button type="submit" variant={confirmDelete ? "danger" : "primary"} disabled={!canSubmit}>
            {confirmDelete ? deleteButtonLabel : saveButtonLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
