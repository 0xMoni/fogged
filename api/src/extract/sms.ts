import type { BookingStatus, Quota, Ticket } from "../rules/types.js";

export type TicketField = keyof Ticket;

export interface Extraction {
  ticket: Partial<Ticket>;
  source: Partial<Record<TicketField, string>>;
  missing: TicketField[];
}

const REQUIRED: TicketField[] = ["pnr", "trainNo", "scheduledDeparture", "boardingStation", "destinationStation", "travelClass", "fare", "status"];

const CLASSES = ["1A", "2A", "3A", "3E", "SL", "CC", "EC", "2S", "FC"];
const NOT_STATIONS = new Set(["PNR", "TRN", "DOJ", "DP", "DEP", "TIME", "FARE", "RAC", "WL", "CNF", "IRCTC", "PG", "SC", "TQ", "GN", "INR", "RS", ...CLASSES]);

const pad = (n: string | number) => String(n).padStart(2, "0");

export function parseSms(raw: string): Extraction {
  const text = raw.replace(/\s+/g, " ").trim();
  const t: Partial<Ticket> = {};
  const src: Partial<Record<TicketField, string>> = {};

  const take = (field: TicketField, re: RegExp, fn: (m: RegExpMatchArray) => unknown) => {
    const m = text.match(re);
    if (!m) return;
    const value = fn(m);
    if (value === undefined) return;
    (t as Record<string, unknown>)[field] = value;
    src[field] = m[0].trim();
  };

  take("pnr", /PNR\s*(?:No\.?)?\s*[:\-]?\s*(\d{10})\b/i, (m) => m[1]);
  take("trainNo", /(?:TRN|Train\s*(?:No\.?)?)\s*[:\-]?\s*(\d{5})\b/i, (m) => m[1]);
  take("travelClass", new RegExp(`\\b(${CLASSES.join("|")})\\b`), (m) => m[1]);
  take("fare", /Fare\s*[:\-]?\s*(?:Rs\.?|₹|INR)?\s*([\d,]+(?:\.\d{1,2})?)/i, (m) => Number(m[1]!.replace(/,/g, "")));

  const route = [...text.matchAll(/\b([A-Z]{2,5})\s*(?:-|TO|→|>)\s*([A-Z]{2,5})\b/g)].find(
    (m) => !NOT_STATIONS.has(m[1]!) && !NOT_STATIONS.has(m[2]!),
  );
  if (route) {
    t.boardingStation = route[1];
    t.destinationStation = route[2];
    src.boardingStation = src.destinationStation = route[0];
  }

  const date = text.match(/DOJ\s*[:\-]?\s*(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/i);
  const time = text.match(/\b(?:DP|DEP(?:ARTURE)?|TIME)\s*[:\-]?\s*(\d{1,2})[:.]?(\d{2})\b/i);
  if (date && time) {
    const year = date[3]!.length === 2 ? `20${date[3]}` : date[3];
    t.scheduledDeparture = `${year}-${pad(date[2]!)}-${pad(date[1]!)}T${pad(time[1]!)}:${time[2]}:00+05:30`;
    src.scheduledDeparture = `${date[0]} ${time[0]}`;
  }

  const seats = [...text.matchAll(/\b(?:(WL|RAC|RLWL|PQWL|GNWL|TQWL)\s*\d+|[A-Z]{1,2}\d{1,2}\s+\d{1,3})\b/g)];
  if (seats.length) {
    const kinds = new Set(seats.map((s) => (s[1] ? (s[1] === "RAC" ? "RAC" : "WL") : "CNF")));
    t.status = (kinds.size > 1 ? "PARTIAL" : [...kinds][0]) as BookingStatus;
    t.passengers = seats.length;
    src.status = seats.map((s) => s[0]).join(", ");
  } else {
    const plus = text.match(/\+\s*(\d)\b/);
    if (plus) t.passengers = Number(plus[1]) + 1;
  }

  const quota: Quota | undefined = /\bPT\b|premium\s*tatkal/i.test(text)
    ? "PREMIUM_TATKAL"
    : /\bTQ\b|tatkal/i.test(text)
      ? "TATKAL"
      : undefined;
  if (quota) t.quota = quota;

  t.ticketType = "E_TICKET";

  return { ticket: t, source: src, missing: REQUIRED.filter((f) => t[f] === undefined) };
}
