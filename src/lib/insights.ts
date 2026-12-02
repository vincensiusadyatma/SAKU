import { daysBetween, formatDate } from "./dates";
import { rupiah } from "./format";
import { categoryTotals, monthLabel, monthTotals, shiftMonth, type LedgerRow } from "./ledger";

export type BillInfo = { title: string; amount: number; dueDate: string; paidOn: string | null };

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

/** Rule-based notes. No AI: each line is a plain check on the data. */
export function buildInsights(input: {
  month: string;
  today: string;
  rows: LedgerRow[];
  bills: BillInfo[];
  totalBalance: number;
}): string[] {
  const { month, today, rows, bills, totalBalance } = input;
  const notes: string[] = [];
  const label = monthLabel(month, "long");

  const expense = monthTotals(rows, month).expense;
  const previous = monthTotals(rows, shiftMonth(month, -1)).expense;
  if (previous > 0) {
    const pct = Math.round(((expense - previous) / previous) * 100);
    notes.push(
      pct === 0
        ? `Pengeluaran ${label} sama dengan bulan sebelumnya.`
        : `Pengeluaran ${label} ${pct > 0 ? "naik" : "turun"} ${Math.abs(pct)}% dibanding bulan sebelumnya.`,
    );
  }

  const byCategory = categoryTotals(rows, month, "expense");
  const totalExpense = sum(byCategory.map((c) => c.value));
  if (totalExpense > 0) {
    const top = byCategory[0];
    notes.push(`${top.name} jadi kategori terbesar, sekitar ${Math.round((top.value / totalExpense) * 100)}% dari pengeluaran ${label}.`);
  }

  const unpaid = bills.filter((b) => b.paidOn === null).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdue = unpaid.filter((b) => b.dueDate < today);
  if (overdue.length > 0) {
    notes.push(`${overdue.length} tagihan lewat jatuh tempo, total ${rupiah(sum(overdue.map((b) => b.amount)))}.`);
  }

  const next = unpaid.find((b) => b.dueDate >= today);
  if (next) {
    const unpaidTotal = sum(unpaid.map((b) => b.amount));
    const days = daysBetween(today, next.dueDate);
    const when = days === 0 ? "hari ini" : `${days} hari lagi`;
    notes.push(
      `Tagihan ${next.title} jatuh tempo ${formatDate(next.dueDate)} (${when}). ` +
        `Saldo ${rupiah(totalBalance)} ${totalBalance >= unpaidTotal ? "cukup" : "belum cukup"} ` +
        `untuk semua tagihan belum lunas (${rupiah(unpaidTotal)}).`,
    );
  }

  return notes.length > 0 ? notes : ["Belum ada catatan untuk periode ini."];
}
