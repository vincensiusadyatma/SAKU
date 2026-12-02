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
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-[#f6f9f7] p-6 text-center font-sans text-[#10261f]">
      <PocketArt className="h-16 w-auto" />
      <p className="text-sm font-semibold tracking-wide text-[#007a5c]">{code}</p>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="max-w-sm text-sm text-slate-500">{message}</p>
      {digest && <p className="text-xs text-slate-400">Kode galat: {digest}</p>}
      <div className="flex flex-col gap-3 sm:flex-row">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="h-11 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#007a5c]"
          >
            Coba lagi
          </button>
        )}
        <Link
          href="/"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-[#007a5c] px-5 text-sm font-semibold text-white shadow-lg shadow-[#007a5c]/20 transition-colors hover:bg-[#00634a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007a5c]"
        >
          Kembali ke dashboard
        </Link>
      </div>
    </main>
  );
}
