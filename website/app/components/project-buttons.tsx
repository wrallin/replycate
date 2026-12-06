"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createProject, deleteProject, renameProject } from "../../api/projects/client";
import type { getWorkspaceProject } from "../../api/projects/server";
import { Icon } from "./icons";
import { NameDialog } from "./name-dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/field";

function useCreateProject() {
  const router = useRouter();
  return async function createAndOpenProject(name: string) {
    const { data: project, error } = await createProject(name);
    if (error) throw new Error("Your project couldn’t be created. Please try again.");
    router.push(`/projects/${project.id}`);
    router.refresh();
  };
}

export function FirstProjectForm() {
  const create = useCreateProject();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (!name) {
      setError("Enter a name for your project.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await create(name);
    } catch {
      setError("Your project couldn’t be created. Please try again.");
      setBusy(false);
    }
  }

  return (
    <form className="entity-form first-project-form" onSubmit={submit}>
      <label>Project name<Input name="name" required placeholder="Your product name" autoComplete="off" /></label>
      {error && <p role="alert" className="error-text">{error}</p>}
      <Button type="submit" variant="primary" disabled={busy}>{busy ? "Creating project…" : "Create project"}</Button>
    </form>
  );
}

export function NewProjectButton() {
  const [open, setOpen] = useState(false);
  const create = useCreateProject();

  async function submit(name: string) {
    await create(name);
    setOpen(false);
  }

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}><Icon name="plus" size={16} /> New project</Button>
      {open && <NameDialog title="Create a project" label="Project name"
        saveLabel="Create project" onSave={submit} onClose={() => setOpen(false)} />}
    </>
  );
}

export function ProjectSettingsButton({ project }: { project: Awaited<ReturnType<typeof getWorkspaceProject>> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function rename(name: string) {
    const { error } = await renameProject(project.id, name);
    if (error) throw new Error("Your changes couldn’t be saved.");
    setOpen(false);
    router.refresh();
  }

  async function remove() {
    const { error } = await deleteProject(project.id);
    if (error) throw new Error("This project couldn’t be deleted.");
    setOpen(false);
    router.push("/projects");
    router.refresh();
  }

  return (
    <>
      <Button type="button" variant="ghost" size="icon" title="Project settings" aria-label="Project settings" onClick={() => setOpen(true)}><Icon name="more" size={21} /></Button>
      {open && <NameDialog title="Project settings" initialName={project.name} label="Project name"
        deleteConfirmation={`“${project.name}” and all its materials and chats will be permanently deleted.`}
        onSave={rename} onDelete={remove} onClose={() => setOpen(false)} />}
    </>
  );
}
