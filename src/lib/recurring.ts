import { eq } from "drizzle-orm";
import { db } from "@/db";
import { recurring, transactions } from "@/db/schema";
import { shiftMonth } from "@/lib/ledger";

/**
 * Creates the transactions that are due: one per month, from startMonth (or the month after lastMonth) up to today.
 * Idempotent, so it is safe to run on every page load. Deleting a generated transaction does not bring it back.
 */
export function materializeRecurring(today: string) {
  const currentMonth = today.slice(0, 7);
  const due = db
    .select()
    .from(recurring)
    .all()
    .filter((r) => (r.lastMonth ?? "") < currentMonth);
  if (due.length === 0) return;

  db.transaction((tx) => {
    for (const r of due) {
      let month = r.lastMonth ? shiftMonth(r.lastMonth, 1) : r.startMonth;
      let last = r.lastMonth;
      while (month <= currentMonth) {
        const date = `${month}-${String(r.dayOfMonth).padStart(2, "0")}`;
        if (date > today) break;
        tx.insert(transactions)
          .values({ date, amount: r.amount, accountId: r.accountId, categoryId: r.categoryId, toAccountId: null, note: r.note })
          .run();
        last = month;
        month = shiftMonth(month, 1);
      }
      if (last !== r.lastMonth) tx.update(recurring).set({ lastMonth: last }).where(eq(recurring.id, r.id)).run();
    }
  });
}
