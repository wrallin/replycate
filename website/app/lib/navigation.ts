export type View =
  | { screen: "chats" | "projects" | "knowledge" }
  | { screen: "project"; id: number }
  | { screen: "chat"; id: number }
  | { screen: "new"; projectId?: number };

export const destinations = [
  { screen: "new", title: "Новый чат", icon: "plus" },
  { screen: "chats", title: "Чаты", icon: "chat" },
  { screen: "projects", title: "Проекты", icon: "folder" },
  { screen: "knowledge", title: "База знаний", icon: "library" },
] as const;

export function href(view: View) {
  if (view.screen === "chat" || view.screen === "project") return `/?${view.screen}=${view.id}`;
  if (view.screen === "new") return view.projectId ? `/?view=new&scope=${view.projectId}` : "/";
  return `/?view=${view.screen}`;
}

export function readView(value: (key: string) => string | null): View {
  for (const screen of ["chat", "project"] as const) {
    const id = Number(value(screen));
    if (Number.isSafeInteger(id) && id > 0) return { screen, id };
  }
  const screen = value("view");
  if (screen === "new") {
    const scope = Number(value("scope"));
    return { screen, projectId: Number.isSafeInteger(scope) && scope > 0 ? scope : undefined };
  }
  return { screen: screen === "projects" || screen === "chats" || screen === "knowledge" ? screen : "new" };
}
