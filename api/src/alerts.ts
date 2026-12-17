import type { Notifier, Scheduler } from "./notify.js";
import { reminderText, reminderTimes } from "./reminders.js";
import { evaluate } from "./rules/evaluate.js";
import type { Case, CaseStore } from "./store.js";

export interface AlertDeps {
  store: CaseStore;
  notifier: Notifier;
  scheduler: Scheduler;
  now: () => string;
}

export async function reschedule(c: Case, { scheduler, now }: Pick<AlertDeps, "scheduler" | "now">) {
  if (!c.telegramChatId && !c.email) return;
  await scheduler.set(c.id, reminderTimes(c, now()));
}

// runs when a scheduled reminder fires
export async function remind(caseId: string, { store, notifier, now }: AlertDeps) {
  const c = await store.get(caseId);
  if (!c) return;
  const at = now();
  const text = reminderText({ ...c, verdict: evaluate(c.ticket, c.situation, at) }, at);
  if (!text) return;
  if (c.telegramChatId) await notifier.telegram(c.telegramChatId, text);
  if (c.email) await notifier.email(c.email, `Fogged: claim your refund for train ${c.ticket.trainNo}`, text);
}
