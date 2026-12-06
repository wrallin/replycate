import { getServerApi } from "../server";

export async function getTestChats(projectId: number) {
  const { api } = await getServerApi();
  return api.projects({ projectId }).chats.test.get();
}

export async function getProductionChats(projectId: number, noSources: boolean) {
  const { api } = await getServerApi();
  return api.projects({ projectId }).chats.prod.get({ query: noSources ? { noSources: "1" } : {} });
}

export async function getChatMessages(projectId: number, chatId: number) {
  const { api } = await getServerApi();
  return api.projects({ projectId }).chats({ chatId }).messages.get();
}
