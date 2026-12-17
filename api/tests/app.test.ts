import { describe, expect, it } from "vitest";
import { route } from "../src/app.js";
import { memoryStore } from "../src/store.js";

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

const setup = () => {
  const deps = { store: memoryStore(), now: () => "2025-12-29T23:00:00+05:30" };
  return (method: string, path: string, body?: unknown) => route({ method, path, body }, deps);
};

describe("api", () => {
  it("creates a case, reads it back, and marks it filed", async () => {
    const call = setup();
    const created = await call("POST", "/cases", { ticket, situation: { kind: "LATE", expectedDeparture: "2025-12-30T05:35:00+05:30" } });
    expect(created.status).toBe(201);
    const c = created.body as { id: string; verdict: { outcome: string; amount: number } };
    expect(c.verdict).toMatchObject({ outcome: "FULL_REFUND", amount: 1840 });

    expect((await call("GET", `/cases/${c.id}`)).status).toBe(200);

    const filed = await call("PATCH", `/cases/${c.id}`, { tdrRef: "TDR123456" });
    expect(filed.body).toMatchObject({ status: "FILED", tdrRef: "TDR123456" });
  });

  it("updating the delay re-runs the rules", async () => {
    const call = setup();
    const { body } = await call("POST", "/cases", { ticket, situation: { kind: "LATE", expectedDeparture: "2025-12-30T00:35:00+05:30" } });
    const id = (body as { id: string }).id;
    expect((body as { verdict: { outcome: string } }).verdict.outcome).toBe("NO_SPECIAL_REFUND");

    const later = await call("PATCH", `/cases/${id}`, { situation: { kind: "LATE", expectedDeparture: "2025-12-30T03:00:00+05:30" } });
    expect(later.body).toMatchObject({ verdict: { outcome: "FULL_REFUND" } });
  });

  it("rejects bad input with readable errors", async () => {
    const res = await setup()("POST", "/cases", { ticket: { ...ticket, pnr: "123" }, situation: { kind: "CANCELLED" } });
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).toMatch(/PNR is 10 digits/);
  });

  it("404s unknown cases and routes", async () => {
    const call = setup();
    expect((await call("GET", "/cases/doesnotexist")).status).toBe(404);
    expect((await call("DELETE", "/everything")).status).toBe(404);
  });

  it("extracts fields from a pasted SMS", async () => {
    const res = await setup()("POST", "/extract", { text: "PNR:2412345678,TRN:12004,DOJ:29-12-25,SL,NDLS-CNB,DP:22:35,S4 32,Fare:920" });
    expect(res.body).toMatchObject({ ticket: { pnr: "2412345678", fare: 920 }, missing: [] });
  });
});
