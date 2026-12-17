import { reschedule, type AlertDeps } from "./alerts.js";
import { reminderTimes, summary } from "./reminders.js";
import { evaluate } from "./rules/evaluate.js";
import type { Case } from "./store.js";

export interface TelegramUpdate {
  message?: { chat: { id: number }; text?: string };
}

const HELP = [
  "Fogged helps you claim a full refund when your train is more than 3 hours late.",
  "Start from the website and tap 'Get alerts on Telegram'. Then you can send:",
  "/late 05:35  the new expected departure time",
  "/filed TDR123  once you've filed, to stop reminders",
  "/status  see where things stand",
].join("\n");

const ist = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

// "05:35" -> the first such time at or after the scheduled departure, in IST
export function expectedFrom(hhmm: string, scheduled: string): string | null {
  const m = hhmm.match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  const day = new Date(Date.parse(scheduled) + 5.5 * 3600_000).toISOString().slice(0, 10);
  let t = Date.parse(`${day}T${m[1]!.padStart(2, "0")}:${m[2]}:00+05:30`);
  if (t < Date.parse(scheduled)) t += 24 * 3600_000;
  return new Date(t).toISOString();
}

export async function handleUpdate(update: TelegramUpdate, deps: AlertDeps): Promise<void> {
  const msg = update.message;
  if (!msg?.text) return;
  const chatId = msg.chat.id;
  const reply = (text: string) => deps.notifier.telegram(chatId, text);
  const [cmd = "", ...args] = msg.text.trim().split(/\s+/);
  const arg = args.join(" ");

  const save = async (c: Case) => {
    const at = deps.now();
    c.verdict = evaluate(c.ticket, c.situation, at);
    c.updatedAt = at;
    await deps.store.put(c);
    await reschedule(c, deps);
    return c;
  };

  if (cmd === "/start" && arg) {
    const c = await deps.store.get(arg);
    if (!c) return reply("I couldn't find that case. It may have expired. Start again on the website.");
    c.telegramChatId = chatId;
    await deps.store.linkChat(chatId, c.id);
    await save(c);
    const times = reminderTimes(c, deps.now());
    return reply(summary(c) + (times.length ? `\n\nI'll remind you at ${times.map(ist).join(" and ")}.` : "") + "\n\nSend /late HH:MM if the time changes.");
  }

  const caseId = await deps.store.caseForChat(chatId);
  const c = caseId ? await deps.store.get(caseId) : undefined;
  if (!c) return reply(HELP);

  if (cmd === "/late") {
    if (c.situation.kind !== "LATE") return reply("This case isn't about a late train.");
    const expected = expectedFrom(arg, c.ticket.scheduledDeparture);
    if (!expected) return reply("Send the new time like this: /late 05:35");
    c.situation = { ...c.situation, expectedDeparture: expected };
    return reply(summary(await save(c)));
  }

  if (cmd === "/filed") {
    if (arg.length < 3) return reply("Send your TDR number like this: /filed TDR123456");
    c.tdrRef = arg.slice(0, 40);
    c.status = "FILED";
    await save(c);
    return reply(`Saved TDR ${c.tdrRef}. No more reminders. Once the railway approves it, the refund goes back to the account you paid from.`);
  }

  if (cmd === "/status") return reply(summary(c) + (c.tdrRef ? `\n\nTDR filed: ${c.tdrRef}` : ""));

  return reply(HELP);
}
