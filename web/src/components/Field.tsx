import type { ButtonHTMLAttributes, ReactNode } from "react";

export const inputClass =
  "w-full rounded-md border-2 border-ink/25 bg-mist px-3 py-2.5 text-lg font-medium text-ink placeholder:text-ink-soft/50 focus:border-ink focus:outline-none";

export function Field({ label, hint, missing, children }: { label: string; hint?: string; missing?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-ink-soft">{label}</span>
      {children}
      {missing ? (
        <span className="mt-1 block text-sm font-semibold text-stop">Not in your SMS. Please fill this in.</span>
      ) : hint ? (
        <span className="mt-1 block truncate text-sm text-ink-soft/80">From your SMS: {hint}</span>
      ) : null}
    </label>
  );
}

export function Button({ children, variant = "primary", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "quiet" }) {
  const look =
    variant === "primary"
      ? "bg-ink text-mist hover:bg-ink/90 disabled:bg-ink-soft/50 px-6 py-3 text-lg"
      : "text-ink underline underline-offset-4 hover:text-ink-soft px-1 py-2";
  return (
    <button {...rest} className={`rounded-md font-bold transition-colors disabled:cursor-not-allowed ${look} ${rest.className ?? ""}`}>
      {children}
    </button>
  );
}
