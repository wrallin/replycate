"use client";

import { treaty } from "@elysiajs/eden";
import type { App } from "@allied-chatting/backend";
import { useState } from "react";

type HealthStatus = "idle" | "checking" | "connected" | "failed";

export default function Home() {
  const [status, setStatus] = useState<HealthStatus>("idle");

  async function checkConnection() {
    setStatus("checking");
    try {
      const api = treaty<App>(window.location.origin);
      const result = await api.api.health.get({ fetch: { cache: "no-store" } });
      setStatus(!result.error && result.data?.database === "connected" ? "connected" : "failed");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <main>
      <h1>Allied Chatting</h1>
      <button type="button" onClick={checkConnection} disabled={status === "checking"}>
        {status === "checking" ? "Проверяем…" : "Проверить соединение"}
      </button>
      <p role="status">
        {status === "connected" && "API и база данных доступны."}
        {status === "failed" && "Не удалось подтвердить соединение с API и базой данных."}
      </p>
    </main>
  );
}
