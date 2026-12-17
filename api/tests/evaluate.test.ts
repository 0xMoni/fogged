import { describe, expect, it } from "vitest";
import { evaluate, formatDelay } from "../src/rules/index.js";
import type { Situation, Ticket } from "../src/rules/index.js";

// NDLS -> CNB sleeper, fog night of 29 Dec 2025 (made-up PNR)
const SCHEDULED = "2025-12-29T22:35:00+05:30";
const base: Ticket = {
  pnr: "2412345678",
  trainNo: "12004",
  boardingStation: "NDLS",
  destinationStation: "CNB",
  travelClass: "SL",
  scheduledDeparture: SCHEDULED,
  fare: 1840,
  passengers: 2,
  status: "CNF",
  quota: "GENERAL",
  ticketType: "E_TICKET",
};
const t = (over: Partial<Ticket> = {}): Ticket => ({ ...base, ...over });
const lateBy = (minutes: number, extra: Partial<Extract<Situation, { kind: "LATE" }>> = {}): Situation => ({
  kind: "LATE",
  expectedDeparture: new Date(Date.parse(SCHEDULED) + minutes * 60_000).toISOString(),
  ...extra,
});
const NOW = "2025-12-29T23:00:00+05:30";
const clauseIds = (v: ReturnType<typeof evaluate>) => v.clauses.map((c) => c.id);

describe("clause 6: train more than 3 hours late, passenger not travelling", () => {
  it("e-ticket: full fare via TDR, deadline = actual departure", () => {
    const v = evaluate(t(), lateBy(7 * 60), NOW);
    expect(v.outcome).toBe("FULL_REFUND");
    expect(v.action).toBe("FILE_TDR");
    expect(v.amount).toBe(1840);
    expect(v.delayMinutes).toBe(420);
    expect(v.deadline).toBe("2025-12-30T00:05:00.000Z"); // 22:35 IST + 7h = 05:35 IST
    expect(v.deadlineKind).toBe("ACTUAL_DEPARTURE");
    expect(v.tdrReason).toMatch(/Train Late More Than Three Hours/);
    expect(clauseIds(v)).toEqual(expect.arrayContaining(["6", "6(a)", "13(5)"]));
    expect(v.warnings.join(" ")).toMatch(/ACTUALLY leaves/);
    expect(v.warnings.join(" ")).toMatch(/false TDR claim/);
  });

  it("i-ticket: surrender at the counter before actual departure", () => {
    const v = evaluate(t({ ticketType: "I_TICKET" }), lateBy(240), NOW);
    expect(v.outcome).toBe("FULL_REFUND");
    expect(v.action).toBe("SURRENDER_AT_COUNTER");
    expect(clauseIds(v)).toContain("6(b)");
  });

  it.each(["RAC", "WL", "PARTIAL"] as const)("%s tickets also get the full fare", (status) => {
    const v = evaluate(t({ status }), lateBy(300), NOW);
    expect(v.outcome).toBe("FULL_REFUND");
    expect(v.amount).toBe(1840);
  });

  it("confirmed Tatkal still gets the full refund (11(d) points to clause 6)", () => {
    const v = evaluate(t({ quota: "TATKAL" }), lateBy(200), NOW);
    expect(v.outcome).toBe("FULL_REFUND");
    expect(clauseIds(v)).toContain("11(d)");
  });

  it("does NOT apply at exactly 3 hours (must be MORE than three hours)", () => {
    const v = evaluate(t(), lateBy(180), NOW);
    expect(v.outcome).toBe("NO_SPECIAL_REFUND");
    expect(v.action).toBe("CHECK_IRCTC");
    expect(v.amount).toBeNull();
  });

  it("applies at 3 hours 1 minute", () => {
    expect(evaluate(t(), lateBy(181), NOW).outcome).toBe("FULL_REFUND");
  });

  it("under 3 hours late: no special refund, and we don't invent cancellation charges", () => {
    const v = evaluate(t(), lateBy(95), NOW);
    expect(v.outcome).toBe("NO_SPECIAL_REFUND");
    expect(v.steps[0]).toMatch(/1h 35m/);
  });

  it("after the train has actually left: nothing (6(c), 13(5))", () => {
    const v = evaluate(t(), lateBy(420, { departed: true }), NOW);
    expect(v.outcome).toBe("TOO_LATE");
    expect(v.amount).toBe(0);
    expect(clauseIds(v)).toEqual(expect.arrayContaining(["6(c)", "13(5)"]));
  });

  it("expected time passed but train not confirmed gone: still claimable, loud warning", () => {
    const v = evaluate(t(), lateBy(200), "2025-12-30T02:30:00+05:30");
    expect(v.outcome).toBe("FULL_REFUND");
    expect(v.warnings[0]).toMatch(/RIGHT NOW/);
  });

  it("Premium Special Train: says it is unsure instead of guessing (clause 12)", () => {
    const v = evaluate(t({ premiumSpecialTrain: true }), lateBy(400), NOW);
    expect(v.outcome).toBe("UNSURE");
    expect(clauseIds(v)).toEqual(["12"]);
  });
});

describe("clause 5: train cancelled", () => {
  it("e-ticket: automatic refund, do not file a TDR", () => {
    const v = evaluate(t(), { kind: "CANCELLED" }, NOW);
    expect(v.outcome).toBe("AUTO_REFUND");
    expect(v.action).toBe("NONE");
    expect(v.amount).toBe(1840);
    expect(clauseIds(v)).toEqual(["5(a)"]);
  });

  it("i-ticket: counter within 72h of scheduled departure", () => {
    const v = evaluate(t({ ticketType: "I_TICKET" }), { kind: "CANCELLED" }, NOW);
    expect(v.action).toBe("SURRENDER_AT_COUNTER");
    expect(v.deadline).toBe("2026-01-01T17:05:00.000Z"); // 22:35 IST + 72h
    expect(v.deadlineKind).toBe("FIXED");
  });
});

describe("clause 14: train diverted", () => {
  it.each([
    ["PASSENGER_NOT_TRAVELLED", /Passenger Not Travelled/],
    ["SKIPS_BOARDING", /Not Touching Boarding/],
    ["SKIPS_DESTINATION", /Not Touching Destination/],
  ] as const)("%s: TDR within 72h of scheduled departure", (variant, reason) => {
    const v = evaluate(t(), { kind: "DIVERTED", variant }, NOW);
    expect(v.outcome).toBe("REFUND_CLAIMABLE");
    expect(v.action).toBe("FILE_TDR");
    expect(v.tdrReason).toMatch(reason);
    expect(v.deadline).toBe("2026-01-01T17:05:00.000Z");
  });

  it("i-ticket diversion is not covered by the e-ticket table: unsure", () => {
    expect(evaluate(t({ ticketType: "I_TICKET" }), { kind: "DIVERTED", variant: "SKIPS_BOARDING" }, NOW).outcome).toBe("UNSURE");
  });
});

describe("clause 4(a): fully wait-listed e-ticket after charting", () => {
  it("is refunded automatically minus clerkage, even if the train is late", () => {
    const v = evaluate(t({ status: "WL", chartPrepared: true }), lateBy(400), NOW);
    expect(v.outcome).toBe("AUTO_REFUND");
    expect(v.action).toBe("NONE");
    expect(clauseIds(v)).toEqual(["4(a)"]);
  });
});

describe("input validation", () => {
  it("rejects a bad date", () => {
    expect(() => evaluate(t({ scheduledDeparture: "tomorrow night" }), lateBy(300), NOW)).toThrow(/scheduledDeparture/);
  });
  it("rejects a negative fare", () => {
    expect(() => evaluate(t({ fare: -1 }), lateBy(300), NOW)).toThrow(/fare/);
  });
});

describe("formatDelay", () => {
  it.each([
    [420, "7h 0m"],
    [95, "1h 35m"],
    [45, "45m"],
    [-10, "10m early"],
  ])("%i → %s", (m, s) => expect(formatDelay(m)).toBe(s));
});
