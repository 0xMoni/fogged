import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";
import { remind } from "./alerts.js";
import { route } from "./app.js";
import { eventBridgeScheduler, liveNotifier } from "./notify.js";
import { dynamoStore } from "./store.js";

const deps = {
  store: dynamoStore(),
  notifier: liveNotifier(),
  scheduler: eventBridgeScheduler(),
  telegramSecret: process.env.TELEGRAM_WEBHOOK_SECRET,
  now: () => new Date().toISOString(),
};

const json = (statusCode: number, body: unknown) => ({ statusCode, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export async function handler(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> {
  let body: unknown;
  if (event.body) {
    const raw = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
    try {
      body = JSON.parse(raw);
    } catch {
      return json(400, { error: "body must be JSON" });
    }
  }
  const res = await route({ method: event.requestContext.http.method, path: event.rawPath, body, headers: event.headers }, deps);
  return json(res.status, res.body);
}

// invoked by EventBridge Scheduler
export async function reminder(event: { caseId: string }): Promise<void> {
  await remind(event.caseId, deps);
}
