import type { Situation, Ticket, Verdict } from "../../api/src/rules/types";

export type { Situation, Ticket, Verdict };

export interface Extraction {
  ticket: Partial<Ticket>;
  source: Partial<Record<keyof Ticket, string>>;
  missing: (keyof Ticket)[];
}

export interface Case {
  id: string;
  ticket: Ticket;
  situation: Situation;
  verdict: Verdict;
  status: "OPEN" | "FILED" | "REFUNDED" | "CLOSED";
  tdrRef?: string;
}

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8787";

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(API + path, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const details = Array.isArray(data.details) ? ` (${data.details.join("; ")})` : "";
    throw new Error((data.error ?? `Request failed with ${res.status}`) + details);
  }
  return data as T;
}

export const api = {
  extract: (text: string) => call<Extraction>("POST", "/extract", { text }),
  createCase: (ticket: Ticket, situation: Situation) => call<Case>("POST", "/cases", { ticket, situation }),
  getCase: (id: string) => call<Case>("GET", `/cases/${id}`),
  updateCase: (id: string, patch: { situation?: Situation; tdrRef?: string }) => call<Case>("PATCH", `/cases/${id}`, patch),
};

const IST = "Asia/Kolkata";

export const fmtTime = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

export const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

export const rupees = (n: number) => "₹" + n.toLocaleString("en-IN");

export function fmtDelay(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

export function fmtCountdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

// datetime-local works in the browser's zone; tickets are always IST
export function toLocalInput(iso: string) {
  const d = new Date(Date.parse(iso) + 5.5 * 3600_000);
  return d.toISOString().slice(0, 16);
}
export const fromLocalInput = (value: string) => `${value}:00+05:30`;

// a booking SMS for a train that was due to leave about an hour ago, for trying the app
export function sampleSms(now = Date.now()) {
  const due = new Date(now - 60 * 60_000 + 5.5 * 3600_000);
  const dd = String(due.getUTCDate()).padStart(2, "0");
  const mm = String(due.getUTCMonth() + 1).padStart(2, "0");
  const yy = String(due.getUTCFullYear()).slice(2);
  const hh = String(due.getUTCHours()).padStart(2, "0");
  return `PNR:2412345678,TRN:12004,DOJ:${dd}-${mm}-${yy},SL,NDLS-CNB,DP:${hh}:${due.getUTCMinutes() < 30 ? "05" : "35"},\nMONI KUMARI+1,S4 32,S4 33,\nFare:1840.00,C Fee:17.7+PG chgs.`;
}
