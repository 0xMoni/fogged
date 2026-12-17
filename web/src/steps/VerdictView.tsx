import { useState } from "react";
import { Board } from "../components/Board";
import { Button, inputClass } from "../components/Field";
import { Signboard } from "../components/Signboard";
import { api, rupees, type Case } from "../lib";

const BOT = import.meta.env.VITE_TELEGRAM_BOT as string | undefined;
const RULES_PDF = "https://contents.irctc.co.in/en/REFUND%20RULES%20wef%2012-Nov-15.pdf";

const HEADLINE: Record<Case["verdict"]["outcome"], { hindi: string; english: string } | null> = {
  FULL_REFUND: { hindi: "पूरा किराया वापस", english: "Full refund" },
  AUTO_REFUND: { hindi: "स्वतः वापसी", english: "Automatic refund" },
  REFUND_CLAIMABLE: { hindi: "वापसी संभव", english: "Refund possible" },
  TOO_LATE: null,
  NO_SPECIAL_REFUND: null,
  UNSURE: null,
};

const PLAIN: Record<Case["verdict"]["outcome"], string> = {
  FULL_REFUND: "Don't board, and claim the whole fare back before the train leaves.",
  AUTO_REFUND: "You don't need to do anything. The money comes back to the account you paid from.",
  REFUND_CLAIMABLE: "You can claim a refund if you file in time. The railway decides the amount.",
  TOO_LATE: "The train has left your station, so this refund can't be claimed any more.",
  NO_SPECIAL_REFUND: "The train isn't late enough yet for a full refund.",
  UNSURE: "IRCTC's rules don't clearly cover this case, so we won't guess.",
};

export function VerdictView({ c, onUpdate }: { c: Case; onUpdate: (c: Case) => void }) {
  const v = c.verdict;
  const head = HEADLINE[v.outcome];
  const [tdr, setTdr] = useState(c.tdrRef ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function saveTdr() {
    setSaving(true);
    setError("");
    try {
      onUpdate(await api.updateCase(c.id, { tdrRef: tdr.trim() }));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      {v.deadline && <Board ticket={c.ticket} verdict={v} expected={c.situation.kind === "LATE" ? c.situation.expectedDeparture : undefined} />}

      <div className="space-y-3">
        {head ? (
          <div className="flex flex-wrap items-end gap-4">
            <Signboard hindi={head.hindi} english={head.english} size="md" />
            {v.amount != null && v.amount > 0 && <p className="condensed text-6xl leading-none font-extrabold">{rupees(v.amount)}</p>}
          </div>
        ) : (
          <p className={`text-3xl font-extrabold ${v.outcome === "TOO_LATE" ? "text-stop" : ""}`}>{PLAIN[v.outcome]}</p>
        )}
        {head && <p className="text-xl font-semibold">{PLAIN[v.outcome]}</p>}
        {v.amountNote && <p className="text-ink-soft">{v.amountNote}</p>}
      </div>

      {v.warnings.length > 0 && (
        <ul className="space-y-2">
          {v.warnings.map((w) => (
            <li key={w} className="flex gap-3">
              <span aria-hidden className="mt-2 size-2.5 shrink-0 rounded-full bg-stop" />
              <span>{w}</span>
            </li>
          ))}
        </ul>
      )}

      {v.steps.length > 0 && (
        <div>
          <h3 className="mb-3 text-lg font-bold">{v.action === "FILE_TDR" ? "How to file the TDR" : "What to do"}</h3>
          <ol className="space-y-3">
            {v.steps.map((s, i) => (
              <li key={s} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-ink text-sm font-bold">{i + 1}</span>
                <span className="pt-0.5">{s}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {v.action === "FILE_TDR" && c.status === "OPEN" && BOT && (
        <a
          href={`https://t.me/${BOT}?start=${c.id}`}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between gap-4 rounded-lg border-2 border-ink px-4 py-3 font-bold hover:bg-mist"
        >
          <span>
            Get deadline alerts on Telegram
            <span className="block text-sm font-normal text-ink-soft">We'll ping you 90 and 30 minutes before the train is expected to leave.</span>
          </span>
          <span aria-hidden className="text-2xl">✈︎</span>
        </a>
      )}

      {v.action === "FILE_TDR" && (
        <div className="space-y-2 rounded-lg bg-mist p-4">
          {c.status === "FILED" ? (
            <p className="text-lg">
              <strong>TDR {c.tdrRef} saved.</strong> Keep this page's link to check on your refund later.
            </p>
          ) : (
            <>
              <label htmlFor="tdr" className="block font-bold">
                Filed it? Save your TDR number here.
              </label>
              <div className="flex gap-2">
                <input id="tdr" className={inputClass} value={tdr} onChange={(e) => setTdr(e.target.value)} placeholder="TDR number" />
                <Button onClick={saveTdr} disabled={saving || tdr.trim().length < 3} className="shrink-0">
                  Save
                </Button>
              </div>
              {error && <p className="font-semibold text-stop">{error}</p>}
            </>
          )}
        </div>
      )}

      <div>
        <h3 className="mb-3 text-lg font-bold">Why we say this</h3>
        <div className="space-y-4">
          {v.clauses.map((cl) => (
            <blockquote key={cl.id} className="stub rounded-r-lg py-3 pr-4 pl-5">
              <p className="font-bold">
                Clause {cl.id}: {cl.title}
              </p>
              <p className="mt-1 text-ink-soft">“{cl.quote}”</p>
            </blockquote>
          ))}
        </div>
        <p className="mt-3 text-sm text-ink-soft">
          Quoted from IRCTC's{" "}
          <a href={RULES_PDF} target="_blank" rel="noreferrer" className="font-semibold text-ink underline underline-offset-4">
            Refund Rules and TDR Filing
          </a>
          . Fogged isn't affiliated with IRCTC or Indian Railways.
        </p>
      </div>
    </div>
  );
}
