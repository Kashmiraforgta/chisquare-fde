import type { IntentType } from "@/lib/types";
import clsx from "clsx";

const colors: Record<IntentType, string> = {
  SALES: "text-emerald",
  PARTNERSHIP: "text-indigo",
  SUPPORT: "text-slate-400",
  SPAM: "text-rose",
  UNKNOWN: "text-slate-500",
};

export function IntentBadge({ intent }: { intent: IntentType }) {
  return (
    <span className={clsx("font-mono text-2xs font-medium", colors[intent])}>
      {intent}
    </span>
  );
}
