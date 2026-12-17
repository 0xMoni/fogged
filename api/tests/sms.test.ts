import { describe, expect, it } from "vitest";
import { parseSms } from "../src/extract/sms.js";

describe("parseSms", () => {
  it("reads a confirmed IRCTC booking SMS", () => {
    const sms = "PNR:2412345678,TRN:12004,DOJ:29-12-25,SL,NDLS-CNB,DP:22:35,\nMONI KUMARI+1,S4 32,S4 33,\nFare:1840.00,C Fee:17.7+PG chgs.";
    const { ticket, missing } = parseSms(sms);
    expect(missing).toEqual([]);
    expect(ticket).toMatchObject({
      pnr: "2412345678",
      trainNo: "12004",
      travelClass: "SL",
      boardingStation: "NDLS",
      destinationStation: "CNB",
      scheduledDeparture: "2025-12-29T22:35:00+05:30",
      fare: 1840,
      status: "CNF",
      passengers: 2,
    });
  });

  it("marks wait-listed and mixed tickets", () => {
    expect(parseSms("PNR:2412345678,TRN:12004,DOJ:29-12-2025,3A,NDLS TO CNB,DEP:2235,WL 12,WL 13,Fare:3120").ticket.status).toBe("WL");
    expect(parseSms("PNR:2412345678,TRN:12004,DOJ:29-12-25,3A,NDLS-CNB,DP:22:35,B2 14,RAC 3,Fare:3120").ticket.status).toBe("PARTIAL");
  });

  it("spots Tatkal", () => {
    expect(parseSms("PNR:2412345678,TRN:12004,DOJ:29-12-25,SL,TQ,NDLS-CNB,DP:22:35,S4 32,Fare:1240").ticket.quota).toBe("TATKAL");
  });

  it("keeps the matched text for each field so the user can check it", () => {
    const { source } = parseSms("PNR:2412345678,TRN:12004,DOJ:29-12-25,SL,NDLS-CNB,DP:22:35,S4 32,Fare:920");
    expect(source.fare).toBe("Fare:920");
    expect(source.scheduledDeparture).toBe("DOJ:29-12-25 DP:22:35");
  });

  it("reports what it couldn't find instead of guessing", () => {
    const { missing } = parseSms("my train 12004 is late, what do i do");
    expect(missing).toEqual(expect.arrayContaining(["pnr", "fare", "scheduledDeparture"]));
  });
});
