import { logout } from "@/app/actions/auth";
import { CashflowChart, CategoryDonut } from "@/components/dashboard/charts";
import { PocketArt } from "@/components/pocket-art";
import { rupiah } from "@/lib/format";
import { requireUser } from "@/lib/session";

// Static sample data for now. Replace with database queries later.
const summary = { balance: 4_250_000, income: 6_000_000, expense: 1_750_000 };

const cashflow = [
  { month: "Jul", income: 5_200_000, expense: 1_900_000 },
  { month: "Agu", income: 5_400_000, expense: 2_350_000 },
  { month: "Sep", income: 5_600_000, expense: 1_400_000 },
  { month: "Okt", income: 5_800_000, expense: 2_050_000 },
  { month: "Nov", income: 6_000_000, expense: 1_650_000 },
  { month: "Des", income: 6_000_000, expense: 1_750_000 },
];

const categories = [
  { name: "Makanan", value: 888_000, color: "#007a5c" },
  { name: "Tagihan", value: 420_000, color: "#00a57a" },
  { name: "Transportasi", value: 180_000, color: "#f4c453" },
  { name: "Hiburan", value: 162_000, color: "#86d4b5" },
  { name: "Lainnya", value: 100_000, color: "#94a3b8" },
];

const accounts = [
  { id: 1, name: "BCA", type: "Rekening bank", balance: 2_900_000 },
  { id: 2, name: "Tabungan", type: "Tabungan", balance: 1_000_000 },
  { id: 3, name: "Dompet", type: "Tunai", balance: 350_000 },
];

const insights = [
  "Pengeluaran Desember naik 6% dibanding November.",
  "Makanan jadi kategori terbesar, sekitar 51% dari pengeluaran bulan ini.",
  "Cicilan motor jatuh tempo 12 Des. Saldo BCA cukup untuk membayarnya.",
];

const bills = [
  { id: 1, title: "Internet", amount: 350_000, due: "5 Des", daysLeft: 4 },
  { id: 2, title: "Cicilan motor", amount: 800_000, due: "12 Des", daysLeft: 11 },
  { id: 3, title: "Asuransi", amount: 250_000, due: "20 Des", daysLeft: 19 },
];

const transactions = [
  { id: 1, title: "Gaji bulanan", category: "Pemasukan", date: "28 Nov", amount: 6_000_000 },
  { id: 2, title: "Belanja bulanan", category: "Makanan", date: "30 Nov", amount: -850_000 },
  { id: 3, title: "Listrik", category: "Tagihan", date: "1 Des", amount: -420_000 },
  { id: 4, title: "Kopi", category: "Makanan", date: "1 Des", amount: -38_000 },
  { id: 5, title: "Bensin", category: "Transportasi", date: "2 Des", amount: -180_000 },
];

// Only the first item is a real page. The others are placeholders for later features.
// d: SVG path for the icon shown in the mobile bottom bar.
const navItems = [
  { label: "Dashboard", d: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" },
  { label: "Transaksi", d: "M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" },
  { label: "Kategori", d: "M21 12A9 9 0 1 1 12 3v9z" },
  { label: "Budget", d: "M3 6h18v14H3zM3 10h18M16 15h2" },
  { label: "Laporan", d: "M3 3v18h18M7 15l4-4 3 3 5-6" },
  { label: "Pengaturan", d: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" },
];

function NavIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-8">
      <path d={d} />
    </svg>
  );
}

export default async function Home() {
  const user = await requireUser();

  return (
    <div className="flex min-h-dvh bg-[#f6f9f7] font-sans text-[#10261f] scheme-light">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col justify-between border-r border-[#dfe9e4] bg-white p-5 lg:flex">
        <div>
          <div className="flex items-center gap-3 px-2">
            <PocketArt className="h-8 w-auto" />
            <span className="text-lg font-semibold tracking-tight text-[#007a5c]">Saku</span>
          </div>
          <nav aria-label="Menu utama" className="mt-8 flex flex-col gap-1">
            {navItems.map((item, i) => (
              <span
                key={item.label}
                aria-current={i === 0 ? "page" : undefined}
                aria-disabled={i !== 0}
                className={`rounded-lg px-3 py-2 text-sm ${
                  i === 0 ? "bg-[#e6f4ef] font-medium text-[#007a5c]" : "cursor-default text-slate-400"
                }`}
              >
                {item.label}
              </span>
            ))}
          </nav>
        </div>
        <div className="flex flex-col gap-3">
          <p className="px-2 text-sm text-slate-600">Masuk sebagai {user.username}</p>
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

        <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Halo, {user.username}</h1>
            <p className="text-sm text-slate-500">Ringkasan keuangan Anda bulan Desember 2026</p>
          </div>

          <section aria-label="Ringkasan" className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#007a5c] p-5 text-white shadow-lg shadow-[#007a5c]/20">
              <p className="text-sm text-[#d5f3e6]">Total saldo</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{rupiah(summary.balance)}</p>
            </div>
            <div className="rounded-2xl border border-[#cdeedd] bg-[#f0faf6] p-5">
              <p className="text-sm text-slate-600">Pemasukan bulan ini</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-[#007a5c]">{rupiah(summary.income)}</p>
            </div>
            <div className="rounded-2xl border border-[#f7d4cf] bg-[#fff5f4] p-5">
              <p className="text-sm text-slate-600">Pengeluaran bulan ini</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-red-700">{rupiah(summary.expense)}</p>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            <section aria-labelledby="cashflow-heading" className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
              <div className="mb-4">
                <h2 id="cashflow-heading" className="font-semibold">
                  Arus kas
                </h2>
                <p className="text-sm text-slate-500">6 bulan terakhir</p>
              </div>
              <CashflowChart data={cashflow} />
            </section>

            <section aria-labelledby="category-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-2">
                <h2 id="category-heading" className="font-semibold">
                  Pengeluaran per kategori
                </h2>
                <p className="text-sm text-slate-500">Bulan ini</p>
              </div>
              <CategoryDonut data={categories} />
              <ul className="mt-4 flex flex-col gap-2 text-sm">
                {categories.map((c) => (
                  <li key={c.name} className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-slate-600">
                      <span className="size-2.5 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                      {c.name}
                    </span>
                    <span className="font-medium tabular-nums">{rupiah(c.value)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <section aria-labelledby="accounts-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 id="accounts-heading" className="font-semibold">
                  Rekening
                </h2>
                <p className="text-sm font-medium tabular-nums">{rupiah(summary.balance)}</p>
              </div>
              <ul className="divide-y divide-slate-100">
                {accounts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{a.name}</p>
                      <p className="text-sm text-slate-500">{a.type}</p>
                    </div>
                    <p className="shrink-0 font-medium tabular-nums">{rupiah(a.balance)}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="insight-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 id="insight-heading" className="font-semibold">
                Catatan
              </h2>
              <ul className="mt-4 flex flex-col gap-4 text-sm text-slate-700">
                {insights.map((text) => (
                  <li key={text} className="flex gap-3">
                    <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-[#e0a526]" />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="bills-heading" className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-baseline justify-between">
                <h2 id="bills-heading" className="font-semibold">
                  Tagihan mendatang
                </h2>
                <p className="text-sm text-slate-500">{bills.length} tagihan</p>
              </div>
              <ul className="flex flex-col gap-3">
                {bills.map((b) => (
                  <li key={b.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{b.title}</p>
                      <p className="text-sm text-slate-500">Jatuh tempo {b.due}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-medium tabular-nums">{rupiah(b.amount)}</p>
                      <p className={`text-xs ${b.daysLeft <= 5 ? "font-medium text-[#b7791f]" : "text-slate-500"}`}>
                        {b.daysLeft} hari lagi
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section aria-labelledby="recent-heading" className="rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 id="recent-heading" className="font-semibold">
                Transaksi terbaru
              </h2>
            </div>
            <ul className="divide-y divide-slate-100">
              {transactions.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{t.title}</p>
                    <p className="text-sm text-slate-500">
                      {t.category} · {t.date}
                    </p>
                  </div>
                  <p className={`shrink-0 font-semibold tabular-nums ${t.amount > 0 ? "text-[#007a5c]" : "text-red-700"}`}>
                    {t.amount > 0 ? "+" : "−"}
                    {rupiah(Math.abs(t.amount))}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </main>
        <div aria-hidden="true" className="h-20 lg:hidden" />
      </div>

      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-10 flex justify-center gap-2 overflow-x-auto border-t border-[#dfe9e4] bg-white px-2 py-2 lg:hidden"
      >
        {navItems.map((item, i) => (
          <span
            key={item.label}
            aria-current={i === 0 ? "page" : undefined}
            aria-disabled={i !== 0}
            className={`flex w-20 shrink-0 items-center justify-center rounded-xl py-3 ${
              i === 0 ? "bg-[#e6f4ef] text-[#007a5c]" : "text-slate-400"
            }`}
          >
            <NavIcon d={item.d} />
            <span className="sr-only">{item.label}</span>
          </span>
        ))}
      </nav>
    </div>
  );
}
