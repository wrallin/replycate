import { api } from "../client";

export function createChat(projectId: number, title: string) {
  return api.projects({ projectId }).chats.post({ title });
}

export function renameChat(projectId: number, chatId: number, title: string) {
  return api.projects({ projectId }).chats({ chatId }).patch({ title });
}

export function deleteChat(projectId: number, chatId: number) {
  return api.projects({ projectId }).chats({ chatId }).delete();
}

export function readChatMessages(projectId: number, chatId: number) {
  return api.projects({ projectId }).chats({ chatId }).messages.get();
}

export function sendChatMessage(projectId: number, chatId: number, content: string) {
  return api.projects({ projectId }).chats({ chatId }).messages.post({ content });
}
