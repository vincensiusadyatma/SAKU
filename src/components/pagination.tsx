import Link from "next/link";
import { LinkLabel } from "@/components/link-label";

/** Previous and next links. Renders nothing when there is only one page. */
export function Pagination({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;

  return (
    <nav aria-label="Halaman" className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm">
      {page > 1 ? (
        <Link href={href(page - 1)} className="rounded-lg px-3 py-3 font-medium text-accent hover:bg-brand-soft sm:py-2">
          <LinkLabel>← Sebelumnya</LinkLabel>
        </Link>
      ) : (
        <span className="px-3 py-2 text-faint">← Sebelumnya</span>
      )}
      <span className="text-muted">
        Halaman {page} dari {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="rounded-lg px-3 py-3 font-medium text-accent hover:bg-brand-soft sm:py-2">
          <LinkLabel>Berikutnya →</LinkLabel>
        </Link>
      ) : (
        <span className="px-3 py-2 text-faint">Berikutnya →</span>
      )}
    </nav>
  );
}
