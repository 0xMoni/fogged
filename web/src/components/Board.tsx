import { useEffect, useState } from "react";
import { fmtCountdown, fmtDelay, fmtTime, type Ticket, type Verdict } from "../lib";

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export function Board({ ticket, verdict, expected, at }: { ticket: Ticket; verdict: Verdict; expected?: string; at?: number }) {
  const live = useNow();
  const now = at ?? live;
  const left = verdict.deadline ? Date.parse(verdict.deadline) - now : null;
  const route = `${ticket.boardingStation}-${ticket.destinationStation}`;

  return (
    <figure className="board overflow-hidden rounded-lg p-4 sm:p-5" aria-label="Departure board">
      <div className="row flex justify-between gap-4 text-xl font-bold sm:text-2xl">
        <span>{ticket.trainNo}</span>
        <span>{route}</span>
      </div>
      <div className="row mt-1 flex justify-between gap-4 text-lg font-semibold sm:text-xl">
        <span>EXP {expected ? fmtTime(expected) : verdict.deadline ? fmtTime(verdict.deadline) : "--:--"}</span>
        <span>{verdict.delayMinutes != null && verdict.delayMinutes > 0 ? `LATE ${fmtDelay(verdict.delayMinutes).toUpperCase()}` : ""}</span>
      </div>
      <div className="row mt-4 text-[3.25rem] leading-none font-black tracking-tight sm:text-7xl" aria-live="off">
        {left == null ? "--:--:--" : left > 0 ? fmtCountdown(left) : "00:00:00"}
      </div>
      <figcaption className="mt-3 font-sans text-sm text-led/80 [text-shadow:none]">
        {left == null
          ? "No deadline for this case."
          : left > 0
            ? verdict.deadlineKind === "ACTUAL_DEPARTURE"
              ? "Time left to claim if it leaves at the expected time. It could leave sooner."
              : "Time left to claim."
            : "The expected time has passed."}
      </figcaption>
    </figure>
  );
}
