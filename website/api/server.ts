import { treaty } from "@elysiajs/eden";
import type { App } from "@allied-chatting/backend";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

export const getServerApi = cache(async () => {
  const token = (await cookies()).get("allied_session")?.value;
  if (!token) redirect("/login");

  const api = treaty<App>(process.env.API_URL ?? "http://localhost:3002", {
    headers: { authorization: `Bearer ${token}` },
    fetch: { cache: "no-store" },
    throwHttpError(error) {
      if (error.status === 401) redirect("/login");
      return false;
    },
  }).api;

  // Returning the nested Eden proxy directly makes async treat it as a thenable.
  return { api };
});
