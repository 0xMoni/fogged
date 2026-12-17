import { formatDelay } from "./rules/evaluate.js";
import type { Case } from "./store.js";

const MIN = 60_000;
const OFFSETS = [90, 30];

const ist = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

/** When to ping: 90 and 30 minutes before the deadline, skipping times already gone. */
export function reminderTimes(c: Case, now: string): string[] {
  const { verdict } = c;
  if (c.status !== "OPEN" || !verdict.deadline || verdict.action !== "FILE_TDR") return [];
  const deadline = Date.parse(verdict.deadline);
  return OFFSETS.map((m) => deadline - m * MIN)
    .filter((t) => t > Date.parse(now) + MIN)
    .map((t) => new Date(t).toISOString());
}

export function summary(c: Case): string {
  const v = c.verdict;
  const train = `${c.ticket.trainNo} ${c.ticket.boardingStation}-${c.ticket.destinationStation}`;
  switch (v.outcome) {
    case "FULL_REFUND":
      return [
        `${train} is ${formatDelay(v.delayMinutes ?? 0)} late. You can get ${rupees(v.amount ?? 0)} back.`,
        `File the TDR before the train actually leaves (expected ${ist(v.deadline!)}). It could leave earlier.`,
        `Reason to pick: "${v.tdrReason}"`,
      ].join("\n\n");
    case "AUTO_REFUND":
      return `${train}: the refund is automatic. You don't need to do anything.`;
    case "REFUND_CLAIMABLE":
      return `${train}: file a TDR by ${ist(v.deadline!)} to claim a refund.`;
    case "TOO_LATE":
      return `${train} has left, so the late-running refund can't be claimed any more.`;
    case "NO_SPECIAL_REFUND":
      return `${train} is ${formatDelay(v.delayMinutes ?? 0)} late. The full refund needs more than 3 hours. Send /late HH:MM if the time changes.`;
    default:
      return `${train}: IRCTC's rules don't clearly cover this case. Check with 139 before cancelling.`;
  }
}

export function reminderText(c: Case, now: string): string | null {
  const v = c.verdict;
  if (c.status !== "OPEN" || v.outcome !== "FULL_REFUND" || !v.deadline) return null;
  const left = Math.max(0, Math.round((Date.parse(v.deadline) - Date.parse(now)) / MIN));
  return `About ${formatDelay(left)} left to claim ${rupees(v.amount ?? 0)} for ${c.ticket.trainNo}. Expected to leave at ${ist(v.deadline)}, maybe sooner.\n\nFiled already? Send /filed followed by your TDR number.`;
}
