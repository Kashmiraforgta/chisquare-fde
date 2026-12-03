import type { LeadStatus } from "@/lib/types";
import clsx from "clsx";

const config: Record<LeadStatus, { label: string; classes: string }> = {
  AUTO_QUALIFIED: {
    label: "Auto-qualified",
    classes: "bg-emerald-muted text-emerald border-emerald/30",
  },
  NEEDS_REVIEW: {
    label: "Needs review",
    classes: "bg-amber-muted text-amber border-amber/30",
  },
  REJECTED: {
    label: "Rejected",
    classes: "bg-rose-muted text-rose border-rose/30",
  },
  APPROVED: {
    label: "Approved",
    classes: "bg-indigo-muted text-indigo border-indigo/30",
  },
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  const c = config[status];
  return (
    <span
      className={clsx(
        "inline-flex items-center font-mono text-2xs font-medium px-2 py-0.5 rounded border tracking-wide uppercase",
        c.classes
      )}
    >
      {c.label}
    </span>
  );
}
