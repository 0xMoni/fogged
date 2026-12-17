import { useState } from "react";
import { Button, Field, inputClass } from "../components/Field";
import { fmtDelay, fmtTime, fromLocalInput, toLocalInput, type Situation, type Ticket } from "../lib";

type Kind = Situation["kind"];
const QUICK = [210, 300, 480];

export function DelayStep({ ticket, busy, onSubmit }: { ticket: Ticket; busy: boolean; onSubmit: (s: Situation) => void }) {
  const scheduled = Date.parse(ticket.scheduledDeparture);
  const [kind, setKind] = useState<Kind>("LATE");
  const [expected, setExpected] = useState(new Date(scheduled + 300 * 60_000).toISOString());
  const [departed, setDeparted] = useState(false);
  const [variant, setVariant] = useState<Extract<Situation, { kind: "DIVERTED" }>["variant"]>("PASSENGER_NOT_TRAVELLED");

  const delay = Math.round((Date.parse(expected) - scheduled) / 60_000);

  function submit() {
    if (kind === "LATE") onSubmit({ kind, expectedDeparture: expected, departed });
    else if (kind === "CANCELLED") onSubmit({ kind });
    else onSubmit({ kind, variant });
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="What happened to the train">
        {(
          [
            ["LATE", "Running late"],
            ["CANCELLED", "Cancelled"],
            ["DIVERTED", "Diverted"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            role="radio"
            aria-checked={kind === value}
            onClick={() => setKind(value)}
            className={`rounded-md border-2 px-2 py-2.5 font-semibold ${kind === value ? "border-ink bg-ink text-mist" : "border-ink/25 bg-mist"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {kind === "LATE" && (
        <>
          <Field label={`When is it expected to leave ${ticket.boardingStation} now?`}>
            <input
              type="datetime-local"
              className={inputClass}
              value={toLocalInput(expected)}
              onChange={(e) => e.target.value && setExpected(new Date(Date.parse(fromLocalInput(e.target.value))).toISOString())}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            {QUICK.map((m) => (
              <button
                key={m}
                onClick={() => setExpected(new Date(scheduled + m * 60_000).toISOString())}
                className="rounded-full border-2 border-ink/25 bg-mist px-3 py-1 text-sm font-semibold hover:border-ink"
              >
                {fmtDelay(m)} late
              </button>
            ))}
          </div>
          <p className="text-lg">
            Due at {fmtTime(ticket.scheduledDeparture)}, now expected at {fmtTime(expected)}.{" "}
            <strong className={delay > 180 ? "text-go" : ""}>{delay > 0 ? `${fmtDelay(delay)} late.` : "Not late."}</strong>
          </p>
          <p className="text-sm text-ink-soft">Check the live time on NTES, by calling 139, or on the station board.</p>
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={departed} onChange={(e) => setDeparted(e.target.checked)} className="mt-1 size-5 accent-ink" />
            <span>The train has already left {ticket.boardingStation}</span>
          </label>
        </>
      )}

      {kind === "DIVERTED" && (
        <Field label="What does the diversion mean for you?">
          <select className={inputClass} value={variant} onChange={(e) => setVariant(e.target.value as typeof variant)}>
            <option value="PASSENGER_NOT_TRAVELLED">I'm not travelling on the new route</option>
            <option value="SKIPS_BOARDING">It no longer stops at my boarding station</option>
            <option value="SKIPS_DESTINATION">It no longer stops at my destination</option>
          </select>
        </Field>
      )}

      <Button onClick={submit} disabled={busy}>
        {busy ? "Checking…" : "Check my refund"}
      </Button>
    </div>
  );
}
