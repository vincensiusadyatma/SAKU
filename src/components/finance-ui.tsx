import Link from "next/link";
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
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M19 12H5M11 6l-6 6 6 6",
  repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
  alert: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  bulb: "M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2Z",
  download: "M12 3v12M7 10l5 5 5-5M5 21h14",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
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
  income: { label: "Pemasukan", icon: "income", pill: "bg-brand-soft", text: "text-accent", bubble: "bg-brand-soft text-accent" },
  expense: { label: "Pengeluaran", icon: "expense", pill: "bg-negative-soft", text: "text-negative", bubble: "bg-negative-soft text-negative" },
  transfer: { label: "Transfer", icon: "transfer", pill: "bg-subtle-strong", text: "text-ink-soft", bubble: "bg-subtle-strong text-ink-soft" },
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
    <span className={`flex ${size} shrink-0 items-center justify-center rounded-xl ${s.bubble}`}>
      <Glyph name={s.icon} className="size-5" />
    </span>
  );
}

/** Horizontal share bar. Value and max use the same unit. Labelled for screen readers. */
export function Meter({
  value,
  max,
  label,
  tone = "bg-brand",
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
      className="h-2 w-full overflow-hidden rounded-full bg-subtle-strong"
    >
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Meter color by how much of a budget is used: green, amber from 80%, red past 100%. */
export const usageTone = (used: number, limit: number) =>
  used > limit ? "bg-negative" : used >= limit * 0.8 ? "bg-warning" : "bg-brand";

/** Page title row: optional back link on the left, actions on the right. */
export function PageHeader({
  title,
  subtitle,
  back,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        {back && (
          <Link
            href={back.href}
            aria-label={back.label}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink transition-colors hover:bg-subtle-strong focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Glyph name="back" className="size-5" />
          </Link>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold tracking-tight sm:text-[1.7rem]">{title}</h1>
          {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** Small number tile: label, value, optional hint below. */
export function Stat({
  label,
  value,
  hint,
  icon,
  valueClass = "",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="card flex flex-col gap-3 p-5">
      <div className="flex items-center gap-3">
        {icon}
        <p className="text-sm text-muted">{label}</p>
      </div>
      <p className={`text-2xl font-semibold tracking-tight tabular-nums ${valueClass}`}>{value}</p>
      {hint && <p className="-mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Card title row with an optional link or note on the right. */
export function CardHeader({ id, title, subtitle, action }: { id?: string; title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
      <div className="min-w-0">
        <h2 id={id} className="font-semibold tracking-tight">
          {title}
        </h2>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** Small "see all" style link for card headers. */
export function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-accent transition-colors hover:bg-brand-soft"
    >
      {children}
      <Glyph name="arrow" className="size-3.5" />
    </Link>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-subtle-strong text-muted">
        <Glyph name="empty" className="size-6" />
      </span>
      <p className="font-medium text-ink-soft">{title}</p>
      {children && <div className="text-sm text-muted">{children}</div>}
    </div>
  );
}

export const signed = (kind: Kind, amount: number) =>
  kind === "transfer" ? rupiah(amount) : `${kind === "income" ? "+" : "−"}${rupiah(amount)}`;
