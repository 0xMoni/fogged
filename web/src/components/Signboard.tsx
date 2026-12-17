export function Signboard({ hindi, english, size = "md" }: { hindi: string; english: string; size?: "sm" | "md" | "lg" }) {
  const scale = {
    sm: "px-3 py-1.5 [&_.hi]:text-sm [&_.en]:text-lg",
    md: "px-4 py-2.5 [&_.hi]:text-lg [&_.en]:text-2xl",
    lg: "px-5 py-4 [&_.hi]:text-2xl [&_.en]:text-5xl",
  }[size];
  return (
    <div className={`signboard inline-flex flex-col items-center leading-none ${scale}`}>
      <span className="hi font-hindi font-semibold">{hindi}</span>
      <span className="en condensed mt-1 font-extrabold tracking-wide">{english}</span>
    </div>
  );
}
