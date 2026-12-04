import type { api } from "./client";

type ProjectRoutes = ReturnType<typeof api.projects>;
type ChatRoutes = ReturnType<ProjectRoutes["chats"]>;
type SourceRoutes = ReturnType<ProjectRoutes["sources"]>;
type AutotestRoutes = ReturnType<ProjectRoutes["tests"]>;
type DataOf<Route extends (...args: never[]) => Promise<{ data: unknown }>> =
  NonNullable<Awaited<ReturnType<Route>>["data"]>;

export type Project = DataOf<ProjectRoutes["get"]>;
export type Deployment = DataOf<ProjectRoutes["deployment"]["get"]>;
export type SearchHit = DataOf<ProjectRoutes["search"]["get"]>[number];
export type Chat = DataOf<ProjectRoutes["chats"]["test"]["get"]>[number];
export type Message = DataOf<ChatRoutes["messages"]["get"]>[number];
export type Citation = { sectionId: number; sourceId: number; version: number; page: string | null; title: string | null };
export type Source = DataOf<ProjectRoutes["sources"]["get"]>[number];
export type Document = DataOf<SourceRoutes["get"]>;
export type Version = DataOf<SourceRoutes["versions"]["get"]>[number];
export type Autotest = DataOf<ProjectRoutes["tests"]["get"]>[number];
export type AutotestFields = Parameters<ProjectRoutes["tests"]["post"]>[0];
export type AutotestResult = DataOf<AutotestRoutes["run"]["post"]>;
