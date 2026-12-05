import { and, asc, eq } from "drizzle-orm";
import { copyBudgets, createBudget, deleteBudget, spendFromBudget, updateBudgetLimit } from "@/app/actions/budgets";
import { AppShell } from "@/components/app-shell";
import { Empty, Meter } from "@/components/finance-ui";
import { AmountInput, ConfirmForm } from "@/components/record-form";
import { db } from "@/db";
import { budgets, categories } from "@/db/schema";
import { todayIso } from "@/lib/dates";
import { rupiah } from "@/lib/format";
import { monthLabel, shiftMonth } from "@/lib/ledger";
import { loadAccounts } from "@/lib/ledger-data";
import { spentInMonth } from "@/lib/ledger-sql";
import { materializeRecurring } from "@/lib/recurring";
import { requireUser } from "@/lib/session";

// Prototype-less, so a query like ?error=constructor cannot match an inherited key.
const ERRORS: Record<string, string> = Object.assign(Object.create(null), {
  isian: "Periksa lagi isian budget.",
  kategori: "Budget hanya bisa untuk kategori pengeluaran.",
  ada: "Kategori ini sudah punya budget di bulan tersebut.",
});

const FIELD =
  "h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal focus-visible:outline-2 focus-visible:outline-[#007a5c]";
const SUMMARY =
  "inline-flex h-10 sm:h-9 cursor-pointer list-none items-center rounded-lg bg-[#e6f4ef] px-3 text-sm font-medium text-[#007a5c] transition-colors hover:bg-[#d5ebe2] [&::-webkit-details-marker]:hidden";
const SUBMIT =
  "h-11 rounded-xl bg-[#007a5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#00634a]";

type Budget = { id: number; categoryId: number; categoryName: string; limitAmount: number };
type Account = { id: number; name: string };

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; error?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = todayIso();

  const requested = sp.month ?? "";
  const month = /^\d{4}-\d{2}$/.test(requested) ? requested : today.slice(0, 7);

  const list: Budget[] = await db
    .select({
      id: budgets.id,
      categoryId: budgets.categoryId,
      categoryName: categories.name,
      limitAmount: budgets.limitAmount,
    })
    .from(budgets)
    .innerJoin(categories, eq(budgets.categoryId, categories.id))
    .where(and(eq(budgets.month, month), eq(budgets.userId, user.id)))
    .orderBy(asc(categories.name));
  await materializeRecurring(user.id, today);
  const spent = await spentInMonth(user.id, month);

  const used = new Set(list.map((b) => b.categoryId));
  const available = (
    await db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(and(eq(categories.type, "expense"), eq(categories.userId, user.id)))
      .orderBy(asc(categories.name))
  ).filter((c) => !used.has(c.id));

  const accounts: Account[] = await loadAccounts(user.id);

  const prevMonth = shiftMonth(month, -1);
  const prevCount = (
    await db
      .select({ id: budgets.id })
      .from(budgets)
      .where(and(eq(budgets.month, prevMonth), eq(budgets.userId, user.id)))
  ).length;

  return (
    <AppShell username={user.username} active="Budget">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Budget</h1>
            <p className="text-sm text-slate-500">Periode {monthLabel(month, "long")}</p>
          </div>
          <form method="get" className="flex items-center gap-2">
            <label htmlFor="budget-month" className="sr-only">
              Pilih bulan
            </label>
            <input
              id="budget-month"
              type="month"
              name="month"
              defaultValue={month}
              required
              className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#007a5c]"
            />
            <button type="submit" className="h-11 rounded-xl bg-[#007a5c] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#00634a]">
              Tampilkan
            </button>
          </form>
        </header>

        {sp.error && ERRORS[sp.error] && (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            {ERRORS[sp.error]}
          </p>
        )}

        <section aria-labelledby="budget-list-heading" className="rounded-2xl border border-slate-200 bg-white">
          <h2 id="budget-list-heading" className="border-b border-slate-200 px-5 py-4 font-semibold">
            Batas pengeluaran
          </h2>
          {list.length === 0 ? (
            <Empty title="Belum ada budget di bulan ini." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {list.map((b) => (
                <BudgetRow
                  key={b.id}
                  budget={b}
                  spent={spent.get(b.categoryId) ?? 0}
                  month={month}
                  today={today}
                  accounts={accounts}
                />
              ))}
            </ul>
          )}
        </section>

        {prevCount > 0 && (
          <form action={copyBudgets} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <input type="hidden" name="month" value={month} />
            <p className="text-sm text-slate-600">
              {prevCount} batas dari {monthLabel(prevMonth, "long")} bisa disalin. Kategori yang sudah punya batas di bulan ini dilewati.
            </p>
            <button type="submit" className={`${SUBMIT} shrink-0`}>
              Salin dari bulan lalu
            </button>
          </form>
        )}

        <section aria-labelledby="new-budget-heading" className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 id="new-budget-heading" className="font-semibold">
            Tambah budget
          </h2>
          {available.length === 0 ? (
            <p className="text-sm text-slate-500">Tidak ada kategori pengeluaran yang bisa ditambah untuk bulan ini.</p>
          ) : (
            <form action={createBudget} className="flex flex-col gap-4">
              <input type="hidden" name="month" value={month} />
              <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                Kategori
                <select name="categoryId" required className={FIELD}>
                  {available.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <AmountInput name="limitAmount" label="Batas" />
              <button type="submit" className={SUBMIT}>
                Simpan budget
              </button>
            </form>
          )}
        </section>
      </main>
    </AppShell>
  );
}

function BudgetRow({
  budget,
  spent,
  month,
  today,
  accounts,
}: {
  budget: Budget;
  spent: number;
  month: string;
  today: string;
  accounts: Account[];
}) {
  const remaining = budget.limitAmount - spent;
  const over = remaining < 0;
  // Pakai records into the budget month: today when viewing this month, otherwise its first day.
  const defaultDate = today.startsWith(month) ? today : `${month}-01`;
  const defaultAmount = remaining > 0 ? remaining : budget.limitAmount;

  return (
    <li className="flex flex-col gap-3 px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{budget.categoryName}</p>
          <p className={`text-sm tabular-nums ${over ? "text-red-700" : "text-slate-500"}`}>
            {rupiah(spent)} dari {rupiah(budget.limitAmount)} · {over ? `Lewat ${rupiah(-remaining)}` : `Sisa ${rupiah(remaining)}`}
          </p>
        </div>
        <ConfirmForm action={deleteBudget.bind(null, budget.id)} message={`Hapus budget ${budget.categoryName}?`} label="Hapus" />
      </div>

      <Meter
        value={spent}
        max={budget.limitAmount}
        label={`${budget.categoryName}: ${rupiah(spent)} dari ${rupiah(budget.limitAmount)}`}
        tone={over ? "bg-red-600" : "bg-[#007a5c]"}
      />

      <details>
        <summary className={`${SUMMARY} w-fit`}>Pakai</summary>
        {accounts.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Tambah rekening dulu untuk mencatat pengeluaran.</p>
        ) : (
          <form
            action={spendFromBudget.bind(null, budget.id)}
            className="mt-3 flex flex-col gap-4 rounded-xl border border-slate-200 p-4"
          >
            <AmountInput name="amount" label="Jumlah pengeluaran" defaultValue={defaultAmount} />
            <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
              Tanggal
              <input type="date" name="date" defaultValue={defaultDate} required className={FIELD} />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
              Rekening
              <select name="accountId" required className={FIELD}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={SUBMIT}>
              Catat sebagai pengeluaran
            </button>
          </form>
        )}
      </details>

      <details>
        <summary className={`${SUMMARY} w-fit`}>Ubah batas</summary>
        <form action={updateBudgetLimit.bind(null, budget.id)} className="mt-3 flex flex-col gap-4 rounded-xl border border-slate-200 p-4">
          <AmountInput name="limitAmount" label="Batas" defaultValue={budget.limitAmount} />
          <button type="submit" className={SUBMIT}>
            Simpan batas
          </button>
        </form>
      </details>
    </li>
  );
}
