import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories, recurring, transactions } from "@/db/schema";
import { ownsAll } from "@/lib/ownership";
import { shiftMonth } from "@/lib/ledger";

/**
 * Creates the transactions that are due: one per month, from startMonth (or the month after lastMonth) up to today.
 * Idempotent, so it is safe to run on every page load. Deleting a generated transaction does not bring it back.
 */
export async function materializeRecurring(userId: number, today: string) {
  const currentMonth = today.slice(0, 7);
  // Compares the next date, not the month: otherwise every page load runs the transaction below until that date comes.
  const isDue = (r: { lastMonth: string | null; startMonth: string; dayOfMonth: number }) =>
    `${r.lastMonth ? shiftMonth(r.lastMonth, 1) : r.startMonth}-${String(r.dayOfMonth).padStart(2, "0")}` <= today;
  // Cheap check first, so most page loads skip the transaction.
  if (!(await db.select().from(recurring).where(eq(recurring.userId, userId))).some(isDue)) return;

  await db.transaction(async (tx) => {
    // Locks the templates, so two page loads at once cannot both create the same month.
    // The lock wait re-checks lastMonth, so a load that waited sees the other load's result and skips it.
    const due = (await tx.select().from(recurring).where(eq(recurring.userId, userId)).for("update")).filter(isDue);
    for (const r of due) {
      let month = r.lastMonth ? shiftMonth(r.lastMonth, 1) : r.startMonth;
      let last = r.lastMonth;
      while (month <= currentMonth) {
        const date = `${month}-${String(r.dayOfMonth).padStart(2, "0")}`;
        if (date > today) break;
        await tx.insert(transactions).values({
          userId,
          date,
          amount: r.amount,
          accountId: r.accountId,
          categoryId: r.categoryId,
          toAccountId: null,
          note: r.note,
        });
        last = month;
        month = shiftMonth(month, 1);
      }
      if (last !== r.lastMonth) {
        await tx
          .update(recurring)
          .set({ lastMonth: last })
          .where(and(eq(recurring.id, r.id), eq(recurring.userId, userId)));
      }
    }
  });
}

/** True when the account and category of a template both belong to this user. */
export async function ownsRecurringRefs(userId: number, v: { accountId: number; categoryId: number }) {
  return (await ownsAll(accounts, userId, [v.accountId])) && (await ownsAll(categories, userId, [v.categoryId]));
}
