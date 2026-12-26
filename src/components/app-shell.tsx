"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import { logout } from "@/app/actions/auth";
import { PocketArt } from "@/components/pocket-art";

const SETTINGS = "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6";
const REPORT = "M3 3v18h18M7 15l4-4 3 3 5-6";

// d: SVG path for the nav icon. mobile: shown in the phone bottom bar; the others sit as icons in the phone header.
const navItems = [
  { label: "Dashboard", short: "Beranda", href: "/", mobile: true, d: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" },
  { label: "Transaksi", short: "Transaksi", href: "/transaksi", mobile: true, d: "M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" },
  { label: "Tagihan", short: "Tagihan", href: "/tagihan", mobile: true, d: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { label: "Budget", short: "Budget", href: "/budget", mobile: true, d: "M3 6h18v14H3zM3 10h18M16 15h2" },
  { label: "Laporan", short: "Laporan", href: "/laporan", mobile: false, d: REPORT },
  { label: "Pengaturan", short: "Pengaturan", href: "/pengaturan", mobile: false, d: SETTINGS },
];

const CHEVRON_LEFT = "M15 18l-6-6 6-6";
const CHEVRON_RIGHT = "M9 18l6-6-6-6";
const LOGOUT = "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9";
const PLUS = "M12 5v14M5 12h14";

function Icon({ d, className = "size-6" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={d} />
    </svg>
  );
}

// Every page renders its own AppShell, so the collapsed state lives in localStorage to survive page changes.
const STORAGE_KEY = "saku-sidebar-collapsed";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function setCollapsed(value: boolean) {
  localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  listeners.forEach((listener) => listener());
}

function useSidebarCollapsed() {
  // First server render and hydration use the expanded sidebar; later renders read the saved value.
  return useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(STORAGE_KEY) === "1",
    () => false,
  );
}

const iconButton =
  "flex size-10 shrink-0 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-subtle-strong focus-visible:outline-2 focus-visible:outline-brand";

/** username is missing while the page is still loading (see PageLoading). */
export function AppShell({ username, active, children }: { username?: string; active: string; children: ReactNode }) {
  const collapsed = useSidebarCollapsed();
  const toggleLabel = collapsed ? "Perbesar menu" : "Kecilkan menu";
  const mobileItems = navItems.filter((i) => i.mobile);
  const headerItems = navItems.filter((i) => !i.mobile);

  return (
    <div className="flex min-h-dvh bg-canvas font-sans text-ink">
      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 flex-col justify-between border-r border-line bg-surface transition-[width] duration-200 lg:flex ${
          collapsed ? "w-20 px-3 py-5" : "w-64 p-5"
        }`}
      >
        <div className="flex flex-col">
          {/* Expanded: logo left, toggle right. Collapsed: logo above toggle, both centered. */}
          <div className={`flex items-center ${collapsed ? "flex-col gap-4" : "justify-between gap-2 px-2"}`}>
            <div className="flex min-w-0 items-center gap-3">
              <PocketArt className="h-8 w-auto shrink-0" />
              {!collapsed && <span className="truncate text-lg font-semibold tracking-tight text-accent">Saku</span>}
            </div>
            <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={toggleLabel} aria-expanded={!collapsed} title={toggleLabel} className="flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-subtle-strong focus-visible:outline-2 focus-visible:outline-brand">
              <Icon d={collapsed ? CHEVRON_RIGHT : CHEVRON_LEFT} className="size-5" />
            </button>
          </div>

          <Link
            href="/transaksi/baru"
            title={collapsed ? "Tambah transaksi" : undefined}
            aria-label={collapsed ? "Tambah transaksi" : undefined}
            className={`mt-8 flex h-11 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white shadow-lg shadow-brand/25 transition-colors hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
              collapsed ? "w-11 self-center" : "px-4"
            }`}
          >
            <Icon d={PLUS} className="size-5" />
            {!collapsed && "Tambah transaksi"}
          </Link>

          <nav aria-label="Menu utama" className="mt-6 flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = item.label === active;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  title={collapsed ? item.label : undefined}
                  className={`relative flex h-11 items-center gap-3 rounded-xl text-sm transition-colors ${collapsed ? "justify-center" : "px-3"} ${
                    isActive ? "bg-brand-soft font-semibold text-accent" : "text-ink-soft hover:bg-subtle hover:text-ink"
                  }`}
                >
                  {isActive && <span aria-hidden="true" className="absolute inset-y-2.5 left-0 w-1 rounded-full bg-brand" />}
                  <Icon d={item.d} className="size-5 shrink-0" />
                  <span className={collapsed ? "sr-only" : "truncate"}>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className={`flex items-center gap-3 rounded-2xl ${collapsed ? "flex-col" : "bg-subtle p-2 pl-3"}`}>
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft-strong text-sm font-semibold uppercase text-accent"
          >
            {username?.slice(0, 1)}
          </span>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{username ?? "\u00a0"}</p>
              <p className="text-xs text-muted">Masuk</p>
            </div>
          )}
          <form action={logout}>
            <button type="submit" title="Keluar" aria-label="Keluar" className={iconButton}>
              <Icon d={LOGOUT} className="size-5" />
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-line bg-surface/85 px-4 py-2.5 backdrop-blur-lg lg:hidden">
          <Link href="/" className="flex items-center gap-2.5">
            <PocketArt className="h-7 w-auto" />
            <span className="font-semibold tracking-tight text-accent">Saku</span>
          </Link>
          <div className="flex items-center gap-1">
            {headerItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                aria-label={item.label}
                aria-current={active === item.label ? "page" : undefined}
                className={`${iconButton} ${active === item.label ? "bg-brand-soft text-accent" : ""}`}
              >
                <Icon d={item.d} className="size-5" />
              </Link>
            ))}
            <form action={logout}>
              <button type="submit" aria-label="Keluar" className={iconButton}>
                <Icon d={LOGOUT} className="size-5" />
              </button>
            </form>
          </div>
        </header>

        <div className={`flex flex-1 flex-col ${username ? "animate-rise" : ""}`}>{children}</div>
        <div aria-hidden="true" className="h-24 lg:hidden" />
      </div>

      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 items-end border-t border-line bg-surface/90 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-lg lg:hidden"
      >
        {mobileItems.slice(0, 2).map((item) => (
          <MobileLink key={item.label} item={item} active={active} />
        ))}
        <div className="flex justify-center">
          <Link
            href="/transaksi/baru"
            aria-label="Tambah transaksi"
            className="-mt-6 flex size-14 items-center justify-center rounded-2xl bg-brand text-white shadow-xl shadow-brand/35 ring-4 ring-canvas transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Icon d={PLUS} className="size-7" />
          </Link>
        </div>
        {mobileItems.slice(2).map((item) => (
          <MobileLink key={item.label} item={item} active={active} />
        ))}
      </nav>
    </div>
  );
}

function MobileLink({ item, active }: { item: (typeof navItems)[number]; active: string }) {
  const isActive = item.label === active;
  return (
    <Link
      href={item.href}
      aria-current={isActive ? "page" : undefined}
      className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
        isActive ? "text-accent" : "text-muted hover:text-ink"
      }`}
    >
      <span className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${isActive ? "bg-brand-soft" : ""}`}>
        <Icon d={item.d} className="size-5" />
      </span>
      <span className="max-w-full truncate">{item.short}</span>
    </Link>
  );
}
