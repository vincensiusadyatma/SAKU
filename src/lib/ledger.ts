// Pure helpers over transaction rows. No imports, so tests can load this file directly.
export type Kind = "income" | "expense" | "transfer";

export type LedgerRow = {
  date: string; // YYYY-MM-DD
  amount: number;
  accountId: number;
  toAccountId: number | null;
  categoryId: number | null;
  categoryName: string | null;
  kind: Kind;
};

export type AccountBase = { id: number; name: string; initialBalance: number };

export function accountBalances<T extends AccountBase>(accounts: T[], rows: LedgerRow[]): (T & { balance: number })[] {
  const balances = new Map(accounts.map((a) => [a.id, a.initialBalance]));
  const shift = (id: number, delta: number) => balances.set(id, (balances.get(id) ?? 0) + delta);
  for (const r of rows) {
    if (r.kind === "transfer" && r.toAccountId !== null) {
      shift(r.accountId, -r.amount);
      shift(r.toAccountId, r.amount);
    } else if (r.kind === "income") {
      shift(r.accountId, r.amount);
    } else if (r.kind === "expense") {
      shift(r.accountId, -r.amount);
    }
  }
  return accounts.map((a) => ({ ...a, balance: balances.get(a.id) ?? 0 }));
}

export const monthOf = (date: string) => date.slice(0, 7);

/** Shifts a YYYY-MM month by delta months. */
export function shiftMonth(month: string, delta: number) {
  const [year, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(year, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Income and expense totals for rows dated from..to (YYYY-MM-DD, both included). Transfers are excluded. */
export function rangeTotals(rows: LedgerRow[], from: string, to: string) {
  let income = 0;
  let expense = 0;
  for (const r of rows) {
    if (r.date < from || r.date > to) continue;
    if (r.kind === "income") income += r.amount;
    else if (r.kind === "expense") expense += r.amount;
  }
  return { income, expense, net: income - expense };
}

/** Totals per category for rows dated from..to (YYYY-MM-DD, both included), largest first. */
export function rangeCategoryTotals(rows: LedgerRow[], from: string, to: string, kind: "income" | "expense") {
  const totals = new Map<string, number>();
  for (const r of rows) {
    if (r.kind !== kind || r.date < from || r.date > to) continue;
    const name = r.categoryName ?? "Tanpa kategori";
    totals.set(name, (totals.get(name) ?? 0) + r.amount);
  }
  return [...totals].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

/** Transfers are excluded, as in the transaction list. */
export function monthTotals(rows: LedgerRow[], month: string) {
  return rangeTotals(rows, `${month}-01`, `${month}-31`);
}

export function categoryTotals(rows: LedgerRow[], month: string, kind: "income" | "expense") {
  return rangeCategoryTotals(rows, `${month}-01`, `${month}-31`, kind);
}

/** Expense total per category id in one month. Transfers and income are skipped. */
export function spentByCategory(rows: LedgerRow[], month: string) {
  const totals = new Map<number, number>();
  for (const r of rows) {
    if (r.kind !== "expense" || r.categoryId === null || monthOf(r.date) !== month) continue;
    totals.set(r.categoryId, (totals.get(r.categoryId) ?? 0) + r.amount);
  }
  return totals;
}

/** The `count` months ending at endMonth, oldest first. */
export function monthlyTrend(rows: LedgerRow[], endMonth: string, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const month = shiftMonth(endMonth, i - (count - 1));
    return { month, ...monthTotals(rows, month) };
  });
}

/** YYYY-MM to "Des" (short) or "Desember 2026" (long). */
export function monthLabel(month: string, style: "short" | "long" = "short") {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1, 1)).toLocaleDateString(
    "id-ID",
    style === "long" ? { month: "long", year: "numeric", timeZone: "UTC" } : { month: "short", timeZone: "UTC" },
  );
}
