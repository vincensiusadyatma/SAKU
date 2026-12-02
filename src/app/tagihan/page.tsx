import Link from "next/link";
import { deleteBill, setBillPaid } from "@/app/actions/bills";
import { AppShell } from "@/components/app-shell";
import { Empty, Glyph } from "@/components/finance-ui";
import { ConfirmForm } from "@/components/record-form";
import { db } from "@/db";
import { bills } from "@/db/schema";
import { daysBetween, formatDate, todayIso } from "@/lib/dates";
import { rupiah } from "@/lib/format";
import { requireUser } from "@/lib/session";

type Bill = typeof bills.$inferSelect;

export default async function BillsPage() {
  const user = await requireUser();
  const today = todayIso();

  const all = db.select().from(bills).all();
  const unpaid = all.filter((b) => b.paidOn === null).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const paid = all
    .filter((b) => b.paidOn !== null)
    .sort((a, b) => (b.paidOn ?? "").localeCompare(a.paidOn ?? ""));

  return (
    <AppShell username={user.username} active="Tagihan">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <header className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Tagihan</h1>
            <p className="text-sm text-slate-500">{unpaid.length} belum lunas</p>
          </div>
          <Link
            href="/tagihan/baru"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#007a5c] px-4 text-sm font-semibold text-white shadow-lg shadow-[#007a5c]/20 transition-colors hover:bg-[#00634a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007a5c]"
          >
            <Glyph name="plus" className="size-4" />
            Tambah
          </Link>
        </header>

        <section aria-labelledby="unpaid-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="unpaid-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Belum lunas
          </h2>
          {unpaid.length === 0 ? (
            <Empty title="Tidak ada tagihan yang belum lunas." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {unpaid.map((b) => (
                <BillRow key={b.id} bill={b} today={today} />
              ))}
            </ul>
          )}
        </section>

        {paid.length > 0 && (
          <section aria-labelledby="paid-heading" className="rounded-2xl border border-slate-200 bg-white">
            <h2 id="paid-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
              Lunas
            </h2>
            <ul className="divide-y divide-slate-100">
              {paid.map((b) => (
                <BillRow key={b.id} bill={b} today={today} />
              ))}
            </ul>
          </section>
        )}
      </main>
    </AppShell>
  );
}

function BillRow({ bill, today }: { bill: Bill; today: string }) {
  const isPaid = bill.paidOn !== null;
  const days = daysBetween(today, bill.dueDate);

  let status = days === 0 ? "Jatuh tempo hari ini" : days > 0 ? `${days} hari lagi` : `Lewat ${-days} hari`;
  let tone = days < 0 ? "text-red-700" : days <= 5 ? "text-[#b7791f]" : "text-slate-500";
  if (isPaid) {
    status = `Dibayar ${formatDate(bill.paidOn ?? bill.dueDate)}`;
    tone = "text-slate-500";
  }

  return (
    <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="truncate font-medium">{bill.title}</p>
        <p className={`text-sm ${tone}`}>
          Jatuh tempo {formatDate(bill.dueDate)} · {status}
        </p>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
        <p className="font-semibold tabular-nums">{rupiah(bill.amount)}</p>
        <div className="flex items-center gap-1">
          <form action={setBillPaid.bind(null, bill.id, !isPaid)}>
            <button
              type="submit"
              className="h-9 rounded-lg bg-[#e6f4ef] px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#d5ebe2]"
            >
              {isPaid ? "Batalkan" : "Tandai lunas"}
            </button>
          </form>
          <Link
            href={`/tagihan/${bill.id}`}
            className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#e6f4ef]"
          >
            Ubah
          </Link>
          <ConfirmForm action={deleteBill.bind(null, bill.id)} message={`Hapus tagihan ${bill.title}?`} label="Hapus" />
        </div>
      </div>
    </li>
  );
}
