import { and, asc, eq } from "drizzle-orm";
import {
  copyBudgets,
  createBudget,
  createBudgetPlan,
  deleteBudget,
  deleteBudgetPlan,
  spendFromBudget,
  updateBudgetLimit,
  updateBudgetPlan,
} from "@/app/actions/budgets";
import { AppShell } from "@/components/app-shell";
import { Empty, Meter, PageHeader, usageTone } from "@/components/finance-ui";
import { AmountInput, ConfirmForm } from "@/components/record-form";
import { db } from "@/db";
import { budgets, categories } from "@/db/schema";
import { todayIso } from "@/lib/dates";
import { rupiah } from "@/lib/format";
import { monthLabel, shiftMonth } from "@/lib/ledger";
import { loadAccounts, loadBudgetPlans } from "@/lib/ledger-data";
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
  "h-11 rounded-xl border border-line bg-surface px-3 text-sm font-normal focus-visible:outline-2 focus-visible:outline-brand";
const SUMMARY =
  "inline-flex h-10 sm:h-9 cursor-pointer list-none items-center rounded-lg bg-brand-soft px-3 text-sm font-medium text-accent transition-colors hover:bg-brand-soft-strong [&::-webkit-details-marker]:hidden";
const SUBMIT =
  "h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-strong";

type Budget = { id: number; categoryId: number; categoryName: string; limitAmount: number };
type Plan = { id: number; name: string; amount: number; spent: number };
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

  await materializeRecurring(user.id, today);
  const prevMonth = shiftMonth(month, -1);
  const [list, spent, expenseCategories, accounts, prevBudgets, plans] = await Promise.all([
    db
      .select({
        id: budgets.id,
        categoryId: budgets.categoryId,
        categoryName: categories.name,
        limitAmount: budgets.limitAmount,
      })
      .from(budgets)
      .innerJoin(categories, eq(budgets.categoryId, categories.id))
      .where(and(eq(budgets.month, month), eq(budgets.userId, user.id)))
      .orderBy(asc(categories.name)),
    spentInMonth(user.id, month),
    db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(and(eq(categories.type, "expense"), eq(categories.userId, user.id)))
      .orderBy(asc(categories.name)),
    loadAccounts(user.id),
    db
      .select({ id: budgets.id })
      .from(budgets)
      .where(and(eq(budgets.month, prevMonth), eq(budgets.userId, user.id))),
    loadBudgetPlans(user.id),
  ]);
  const used = new Set(list.map((b) => b.categoryId));
  const available = expenseCategories.filter((c) => !used.has(c.id));
  const prevCount = prevBudgets.length;

  const totalLimit = list.reduce((sum, b) => sum + b.limitAmount, 0);
  const totalSpent = list.reduce((sum, b) => sum + (spent.get(b.categoryId) ?? 0), 0);
  const unbudgeted = [...spent.entries()].filter(([id]) => !used.has(id)).reduce((sum, [, v]) => sum + v, 0);
  // Days the remaining money has to last: from today in the current month, the whole month ahead, none in the past.
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const currentMonth = today.slice(0, 7);
  const daysLeft = month === currentMonth ? daysInMonth - Number(today.slice(8, 10)) + 1 : month > currentMonth ? daysInMonth : 0;

  return (
    <AppShell username={user.username} active="Budget">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <PageHeader title="Budget" subtitle={`Periode ${monthLabel(month, "long")}`}>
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
              className="h-11 rounded-xl border border-line bg-surface px-3 text-sm focus-visible:outline-2 focus-visible:outline-brand"
            />
            <button type="submit" className="h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-strong">
              Tampilkan
            </button>
          </form>
        </PageHeader>

        {sp.error && ERRORS[sp.error] && (
          <p role="alert" className="rounded-xl bg-negative-soft px-4 py-3 text-sm text-negative">
            {ERRORS[sp.error]}
          </p>
        )}

        <section aria-labelledby="plan-heading" className="card">
          <div className="border-b border-line px-5 py-4">
            <h2 id="plan-heading" className="font-semibold">
              Budget tujuan
            </h2>
            <p className="text-sm text-muted">Berkurang saat dipilih sebagai sumber pengeluaran. Tidak terikat bulan.</p>
          </div>
          {plans.length > 0 && (
            <ul className="divide-y divide-line-soft">
              {plans.map((p) => (
                <PlanRow key={p.id} plan={p} />
              ))}
            </ul>
          )}
          <details open={plans.length === 0} className="border-t border-line-soft px-5 py-4">
            <summary className={`${SUMMARY} w-fit`}>Tambah budget tujuan</summary>
            <form action={createBudgetPlan} className="mt-3 flex flex-col gap-4">
              <PlanFields />
              <button type="submit" className={SUBMIT}>
                Simpan budget
              </button>
            </form>
          </details>
        </section>

        {list.length > 0 && (
          <section aria-label="Ringkasan budget" className="hero flex flex-col gap-4 p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm text-white/80">{totalSpent > totalLimit ? "Lewat dari total batas" : "Sisa budget"}</p>
                <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{rupiah(Math.abs(totalLimit - totalSpent))}</p>
              </div>
              {daysLeft > 0 && totalLimit > totalSpent && (
                <p className="rounded-full bg-white/15 px-3 py-1 text-sm tabular-nums">
                  ±{rupiah(Math.floor((totalLimit - totalSpent) / daysLeft))}/hari · {daysLeft} hari lagi
                </p>
              )}
            </div>
            <div
              role="meter"
              aria-label="Total budget terpakai"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(100, Math.round((totalSpent / totalLimit) * 100))}
              className="h-2.5 w-full overflow-hidden rounded-full bg-white/20"
            >
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, (totalSpent / totalLimit) * 100)}%` }} />
            </div>
            <p className="text-sm text-white/80 tabular-nums">
              {rupiah(totalSpent)} terpakai dari {rupiah(totalLimit)} ({Math.round((totalSpent / totalLimit) * 100)}%)
              {unbudgeted > 0 && ` · ${rupiah(unbudgeted)} di kategori tanpa budget`}
            </p>
          </section>
        )}

        <section aria-labelledby="budget-list-heading" className="card">
          <h2 id="budget-list-heading" className="border-b border-line px-5 py-4 font-semibold">
            Batas bulanan per kategori
          </h2>
          {list.length === 0 ? (
            <Empty title="Belum ada budget di bulan ini." />
          ) : (
            <ul className="divide-y divide-line-soft">
              {list.map((b) => (
                <BudgetRow
                  key={b.id}
                  budget={b}
                  spent={spent.get(b.categoryId) ?? 0}
                  month={month}
                  today={today}
                  daysLeft={daysLeft}
                  accounts={accounts}
                />
              ))}
            </ul>
          )}
        </section>

        {prevCount > 0 && (
          <form action={copyBudgets} className="flex flex-col gap-3 card p-5 sm:flex-row sm:items-center sm:justify-between">
            <input type="hidden" name="month" value={month} />
            <p className="text-sm text-ink-soft">
              {prevCount} batas dari {monthLabel(prevMonth, "long")} bisa disalin. Kategori yang sudah punya batas di bulan ini dilewati.
            </p>
            <button type="submit" className={`${SUBMIT} shrink-0`}>
              Salin dari bulan lalu
            </button>
          </form>
        )}

        <section aria-labelledby="new-budget-heading" className="flex flex-col gap-4 card p-5">
          <h2 id="new-budget-heading" className="font-semibold">
            Tambah batas bulanan
          </h2>
          {available.length === 0 ? (
            <p className="text-sm text-muted">Tidak ada kategori pengeluaran yang bisa ditambah untuk bulan ini.</p>
          ) : (
            <form action={createBudget} className="flex flex-col gap-4">
              <input type="hidden" name="month" value={month} />
              <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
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
                Simpan batas
              </button>
            </form>
          )}
        </section>
      </main>
    </AppShell>
  );
}

function PlanFields({ plan }: { plan?: Plan }) {
  return (
    <>
      <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
        Nama
        <input name="name" required maxLength={60} placeholder="Contoh: Main ke Surabaya" defaultValue={plan?.name} className={FIELD} />
      </label>
      <AmountInput name="amount" label="Jumlah" defaultValue={plan?.amount} />
    </>
  );
}

function PlanRow({ plan }: { plan: Plan }) {
  const remaining = plan.amount - plan.spent;
  const usage = `${rupiah(plan.spent)} terpakai dari ${rupiah(plan.amount)}`;

  return (
    <li className="flex flex-col gap-3 px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{plan.name}</p>
          <p className="text-sm text-muted tabular-nums">{usage}</p>
        </div>
        <p className={`shrink-0 font-semibold tabular-nums ${remaining < 0 ? "text-negative" : ""}`}>
          {remaining < 0 ? `Lewat ${rupiah(-remaining)}` : `Sisa ${rupiah(remaining)}`}
        </p>
      </div>
      <Meter value={plan.spent} max={plan.amount} label={`${plan.name}: ${usage}`} tone={usageTone(plan.spent, plan.amount)} />
      <div className="flex flex-wrap items-start gap-2">
        <details className="w-full sm:w-auto open:basis-full">
          <summary className={`${SUMMARY} w-fit`}>Ubah</summary>
          <form action={updateBudgetPlan.bind(null, plan.id)} className="mt-3 flex flex-col gap-4 rounded-xl border border-line p-4">
            <PlanFields plan={plan} />
            <button type="submit" className={SUBMIT}>
              Simpan perubahan
            </button>
          </form>
        </details>
        <ConfirmForm
          action={deleteBudgetPlan.bind(null, plan.id)}
          message={`Hapus budget ${plan.name}? Pengeluarannya tetap ada dan menjadi non-budget.`}
          label="Hapus"
        />
      </div>
    </li>
  );
}

function BudgetRow({
  budget,
  spent,
  month,
  today,
  daysLeft,
  accounts,
}: {
  budget: Budget;
  spent: number;
  month: string;
  today: string;
  daysLeft: number;
  accounts: Account[];
}) {
  const remaining = budget.limitAmount - spent;
  const over = remaining < 0;
  const pct = Math.round((spent / budget.limitAmount) * 100);
  const tone = usageTone(spent, budget.limitAmount);
  // Pakai records into the budget month: today when viewing this month, otherwise its first day.
  const defaultDate = today.startsWith(month) ? today : `${month}-01`;
  const defaultAmount = remaining > 0 ? remaining : budget.limitAmount;

  return (
    <li className="flex flex-col gap-3 px-5 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{budget.categoryName}</p>
          <p className="text-sm text-muted tabular-nums">
            {rupiah(spent)} dari {rupiah(budget.limitAmount)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
              over ? "bg-negative-soft text-negative" : pct >= 80 ? "bg-warning-soft text-warning-text" : "bg-brand-soft text-accent"
            }`}
          >
            {pct}%
          </span>
        </div>
      </div>

      <Meter
        value={spent}
        max={budget.limitAmount}
        label={`${budget.categoryName}: ${rupiah(spent)} dari ${rupiah(budget.limitAmount)}`}
        tone={tone}
      />

      <p className={`text-sm tabular-nums ${over ? "font-medium text-negative" : pct >= 80 ? "text-warning-text" : "text-ink-soft"}`}>
        {over
          ? `Lewat ${rupiah(-remaining)}`
          : `Sisa ${rupiah(remaining)}${daysLeft > 0 ? ` · ±${rupiah(Math.floor(remaining / daysLeft))}/hari` : ""}`}
      </p>

      <div className="flex flex-wrap items-start gap-2">
      <details className="group w-full sm:w-auto sm:flex-1 open:basis-full">
        <summary className={`${SUMMARY} w-fit`}>Pakai</summary>
        {accounts.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Tambah rekening dulu untuk mencatat pengeluaran.</p>
        ) : (
          <form
            action={spendFromBudget.bind(null, budget.id)}
            className="mt-3 flex flex-col gap-4 rounded-xl border border-line p-4"
          >
            <AmountInput name="amount" label="Jumlah pengeluaran" defaultValue={defaultAmount} />
            <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
              Tanggal
              <input type="date" name="date" defaultValue={defaultDate} required className={FIELD} />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium text-ink-soft">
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

      <details className="w-full sm:w-auto open:basis-full">
        <summary className={`${SUMMARY} w-fit`}>Ubah batas</summary>
        <form action={updateBudgetLimit.bind(null, budget.id)} className="mt-3 flex flex-col gap-4 rounded-xl border border-line p-4">
          <AmountInput name="limitAmount" label="Batas" defaultValue={budget.limitAmount} />
          <button type="submit" className={SUBMIT}>
            Simpan batas
          </button>
        </form>
      </details>
      <ConfirmForm action={deleteBudget.bind(null, budget.id)} message={`Hapus budget ${budget.categoryName}?`} label="Hapus" />
      </div>
    </li>
  );
}
