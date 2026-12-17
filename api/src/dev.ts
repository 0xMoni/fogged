// Local API without Docker: `npm run dev -w api`. Uses DynamoDB Local if AWS_ENDPOINT_URL_DYNAMODB is set, else memory.
import { createServer } from "node:http";
import { route } from "./app.js";
import { dynamoStore, memoryStore } from "./store.js";

const store = process.env.AWS_ENDPOINT_URL_DYNAMODB ? dynamoStore() : memoryStore();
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

  const out = await route({ method: req.method ?? "GET", path: new URL(req.url ?? "/", "http://x").pathname, body }, { store });
  res.writeHead(out.status, { "content-type": "application/json" }).end(JSON.stringify(out.body));
}).listen(port, () => console.log(`fogged api on http://localhost:${port} (${process.env.AWS_ENDPOINT_URL_DYNAMODB ? "dynamodb-local" : "in-memory"})`));
