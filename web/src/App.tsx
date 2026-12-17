import { useEffect, useState } from "react";
import { Signboard } from "./components/Signboard";
import { Step } from "./components/Step";
import { api, fmtDateTime, fmtDelay, rupees, type Case, type Extraction, type Situation, type Ticket } from "./lib";
import { ConfirmStep } from "./steps/ConfirmStep";
import { DelayStep } from "./steps/DelayStep";
import { Replay } from "./Replay";
import { PasteStep } from "./steps/PasteStep";
import { VerdictView } from "./steps/VerdictView";

type Stage = "paste" | "confirm" | "delay" | "verdict";
const ORDER: Stage[] = ["paste", "confirm", "delay", "verdict"];

function situationSummary(s: Situation, delay: number | null) {
  if (s.kind === "CANCELLED") return "Train cancelled";
  if (s.kind === "DIVERTED") return "Train diverted";
  return delay != null ? `${fmtDelay(Math.max(0, delay))} late${s.departed ? ", already left" : ""}` : "Running late";
}

const isReplay = new URLSearchParams(location.search).has("replay");

export default function App() {
  const [stage, setStage] = useState<Stage>("paste");
  const [extraction, setExtraction] = useState<Extraction | null>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [c, setCase] = useState<Case | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const id = new URLSearchParams(location.search).get("case");
    if (!id) return;
    api
      .getCase(id)
      .then((found) => {
        setCase(found);
        setTicket(found.ticket);
        setStage("verdict");
      })
      .catch(() => setError("That case link has expired or doesn't exist. Start again below."));
  }, []);

  async function check(situation: Situation) {
    if (!ticket) return;
    setBusy(true);
    setError("");
    try {
      const created = await api.createCase(ticket, situation);
      setCase(created);
      setStage("verdict");
      history.replaceState(null, "", `?case=${created.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const state = (s: Stage) => {
    const diff = ORDER.indexOf(s) - ORDER.indexOf(stage);
    return diff < 0 ? "done" : diff === 0 ? "active" : "todo";
  };

  const pnr = ticket?.pnr ?? extraction?.ticket.pnr;
  const flow = (
    <>
      {error && <p className="mb-6 rounded-md bg-stop px-4 py-3 font-semibold text-mist">{error}</p>}

      <div className="space-y-8 border-l-2 border-ink/15 [&>section]:-ml-[17px]">
        <Step n={1} title="Your ticket" state={state("paste")} onEdit={() => setStage("paste")} summary={pnr && `PNR ${pnr}`}>
          <PasteStep
            onRead={(e) => {
              setExtraction(e);
              setStage("confirm");
            }}
          />
        </Step>

        <Step
          n={2}
          title="Check the details"
          state={state("confirm")}
          onEdit={() => setStage("confirm")}
          summary={ticket && `${ticket.trainNo} ${ticket.boardingStation} to ${ticket.destinationStation}, ${fmtDateTime(ticket.scheduledDeparture)}, ${rupees(ticket.fare)}`}
        >
          {extraction && (
            <ConfirmStep
              extraction={extraction}
              onConfirm={(t) => {
                setTicket(t);
                setStage("delay");
              }}
            />
          )}
        </Step>

        <Step
          n={3}
          title="What's happening to the train?"
          state={state("delay")}
          onEdit={() => setStage("delay")}
          summary={c && situationSummary(c.situation, c.verdict.delayMinutes)}
        >
          {ticket && <DelayStep ticket={ticket} busy={busy} onSubmit={check} />}
        </Step>

        <Step n={4} title="Your refund" state={state("verdict")}>
          {c && <VerdictView c={c} onUpdate={setCase} />}
        </Step>
      </div>
    </>
  );

  return (
    <>
      <div aria-hidden className={`fog ${stage === "verdict" && !isReplay ? "thin" : ""}`} />
      <div className="relative z-10 mx-auto max-w-xl px-5 pt-8 pb-20 sm:pt-14">
        <header className="mb-10">
          <Signboard hindi="फ़ॉग्ड" english="FOGGED" size="sm" />
          <h1 className="condensed mt-8 text-[2.75rem] leading-[0.95] font-extrabold sm:text-6xl">Stuck in the fog for more than 3 hours?</h1>
          <p className="mt-4 max-w-[34ch] text-xl leading-snug text-ink-soft">
            If you don't travel, IRCTC owes you the full fare. But you have to claim it before the train actually leaves.
          </p>
          <a href={isReplay ? "/" : "/?replay"} className="mt-4 inline-block font-semibold underline underline-offset-4">
            {isReplay ? "Check your own ticket" : "See how the deadline moved on a fog night"}
          </a>
        </header>

        {isReplay ? <Replay /> : flow}
      </div>
    </>
  );
}
