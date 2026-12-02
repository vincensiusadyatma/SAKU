import Link from "next/link";

/** Previous and next links. Renders nothing when there is only one page. */
export function Pagination({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;

  return (
    <nav aria-label="Halaman" className="flex items-center justify-between gap-3 border-t border-slate-200 px-5 py-3 text-sm">
      {page > 1 ? (
        <Link href={href(page - 1)} className="rounded-lg px-3 py-3 font-medium text-[#007a5c] hover:bg-[#e6f4ef] sm:py-2">
          ← Sebelumnya
        </Link>
      ) : (
        <span className="px-3 py-2 text-slate-400">← Sebelumnya</span>
      )}
      <span className="text-slate-500">
        Halaman {page} dari {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="rounded-lg px-3 py-3 font-medium text-[#007a5c] hover:bg-[#e6f4ef] sm:py-2">
          Berikutnya →
        </Link>
      ) : (
        <span className="px-3 py-2 text-slate-400">Berikutnya →</span>
      )}
    </nav>
  );
}
