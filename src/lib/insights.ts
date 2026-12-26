import { daysBetween, formatDate } from "./dates";
import { rupiah } from "./format";
import { monthLabel, shiftMonth } from "./ledger";

export type BillInfo = { title: string; amount: number; dueDate: string; paidOn: string | null };

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

/**
 * The stretch of last month to compare a month with: up to the same day while the month is still running,
 * the whole month otherwise. A day past the end of a short month still sorts after its last date, so "-31" is safe.
 */
export function previousPeriod(month: string, today: string): [from: string, to: string] {
  const prev = shiftMonth(month, -1);
  return [`${prev}-01`, month === today.slice(0, 7) ? `${prev}-${today.slice(8, 10)}` : `${prev}-31`];
}

/** Rule-based notes. No AI: each line is a plain check on the data. */
export function buildInsights(input: {
  month: string;
  today: string;
  expense: number;
  previousExpense: number; // expense in previousPeriod(month, today)
  byCategory: { name: string; value: number }[]; // expense of the month, largest first
  bills: BillInfo[];
  totalBalance: number;
}): string[] {
  const { month, today, expense, previousExpense: previous, byCategory, bills, totalBalance } = input;
  const notes: string[] = [];
  const label = monthLabel(month, "long");

  if (previous > 0) {
    const pct = Math.round(((expense - previous) / previous) * 100);
    const running = month === today.slice(0, 7);
    const subject = running ? `Pengeluaran sampai tanggal ${Number(today.slice(8, 10))}` : `Pengeluaran ${label}`;
    const against = running ? "periode yang sama bulan lalu" : "bulan sebelumnya";
    notes.push(
      pct === 0
        ? `${subject} sama dengan ${against}.`
        : `${subject} ${pct > 0 ? "naik" : "turun"} ${Math.abs(pct)}% dibanding ${against}.`,
    );
  }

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
