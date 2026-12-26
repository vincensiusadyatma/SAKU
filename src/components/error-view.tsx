import Link from "next/link";
import { PocketArt } from "@/components/pocket-art";

/** Shared layout for the 404 and error pages. Renders inside the root layout, so the global styles apply. */
export function ErrorView({
  code,
  title,
  message,
  digest,
  onRetry,
}: {
  code: string;
  title: string;
  message: string;
  digest?: string;
  onRetry?: () => void;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-canvas p-6 text-center font-sans text-ink">
      <PocketArt className="h-16 w-auto" />
      <p className="text-sm font-semibold tracking-wide text-accent">{code}</p>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="max-w-sm text-sm text-muted">{message}</p>
      {digest && <p className="text-xs text-faint">Kode galat: {digest}</p>}
      <div className="flex flex-col gap-3 sm:flex-row">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="h-11 rounded-xl border border-line bg-surface px-5 text-sm font-semibold transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-brand"
          >
            Coba lagi
          </button>
        )}
        <Link
          href="/"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white shadow-lg shadow-brand/20 transition-colors hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Kembali ke dashboard
        </Link>
      </div>
    </main>
  );
}
