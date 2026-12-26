"use client";

import { usePathname } from "next/navigation";
import { AppShell } from "@/components/app-shell";

// Menu item by the first part of the URL. The rest (rekening, kategori, pengaturan) belongs to Pengaturan.
const MENU: Record<string, string> = { "": "Dashboard", transaksi: "Transaksi", tagihan: "Tagihan", budget: "Budget", laporan: "Laporan" };
// These pages are wider than the others.
const WIDE = ["/", "/transaksi", "/laporan"];

/**
 * Shown right after a click, while the new page waits for the database. The menu stays usable.
 * Each folder with subpages needs its own loading.tsx: the one above it does not show again for a move inside the folder.
 */
export function PageLoading() {
  const pathname = usePathname();
  const section = pathname.split("/")[1];
  if (section === "login") return null; // The login page has no menu.

  return (
    <AppShell active={MENU[section] ?? "Pengaturan"}>
      <main className={`mx-auto flex w-full flex-col gap-6 p-4 motion-safe:animate-pulse sm:p-6 lg:p-8 ${WIDE.includes(pathname) ? "max-w-7xl" : "max-w-3xl"}`}>
        <p role="status" className="sr-only">
          Memuat…
        </p>
        <div className="h-9 w-48 rounded-xl bg-subtle-strong" />
        <div className="card h-32" />
        <div className="card h-80" />
      </main>
    </AppShell>
  );
}
