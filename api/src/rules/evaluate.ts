import { CLAUSES, TDR_REASONS } from "./clauses.js";
import type { IsoDateTime, Situation, Ticket, Verdict } from "./types.js";

// clause 6 says "more than three hours", so 180 exactly doesn't count
export const LATE_THRESHOLD_MINUTES = 180;
const SEVENTY_TWO_HOURS_MS = 72 * 60 * 60 * 1000;

const FARE_NOTE =
  "Full fare under clause 6. The IRCTC convenience fee and payment gateway charges are not part of the fare, so they may not come back.";

const MOVING_DEADLINE_WARNING =
  "Your deadline is when the train ACTUALLY leaves. A late train can make up time and leave earlier than the expected time shown, so file as soon as you have decided not to travel.";

const FALSE_CLAIM_WARNING =
  "Only file if you really won't travel. IRCTC says a false TDR claim can lead to legal action or a deactivated IRCTC account.";

const E_TICKET_TDR_STEPS = (reason: string): string[] => [
  "Open the IRCTC Rail Connect app or irctc.co.in and log in with the account that booked the ticket.",
  "Go to My Transactions → File TDR.",
  "Pick this PNR and select every passenger on it.",
  `Choose the reason "${reason}"`,
  "Submit, then save the TDR reference number. Fogged can track the refund with it.",
];

const minutesBetween = (from: IsoDateTime, to: IsoDateTime): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / 60_000);

const plusMs = (iso: IsoDateTime, ms: number): IsoDateTime => new Date(Date.parse(iso) + ms).toISOString();

function assertValidInput(ticket: Ticket, situation: Situation, now: IsoDateTime): void {
  const times: [string, string][] = [
    ["ticket.scheduledDeparture", ticket.scheduledDeparture],
    ["now", now],
  ];
  if (situation.kind === "LATE") times.push(["situation.expectedDeparture", situation.expectedDeparture]);
  for (const [name, value] of times) {
    if (Number.isNaN(Date.parse(value))) throw new Error(`${name} is not a valid ISO date-time: ${value}`);
  }
  if (!(ticket.fare >= 0)) throw new Error(`ticket.fare must be a non-negative number, got ${ticket.fare}`);
}

export function evaluate(ticket: Ticket, situation: Situation, now: IsoDateTime): Verdict {
  assertValidInput(ticket, situation, now);

  // 4(a): fully WL after chart is refunded automatically
  if (ticket.ticketType === "E_TICKET" && ticket.status === "WL" && ticket.chartPrepared) {
    return {
      outcome: "AUTO_REFUND",
      action: "NONE",
      amount: null,
      amountNote: "Fare minus clerkage (₹60 per passenger, plus GST for AC classes), credited automatically.",
      delayMinutes: situation.kind === "LATE" ? minutesBetween(ticket.scheduledDeparture, situation.expectedDeparture) : null,
      deadline: null,
      deadlineKind: null,
      steps: ["Nothing to do. Your ticket stayed wait-listed after the chart, so the refund is automatic."],
      warnings: [],
      clauses: [CLAUSES.wl4a],
    };
  }

  if (situation.kind === "CANCELLED") return cancelled(ticket);
  if (situation.kind === "DIVERTED") return diverted(ticket, situation.variant);
  return late(ticket, situation.expectedDeparture, situation.departed === true, now);
}

function cancelled(ticket: Ticket): Verdict {
  if (ticket.ticketType === "E_TICKET") {
    return {
      outcome: "AUTO_REFUND",
      action: "NONE",
      amount: ticket.status === "WL" ? null : ticket.fare,
      amountNote:
        ticket.status === "WL"
          ? "Wait-listed tickets are refunded automatically; clerkage may be deducted."
          : "Full fare, credited automatically to the account you paid from.",
      delayMinutes: null,
      deadline: null,
      deadlineKind: null,
      steps: ["Nothing to do. Don't file a TDR: for a cancelled train the refund is automatic."],
      warnings: [],
      clauses: [CLAUSES.cancelled5a],
    };
  }
  return {
    outcome: "REFUND_CLAIMABLE",
    action: "SURRENDER_AT_COUNTER",
    amount: null,
    amountNote: "Refund decided at the reservation counter.",
    delayMinutes: null,
    deadline: plusMs(ticket.scheduledDeparture, SEVENTY_TWO_HOURS_MS),
    deadlineKind: "FIXED",
    steps: ["Take the ticket to any computerised reservation counter and cancel it within 72 hours of the scheduled departure."],
    warnings: [],
    clauses: [CLAUSES.cancelled5b],
  };
}

function diverted(ticket: Ticket, variant: "PASSENGER_NOT_TRAVELLED" | "SKIPS_BOARDING" | "SKIPS_DESTINATION"): Verdict {
  const reason = {
    PASSENGER_NOT_TRAVELLED: TDR_REASONS.divertedNotTravelled,
    SKIPS_BOARDING: TDR_REASONS.divertedSkipsBoarding,
    SKIPS_DESTINATION: TDR_REASONS.divertedSkipsDestination,
  }[variant];

  if (ticket.ticketType === "I_TICKET") {
    return unsure("The diversion rules in IRCTC's table are written for e-tickets. Ask at the reservation counter.", [CLAUSES.diverted14]);
  }
  return {
    outcome: "REFUND_CLAIMABLE",
    action: "FILE_TDR",
    amount: null,
    amountNote: "The zonal railway decides the amount for diverted trains.",
    delayMinutes: null,
    deadline: plusMs(ticket.scheduledDeparture, SEVENTY_TWO_HOURS_MS),
    deadlineKind: "FIXED",
    tdrReason: reason,
    steps: E_TICKET_TDR_STEPS(reason),
    warnings: [FALSE_CLAIM_WARNING],
    clauses: [CLAUSES.diverted14, CLAUSES.falseClaim14],
  };
}

function late(ticket: Ticket, expectedDeparture: IsoDateTime, departed: boolean, now: IsoDateTime): Verdict {
  const delayMinutes = minutesBetween(ticket.scheduledDeparture, expectedDeparture);

  if (ticket.premiumSpecialTrain) {
    return {
      ...unsure("Premium Special Train tickets can only be cancelled if the train is cancelled; the rules don't say how late running is handled.", [CLAUSES.premium12]),
      delayMinutes,
    };
  }

  if (delayMinutes <= LATE_THRESHOLD_MINUTES) {
    return {
      outcome: "NO_SPECIAL_REFUND",
      action: "CHECK_IRCTC",
      amount: null,
      amountNote: "Normal cancellation charges apply. Fogged doesn't calculate those; check IRCTC.",
      delayMinutes,
      deadline: null,
      deadlineKind: null,
      steps: [
        `The full refund needs a delay of MORE than 3 hours at your boarding station. Right now it is ${formatDelay(delayMinutes)}.`,
        "If the delay grows past 3 hours, update it here and check again.",
      ],
      warnings: [],
      clauses: [CLAUSES.late6],
    };
  }

  const clauses = [CLAUSES.late6, ...(ticket.quota === "TATKAL" || ticket.quota === "PREMIUM_TATKAL" ? [CLAUSES.tatkal11d] : [])];

  if (departed) {
    return {
      outcome: "TOO_LATE",
      action: "NONE",
      amount: 0,
      delayMinutes,
      deadline: expectedDeparture,
      deadlineKind: "ACTUAL_DEPARTURE",
      steps: ["The train has already left your boarding station, so a late-running refund is no longer possible."],
      warnings: [],
      clauses: [...clauses, CLAUSES.late6c, CLAUSES.late13_5],
    };
  }

  const warnings = [MOVING_DEADLINE_WARNING, FALSE_CLAIM_WARNING];
  if (Date.parse(now) >= Date.parse(expectedDeparture)) {
    warnings.unshift("The expected departure time has passed. If the train is still at your station, file RIGHT NOW and update the delay here.");
  }

  if (ticket.ticketType === "I_TICKET") {
    return {
      outcome: "FULL_REFUND",
      action: "SURRENDER_AT_COUNTER",
      amount: ticket.fare,
      amountNote: "Full fare under clause 6.",
      delayMinutes,
      deadline: expectedDeparture,
      deadlineKind: "ACTUAL_DEPARTURE",
      steps: [
        "Go to the reservation counter at your station with the ticket.",
        "Surrender it for a full refund, saying the train is running more than 3 hours late and you are not travelling.",
      ],
      warnings,
      clauses: [...clauses, CLAUSES.late6b],
    };
  }

  return {
    outcome: "FULL_REFUND",
    action: "FILE_TDR",
    amount: ticket.fare,
    amountNote: FARE_NOTE,
    delayMinutes,
    deadline: expectedDeparture,
    deadlineKind: "ACTUAL_DEPARTURE",
    tdrReason: TDR_REASONS.late,
    steps: E_TICKET_TDR_STEPS(TDR_REASONS.late),
    warnings,
    clauses: [...clauses, CLAUSES.late6a, CLAUSES.late13_5, CLAUSES.falseClaim14],
  };
}

function unsure(reason: string, clauses: Verdict["clauses"]): Verdict {
  return {
    outcome: "UNSURE",
    action: "CHECK_IRCTC",
    amount: null,
    amountNote: reason,
    delayMinutes: null,
    deadline: null,
    deadlineKind: null,
    steps: [reason, "Call 139 or check with IRCTC before cancelling."],
    warnings: [],
    clauses,
  };
}

export function formatDelay(minutes: number): string {
  const h = Math.floor(Math.abs(minutes) / 60);
  const m = Math.abs(minutes) % 60;
  const text = h > 0 ? `${h}h ${m}m` : `${m}m`;
  return minutes < 0 ? `${text} early` : text;
}
