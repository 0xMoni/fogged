import { useState } from "react";
import { Button, inputClass } from "../components/Field";
import { api, sampleSms, type Extraction } from "../lib";

export function PasteStep({ onRead }: { onRead: (e: Extraction) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function read() {
    setBusy(true);
    setError("");
    try {
      onRead(await api.extract(text));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-ink-soft">Paste the booking SMS from IRCTC. It starts with your PNR.</p>
      <textarea
        aria-label="Booking SMS"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        placeholder="PNR:24…,TRN:12004,DOJ:29-12-25,SL,NDLS-CNB,DP:22:35…"
        className={`${inputClass} resize-y font-normal`}
      />
      {error && <p className="font-semibold text-stop">{error}</p>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button onClick={read} disabled={busy || text.trim().length < 10}>
          {busy ? "Reading…" : "Read my ticket"}
        </Button>
        <Button variant="quiet" onClick={() => setText(sampleSms())}>
          Use a sample ticket
        </Button>
      </div>
    </div>
  );
}
