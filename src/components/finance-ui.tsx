import type { ReactNode } from "react";
import { rupiah } from "@/lib/format";

// Stroke icons. Each path draws on a 24x24 grid.
const PATHS = {
  income: "M17 7 7 17M7 7v10h10",
  expense: "M7 17 17 7M9 7h8v8",
  transfer: "M7 7h13l-3-3M17 17H4l3 3",
  wallet: "M3 7h15a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 0V6a2 2 0 0 1 2-2h11M16 14h.01",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
  plus: "M12 5v14M5 12h14",
  pencil: "M4 20h4L19 9l-4-4L4 16v4ZM14 6l4 4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  scale: "M12 4v16M5 8h14M7 8l-3 6h6l-3-6Zm10 0-3 6h6l-3-6ZM8 20h8",
  empty: "M4 6h16v12H4zM8 10h8M8 14h5",
} as const;

export type IconName = keyof typeof PATHS;

export function Glyph({ name, className = "size-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export type Kind = "income" | "expense" | "transfer";

const KIND_STYLE: Record<Kind, { label: string; icon: IconName; pill: string; text: string; bubble: string }> = {
  income: { label: "Pemasukan", icon: "income", pill: "bg-[#e6f4ef]", text: "text-[#007a5c]", bubble: "bg-[#e6f4ef] text-[#007a5c]" },
  expense: { label: "Pengeluaran", icon: "expense", pill: "bg-[#fff1f0]", text: "text-red-700", bubble: "bg-[#fff1f0] text-red-700" },
  transfer: { label: "Transfer", icon: "transfer", pill: "bg-slate-100", text: "text-slate-700", bubble: "bg-slate-100 text-slate-700" },
};

/** Kind pill: icon + label, so the meaning never relies on color alone. */
export function KindBadge({ kind }: { kind: Kind }) {
  const s = KIND_STYLE[kind];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${s.pill} ${s.text}`}>
      <Glyph name={s.icon} className="size-3.5" />
      {s.label}
    </span>
  );
}

/** Round icon badge used beside titles and stat tiles. */
export function IconBubble({ kind, size = "size-10" }: { kind: Kind; size?: string }) {
  const s = KIND_STYLE[kind];
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-full ${s.bubble}`}>
      <Glyph name={s.icon} className="size-5" />
    </span>
  );
}

/** Horizontal share bar. Value and max use the same unit. Labelled for screen readers. */
export function Meter({
  value,
  max,
  label,
  tone = "bg-[#007a5c]",
}: {
  value: number;
  max: number;
  label: string;
  tone?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-valuetext={`${Math.round(pct)}%`}
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
    >
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <Glyph name="empty" className="size-6" />
      </span>
      <p className="font-medium text-slate-700">{title}</p>
      {children && <div className="text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export const signed = (kind: Kind, amount: number) =>
  kind === "transfer" ? rupiah(amount) : `${kind === "income" ? "+" : "−"}${rupiah(amount)}`;
