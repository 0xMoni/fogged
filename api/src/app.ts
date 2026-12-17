import { z } from "zod";
import { reschedule } from "./alerts.js";
import { handleUpdate, type TelegramUpdate } from "./bot.js";
import { parseSms } from "./extract/sms.js";
import type { Notifier, Scheduler } from "./notify.js";
import { evaluate } from "./rules/evaluate.js";
import { createCaseSchema, extractSchema, updateCaseSchema } from "./schema.js";
import { newCaseId, type Case, type CaseStore } from "./store.js";

export interface Request {
  method: string;
  path: string;
  body?: unknown;
  headers?: Record<string, string | undefined>;
}

export interface Response {
  status: number;
  body: unknown;
}

export interface Deps {
  store: CaseStore;
  notifier?: Notifier;
  scheduler?: Scheduler;
  telegramSecret?: string;
  now?: () => string;
}

const ok = (body: unknown, status = 200): Response => ({ status, body });
const fail = (status: number, error: string, details?: unknown): Response => ({ status, body: { error, details } });

const noop = { telegram: async () => {}, email: async () => {}, set: async () => {} };

export async function route(req: Request, deps: Deps): Promise<Response> {
  const { store, now = () => new Date().toISOString() } = deps;
  const alerts = { store, now, notifier: deps.notifier ?? noop, scheduler: deps.scheduler ?? noop };
  const { method, path } = req;
  const caseId = path.match(/^\/cases\/([\w-]{6,20})$/)?.[1];

  try {
    if (method === "GET" && path === "/health") return ok({ ok: true });

    if (method === "POST" && path === "/extract") {
      const { text } = extractSchema.parse(req.body);
      return ok(parseSms(text));
    }

    if (method === "POST" && path === "/evaluate") {
      const { ticket, situation } = createCaseSchema.parse(req.body);
      return ok(evaluate(ticket, situation, now()));
    }

    if (method === "POST" && path === "/cases") {
      const { ticket, situation } = createCaseSchema.parse(req.body);
      const at = now();
      const c: Case = {
        id: newCaseId(),
        ticket,
        situation,
        verdict: evaluate(ticket, situation, at),
        status: "OPEN",
        createdAt: at,
        updatedAt: at,
      };
      await store.put(c);
      return ok(c, 201);
    }

    if (method === "POST" && path === "/telegram") {
      if (!deps.telegramSecret || req.headers?.["x-telegram-bot-api-secret-token"] !== deps.telegramSecret) return fail(401, "bad secret");
      await handleUpdate(req.body as TelegramUpdate, alerts);
      return ok({ ok: true });
    }

    if (caseId && method === "GET") {
      const c = await store.get(caseId);
      if (!c) return fail(404, "case not found");
      // re-evaluate so countdowns and warnings reflect the current time
      return ok({ ...c, verdict: evaluate(c.ticket, c.situation, now()) });
    }

    if (caseId && method === "PATCH") {
      const c = await store.get(caseId);
      if (!c) return fail(404, "case not found");
      const patch = updateCaseSchema.parse(req.body);
      const at = now();
      const next: Case = {
        ...c,
        ...patch,
        status: patch.tdrRef && !patch.status ? "FILED" : (patch.status ?? c.status),
        updatedAt: at,
      };
      next.verdict = evaluate(next.ticket, next.situation, at);
      await store.put(next);
      await reschedule(next, alerts);
      return ok(next);
    }

    return fail(404, "no such route");
  } catch (err) {
    if (err instanceof z.ZodError) return fail(400, "invalid input", err.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
    if (err instanceof SyntaxError) return fail(400, "body must be JSON");
    console.error(err);
    return fail(500, "something went wrong");
  }
}
