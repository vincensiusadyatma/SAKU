import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "@/app/actions/auth";
import { PocketArt } from "@/components/pocket-art";

// d: SVG path for the icon shown in the mobile bottom bar. Items without href are placeholders.
const navItems = [
  { label: "Dashboard", href: "/", d: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" },
  { label: "Transaksi", href: "/transaksi", d: "M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" },
  { label: "Tagihan", href: "/tagihan", d: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { label: "Kategori", href: "/kategori", d: "M21 12A9 9 0 1 1 12 3v9z" },
  { label: "Budget", d: "M3 6h18v14H3zM3 10h18M16 15h2" },
  { label: "Laporan", href: "/laporan", d: "M3 3v18h18M7 15l4-4 3 3 5-6" },
  { label: "Pengaturan", href: "/pengaturan", d: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" },
];

function NavIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-8">
      <path d={d} />
    </svg>
  );
}

export function AppShell({ username, active, children }: { username: string; active: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-[#f6f9f7] font-sans text-[#10261f] scheme-light">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col justify-between border-r border-[#dfe9e4] bg-white p-5 lg:flex">
        <div>
          <div className="flex items-center gap-3 px-2">
            <PocketArt className="h-8 w-auto" />
            <span className="text-lg font-semibold tracking-tight text-[#007a5c]">Saku</span>
          </div>
          <nav aria-label="Menu utama" className="mt-8 flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = item.label === active;
              const className = `rounded-lg px-3 py-2 text-sm ${
                isActive ? "bg-[#e6f4ef] font-medium text-[#007a5c]" : item.href ? "text-slate-700 hover:bg-slate-50" : "cursor-default text-slate-400"
              }`;
              return item.href ? (
                <Link key={item.label} href={item.href} aria-current={isActive ? "page" : undefined} className={className}>
                  {item.label}
                </Link>
              ) : (
                <span key={item.label} aria-disabled="true" className={className}>
                  {item.label}
                </span>
              );
            })}
          </nav>
        </div>
        <div className="flex flex-col gap-3">
          <p className="px-2 text-sm text-slate-600">Masuk sebagai {username}</p>
          <form action={logout}>
            <button
              type="submit"
              className="h-10 w-full rounded-lg border border-slate-200 text-sm font-medium transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#007a5c]"
            >
              Keluar
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-[#dfe9e4] bg-white px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2.5">
            <PocketArt className="h-7 w-auto" />
            <span className="font-semibold tracking-tight text-[#007a5c]">Saku</span>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="h-9 rounded-lg border border-slate-200 px-3 text-sm font-medium transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#007a5c]"
            >
              Keluar
            </button>
          </form>
        </header>

        {children}
        <div aria-hidden="true" className="h-20 lg:hidden" />
      </div>

      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-10 flex justify-center gap-1 border-t border-[#dfe9e4] bg-white px-2 py-2 lg:hidden"
      >
        {navItems.map((item) => {
          const isActive = item.label === active;
          const className = `flex min-w-0 max-w-14 flex-1 items-center justify-center rounded-xl py-3 ${
            isActive ? "bg-[#e6f4ef] text-[#007a5c]" : "text-slate-400"
          }`;
          const content = (
            <>
              <NavIcon d={item.d} />
              <span className="sr-only">{item.label}</span>
            </>
          );
          return item.href ? (
            <Link key={item.label} href={item.href} aria-current={isActive ? "page" : undefined} className={className}>
              {content}
            </Link>
          ) : (
            <span key={item.label} aria-disabled="true" className={className}>
              {content}
            </span>
          );
        })}
      </nav>
    </div>
  );
}
