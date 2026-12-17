import { useState } from "react";
import { Button, Field, inputClass } from "../components/Field";
import { fromLocalInput, toLocalInput, type Extraction, type Ticket } from "../lib";

const defaults: Partial<Ticket> = { passengers: 1, quota: "GENERAL", ticketType: "E_TICKET", status: "CNF" };

function complete(t: Partial<Ticket>): Ticket | null {
  const ok =
    /^\d{10}$/.test(t.pnr ?? "") &&
    /^\d{5}$/.test(t.trainNo ?? "") &&
    /^[A-Z]{2,5}$/.test(t.boardingStation ?? "") &&
    /^[A-Z]{2,5}$/.test(t.destinationStation ?? "") &&
    !!t.travelClass &&
    !!t.scheduledDeparture &&
    typeof t.fare === "number" &&
    t.fare >= 0;
  return ok ? (t as Ticket) : null;
}

export function ConfirmStep({ extraction, onConfirm }: { extraction: Extraction; onConfirm: (t: Ticket) => void }) {
  const [t, setT] = useState<Partial<Ticket>>({ ...defaults, ...extraction.ticket });
  const src = extraction.source;
  const miss = (k: keyof Ticket) => extraction.missing.includes(k) && !t[k];
  const set = <K extends keyof Ticket>(k: K, v: Ticket[K] | undefined) => setT((prev) => ({ ...prev, [k]: v }));
  const upper = (v: string) => v.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5);
  const ready = complete(t);

  return (
    <div className="space-y-5">
      <p className="text-ink-soft">Check these against your ticket. Fix anything we read wrong.</p>

      <div className="grid grid-cols-2 gap-4">
        <Field label="PNR" hint={src.pnr} missing={miss("pnr")}>
          <input className={inputClass} inputMode="numeric" value={t.pnr ?? ""} onChange={(e) => set("pnr", e.target.value.replace(/\D/g, "").slice(0, 10))} />
        </Field>
        <Field label="Train number" hint={src.trainNo} missing={miss("trainNo")}>
          <input className={inputClass} inputMode="numeric" value={t.trainNo ?? ""} onChange={(e) => set("trainNo", e.target.value.replace(/\D/g, "").slice(0, 5))} />
        </Field>
        <Field label="Boarding at" hint={src.boardingStation} missing={miss("boardingStation")}>
          <input className={inputClass} value={t.boardingStation ?? ""} onChange={(e) => set("boardingStation", upper(e.target.value))} />
        </Field>
        <Field label="Going to" missing={miss("destinationStation")}>
          <input className={inputClass} value={t.destinationStation ?? ""} onChange={(e) => set("destinationStation", upper(e.target.value))} />
        </Field>
      </div>

      <Field label="Scheduled departure from your station" hint={src.scheduledDeparture} missing={miss("scheduledDeparture")}>
        <input
          type="datetime-local"
          className={inputClass}
          value={t.scheduledDeparture ? toLocalInput(t.scheduledDeparture) : ""}
          onChange={(e) => set("scheduledDeparture", e.target.value ? fromLocalInput(e.target.value) : undefined)}
        />
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field label="Total fare paid (₹)" hint={src.fare} missing={miss("fare")}>
          <input
            className={inputClass}
            inputMode="decimal"
            value={t.fare ?? ""}
            onChange={(e) => set("fare", e.target.value === "" ? undefined : Number(e.target.value.replace(/[^\d.]/g, "")))}
          />
        </Field>
        <Field label="Class" hint={src.travelClass} missing={miss("travelClass")}>
          <select className={inputClass} value={t.travelClass ?? ""} onChange={(e) => set("travelClass", e.target.value)}>
            <option value="">Pick one</option>
            {["SL", "3E", "3A", "2A", "1A", "CC", "EC", "2S"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Booking status" hint={src.status}>
          <select className={inputClass} value={t.status} onChange={(e) => set("status", e.target.value as Ticket["status"])}>
            <option value="CNF">Confirmed</option>
            <option value="RAC">RAC</option>
            <option value="WL">Waiting list</option>
            <option value="PARTIAL">Some confirmed</option>
          </select>
        </Field>
        <Field label="Quota">
          <select className={inputClass} value={t.quota} onChange={(e) => set("quota", e.target.value as Ticket["quota"])}>
            <option value="GENERAL">General</option>
            <option value="TATKAL">Tatkal</option>
            <option value="PREMIUM_TATKAL">Premium Tatkal</option>
            <option value="LADIES">Ladies</option>
            <option value="SENIOR">Senior citizen</option>
            <option value="OTHER">Other</option>
          </select>
        </Field>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ink-soft">Where did you book?</legend>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["E_TICKET", "Online (IRCTC)"],
              ["I_TICKET", "Station counter"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-md border-2 px-3 py-2.5 text-center font-semibold ${
                t.ticketType === value ? "border-ink bg-ink text-mist" : "border-ink/25 bg-mist"
              }`}
            >
              <input type="radio" name="ticketType" className="sr-only" checked={t.ticketType === value} onChange={() => set("ticketType", value)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <Button disabled={!ready} onClick={() => ready && onConfirm(ready)}>
        These details are right
      </Button>
    </div>
  );
}
