import { useEffect, useState } from "react";
import { evaluate } from "../../api/src/rules/evaluate";
import { Board } from "./components/Board";
import { Button } from "./components/Field";
import { Signboard } from "./components/Signboard";
import { fmtTime, rupees, type Situation, type Ticket } from "./lib";

const at = (hhmm: string, nextDay = false) => Date.parse(`2025-12-${nextDay ? "30" : "29"}T${hhmm}:00+05:30`);

const ticket: Ticket = {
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

interface Event {
  t: number;
  text: string;
  expected: number;
  departed?: boolean;
}

const EVENTS: Event[] = [
  { t: at("22:10"), text: "On the platform. The board shows the train on time.", expected: at("22:35") },
  { t: at("22:40"), text: "Dense fog. Now 2 hours late.", expected: at("00:35", true) },
  { t: at("23:30"), text: "Now 4h 30m late. The full refund opens.", expected: at("03:05", true) },
  { t: at("00:50", true), text: "Fog gets worse. Now 7 hours late.", expected: at("05:35", true) },
  { t: at("03:40", true), text: "Visibility improves. The train makes up time: now expected at 04:40.", expected: at("04:40", true) },
  { t: at("04:40", true), text: "The train leaves New Delhi.", expected: at("04:40", true), departed: true },
];

const START = at("22:00");
const END = at("05:10", true);
const MS_PER_SIM_MINUTE = 70;

export function Replay() {
  const [now, setNow] = useState(START);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setNow((n) => {
        const next = n + 60_000;
        if (next >= END) setPlaying(false);
        return Math.min(next, END);
      });
    }, MS_PER_SIM_MINUTE);
    return () => clearInterval(id);
  }, [playing]);

  const seen = EVENTS.filter((e) => e.t <= now);
  const current = seen.at(-1) ?? EVENTS[0]!;
  const situation: Situation = { kind: "LATE", expectedDeparture: new Date(current.expected).toISOString(), departed: current.departed };
  const verdict = evaluate(ticket, situation, new Date(now).toISOString());

  const open = verdict.outcome === "FULL_REFUND";

  return (
    <div className="space-y-8">
      <div>
        <p className="text-lg text-ink-soft">
          Replay of a fog night at New Delhi, 29 Dec 2025. The ticket and times are made up, based on reports from that night, when trains at New
          Delhi ran up to 8 hours late.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Button
          onClick={() => {
            if (now >= END) setNow(START);
            setPlaying((p) => !p);
          }}
        >
          {playing ? "Pause" : now >= END ? "Play again" : now > START ? "Resume" : "Play the night"}
        </Button>
        <p className="condensed text-3xl font-extrabold tabular-nums">{fmtTime(new Date(now).toISOString())}</p>
      </div>

      <input
        type="range"
        aria-label="Time of night"
        min={START}
        max={END}
        step={60_000}
        value={now}
        onChange={(e) => {
          setPlaying(false);
          setNow(Number(e.target.value));
        }}
        className="w-full accent-ink"
      />

      <Board ticket={ticket} verdict={verdict} expected={situation.expectedDeparture} at={now} />

      <div className="min-h-20">
        {open ? (
          <div className="flex flex-wrap items-end gap-4">
            <Signboard hindi="पूरा किराया वापस" english="Full refund" />
            <p className="condensed text-5xl leading-none font-extrabold">{rupees(ticket.fare)}</p>
          </div>
        ) : verdict.outcome === "TOO_LATE" ? (
          <p className="text-3xl font-extrabold text-stop">Gone. Anyone who hadn't filed gets nothing.</p>
        ) : (
          <p className="text-2xl font-bold text-ink-soft">Not late enough yet for a full refund.</p>
        )}
      </div>

      <ol className="space-y-3">
        {EVENTS.map((e) => {
          const past = e.t <= now;
          return (
            <li key={e.t} className={`flex gap-4 transition-opacity ${past ? "" : "opacity-35"}`}>
              <time className="condensed w-14 shrink-0 text-lg font-bold tabular-nums">{fmtTime(new Date(e.t).toISOString())}</time>
              <span className={e === current ? "font-semibold" : ""}>{e.text}</span>
            </li>
          );
        })}
      </ol>

      <p className="rounded-lg bg-mist p-4 text-lg">
        Someone who filed the TDR at 23:30 gets {rupees(ticket.fare)} back. Someone who waited for the 05:35 estimate got nothing, because the train left
        at 04:40. That's why Fogged tells you to file as soon as you decide not to travel.
      </p>
    </div>
  );
}
