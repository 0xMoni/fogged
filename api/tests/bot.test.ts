import { describe, expect, it } from "vitest";
import { remind } from "../src/alerts.js";
import { route } from "../src/app.js";
import { expectedFrom, handleUpdate } from "../src/bot.js";
import { reminderTimes } from "../src/reminders.js";
import { memoryStore, type Case } from "../src/store.js";

const ticket = {
  pnr: "2412345678",
  trainNo: "12004",
  boardingStation: "NDLS",
  destinationStation: "CNB",
  travelClass: "SL",
  scheduledDeparture: "2025-12-29T22:35:00+05:30",
  fare: 1840,
  passengers: 2,
  status: "CNF",
  quota: "GENERAL",
  ticketType: "E_TICKET",
};

function setup(now = "2025-12-29T23:30:00+05:30") {
  const sent: string[] = [];
  const scheduled = new Map<string, string[]>();
  const deps = {
    store: memoryStore(),
    now: () => now,
    notifier: { telegram: async (_: number, text: string) => void sent.push(text), email: async () => {} },
    scheduler: { set: async (id: string, times: string[]) => void scheduled.set(id, times) },
  };
  const msg = (text: string) => handleUpdate({ message: { chat: { id: 42 }, text } }, deps);
  const create = async (expected: string) =>
    (await route({ method: "POST", path: "/cases", body: { ticket, situation: { kind: "LATE", expectedDeparture: expected } } }, deps)).body as Case;
  return { deps, sent, scheduled, msg, create };
}

describe("expectedFrom", () => {
  it("picks the next day when the time is earlier than the scheduled departure", () => {
    expect(expectedFrom("05:35", "2025-12-29T22:35:00+05:30")).toBe("2025-12-30T00:05:00.000Z");
  });
  it("keeps the same day when later", () => {
    expect(expectedFrom("23:50", "2025-12-29T22:35:00+05:30")).toBe("2025-12-29T18:20:00.000Z");
  });
  it("rejects nonsense", () => {
    expect(expectedFrom("25:00", "2025-12-29T22:35:00+05:30")).toBeNull();
    expect(expectedFrom("soon", "2025-12-29T22:35:00+05:30")).toBeNull();
  });
});

describe("telegram bot", () => {
  it("/start links the chat, explains the refund and schedules reminders", async () => {
    const { sent, scheduled, msg, create } = setup();
    const c = await create("2025-12-30T05:35:00+05:30");
    await msg(`/start ${c.id}`);
    expect(sent[0]).toMatch(/₹1,840 back/);
    expect(sent[0]).toMatch(/04:05 and 05:05/);
    expect(scheduled.get(c.id)).toHaveLength(2);
  });

  it("/late re-runs the rules and moves the reminders", async () => {
    const { sent, scheduled, msg, create } = setup();
    const c = await create("2025-12-30T05:35:00+05:30");
    await msg(`/start ${c.id}`);
    await msg("/late 04:40");
    expect(sent.at(-1)).toMatch(/expected 04:40/);
    expect(scheduled.get(c.id)).toEqual(["2025-12-29T21:40:00.000Z", "2025-12-29T22:40:00.000Z"]);
  });

  it("/filed stops reminders", async () => {
    const { sent, scheduled, msg, create } = setup();
    const c = await create("2025-12-30T05:35:00+05:30");
    await msg(`/start ${c.id}`);
    await msg("/filed TDR998877");
    expect(sent.at(-1)).toMatch(/Saved TDR TDR998877/);
    expect(scheduled.get(c.id)).toEqual([]);
  });

  it("unknown chats get help, not an error", async () => {
    const { sent, msg } = setup();
    await msg("hello");
    expect(sent[0]).toMatch(/Start from the website/);
  });

  it("a fired reminder tells you how long is left", async () => {
    const { deps, sent, msg, create } = setup();
    const c = await create("2025-12-30T05:35:00+05:30");
    await msg(`/start ${c.id}`);
    await remind(c.id, { ...deps, now: () => "2025-12-30T04:05:00+05:30" });
    expect(sent.at(-1)).toMatch(/About 1h 30m left to claim ₹1,840/);
  });

  it("the webhook route checks Telegram's secret header", async () => {
    const { deps } = setup();
    const body = { message: { chat: { id: 1 }, text: "/status" } };
    expect((await route({ method: "POST", path: "/telegram", body, headers: {} }, { ...deps, telegramSecret: "s3" })).status).toBe(401);
    expect(
      (await route({ method: "POST", path: "/telegram", body, headers: { "x-telegram-bot-api-secret-token": "s3" } }, { ...deps, telegramSecret: "s3" })).status,
    ).toBe(200);
  });
});

describe("reminderTimes", () => {
  it("skips times that have already passed", async () => {
    const { create } = setup("2025-12-30T04:30:00+05:30");
    const c = await create("2025-12-30T05:35:00+05:30");
    expect(reminderTimes(c, "2025-12-30T04:30:00+05:30")).toEqual(["2025-12-29T23:35:00.000Z"]);
  });
});
