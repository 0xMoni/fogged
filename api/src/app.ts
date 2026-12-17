import { z } from "zod";
import { parseSms } from "./extract/sms.js";
import { evaluate } from "./rules/evaluate.js";
import { createCaseSchema, extractSchema, updateCaseSchema } from "./schema.js";
import { newCaseId, type Case, type CaseStore } from "./store.js";

export interface Request {
  method: string;
  path: string;
  body?: unknown;
}

export interface Response {
  status: number;
  body: unknown;
}

export interface Deps {
  store: CaseStore;
  now?: () => string;
}

const ok = (body: unknown, status = 200): Response => ({ status, body });
const fail = (status: number, error: string, details?: unknown): Response => ({ status, body: { error, details } });

export async function route(req: Request, { store, now = () => new Date().toISOString() }: Deps): Promise<Response> {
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
