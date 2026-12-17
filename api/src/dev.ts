// Local API: `npm run dev -w api`. DynamoDB Local if AWS_ENDPOINT_URL_DYNAMODB is set, else memory.
// With TELEGRAM_BOT_TOKEN set, the bot runs by long polling, so no public URL is needed.
import { createServer } from "node:http";
import { remind } from "./alerts.js";
import { route } from "./app.js";
import { handleUpdate, type TelegramUpdate } from "./bot.js";
import { liveNotifier, timerScheduler } from "./notify.js";
import { dynamoStore, memoryStore } from "./store.js";

const store = process.env.AWS_ENDPOINT_URL_DYNAMODB ? dynamoStore() : memoryStore();
const notifier = liveNotifier();
const now = () => new Date().toISOString();
const scheduler = timerScheduler((caseId) => remind(caseId, deps));
const deps = { store, notifier, scheduler, now };
const port = Number(process.env.PORT ?? 8787);

createServer(async (req, res) => {
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type");
  res.setHeader("access-control-allow-methods", "GET,POST,PATCH,OPTIONS");
  if (req.method === "OPTIONS") return void res.writeHead(204).end();

  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");

  let body: unknown;
  try {
    body = raw ? JSON.parse(raw) : undefined;
  } catch {
    return void res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ error: "body must be JSON" }));
  }

  const out = await route({ method: req.method ?? "GET", path: new URL(req.url ?? "/", "http://x").pathname, body }, deps);
  res.writeHead(out.status, { "content-type": "application/json" }).end(JSON.stringify(out.body));
}).listen(port, () => console.log(`fogged api on http://localhost:${port} (${process.env.AWS_ENDPOINT_URL_DYNAMODB ? "dynamodb-local" : "in-memory"})`));

async function pollTelegram(token: string) {
  const api = `https://api.telegram.org/bot${token}`;
  await fetch(`${api}/deleteWebhook`);
  let offset = 0;
  console.log("telegram bot polling");
  for (;;) {
    try {
      const res = await fetch(`${api}/getUpdates?timeout=30&offset=${offset}`);
      const { result = [] } = (await res.json()) as { result?: (TelegramUpdate & { update_id: number })[] };
      for (const u of result) {
        offset = u.update_id + 1;
        await handleUpdate(u, deps).catch(console.error);
      }
    } catch (e) {
      console.error(e);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

if (process.env.TELEGRAM_BOT_TOKEN) void pollTelegram(process.env.TELEGRAM_BOT_TOKEN);
