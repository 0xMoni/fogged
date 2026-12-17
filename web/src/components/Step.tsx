import { useEffect, useRef, type ReactNode } from "react";

interface Props {
  n: number;
  title: string;
  state: "todo" | "active" | "done";
  summary?: ReactNode;
  onEdit?: () => void;
  children?: ReactNode;
}

export function Step({ n, title, state, summary, onEdit, children }: Props) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (state !== "active" || n === 1) return;
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }, [state, n]);

  return (
    <section ref={ref} aria-current={state === "active" ? "step" : undefined} className="relative scroll-mt-6 pl-12">
      <span
        aria-hidden
        className={`absolute top-0 left-0 grid size-8 place-items-center rounded-full text-sm font-bold ${
          state === "active" ? "bg-ink text-sign" : state === "done" ? "bg-ink-soft text-mist" : "border-2 border-ink-soft/40 text-ink-soft/60"
        }`}
      >
        {n}
      </span>
      <div className="flex min-h-8 items-baseline justify-between gap-3">
        <h2 className={`text-xl font-bold ${state === "todo" ? "text-ink-soft/60" : ""}`}>{title}</h2>
        {state === "done" && onEdit && (
          <button onClick={onEdit} className="text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-ink">
            Change
          </button>
        )}
      </div>
      {state === "done" && summary && <div className="mt-1 text-ink-soft">{summary}</div>}
      {state === "active" && <div className="mt-4">{children}</div>}
    </section>
  );
}
