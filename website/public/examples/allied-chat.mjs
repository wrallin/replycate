// Run on a server with Bun or Node.js 22+ and set ALLIED_API_URL, ALLIED_PROJECT_ID, and ALLIED_API_KEY.
import { parseArgs } from "node:util";

const usage = `Usage:
  bun allied-chat.mjs create "Support"
  bun allied-chat.mjs send CHAT_ID "How do I return my order?"
  bun allied-chat.mjs history CHAT_ID`;

function positiveId(value, name) {
  if (!/^[1-9]\d*$/.test(value ?? "") || Number(value) > 2147483647) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return value;
}

async function main() {
  const { positionals, values } = parseArgs({ options: { help: { type: "boolean", short: "h" } }, allowPositionals: true });
  if (values.help || positionals.length === 0) {
    console.log(usage);
    return;
  }

  const { ALLIED_API_URL, ALLIED_PROJECT_ID, ALLIED_API_KEY } = process.env;
  if (!ALLIED_API_URL || !ALLIED_PROJECT_ID || !ALLIED_API_KEY) {
    throw new Error("Set ALLIED_API_URL, ALLIED_PROJECT_ID, and ALLIED_API_KEY on your server.");
  }
  const origin = new URL(ALLIED_API_URL);
  if (origin.protocol !== "https:" && !(origin.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname))) {
    throw new Error("Use an HTTPS API URL, or HTTP on localhost for development.");
  }
  const projectId = positiveId(ALLIED_PROJECT_ID, "ALLIED_PROJECT_ID");
  const chats = `/api/v1/projects/${projectId}/chats`;

  async function request(path, body) {
    const response = await fetch(new URL(path, origin), {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${ALLIED_API_KEY}`,
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      redirect: "error",
      signal: AbortSignal.timeout(240_000),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(`Allied API ${response.status}: ${result?.error ?? response.statusText}`);
    if (result === null) throw new Error("The Allied API returned an invalid response.");
    return result;
  }

  const [command, first, second] = positionals;
  switch (command) {
    case "create": {
      if (positionals.length !== 2 || !first.trim()) throw new Error(usage);
      const chat = await request(chats, { title: first });
      console.log(chat.id); // Save this ID with the visitor's session in your application.
      break;
    }
    case "send": {
      if (positionals.length !== 3 || !second.trim()) throw new Error(usage);
      const chatId = positiveId(first, "CHAT_ID");
      const { assistant } = await request(`${chats}/${chatId}/messages`, { content: second });
      console.log(assistant.content);
      break;
    }
    case "history": {
      if (positionals.length !== 2) throw new Error(usage);
      const chatId = positiveId(first, "CHAT_ID");
      const messages = await request(`${chats}/${chatId}/messages`);
      console.log(JSON.stringify(messages, null, 2));
      break;
    }
    default:
      throw new Error(usage);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
