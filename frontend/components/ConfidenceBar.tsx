import clsx from "clsx";

export function ConfidenceBar({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color =
    pct >= 75
      ? "bg-emerald"
      : pct >= 50
      ? "bg-amber"
      : "bg-rose";

  return (
    <div className="flex items-center gap-2">
      <div className="w-16 h-1 bg-base-600 rounded-full overflow-hidden">
        <div
          className={clsx("h-full rounded-full transition-all", color)}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="font-mono text-2xs text-slate-400">{pct}%</span>
    </div>
  );
}
