import { and, eq, isNull, TransactionRollbackError } from "drizzle-orm";
import { db } from "@/db";
import { bills, transactions } from "@/db/schema";
import { nextMonthDate } from "@/lib/dates";

type Bill = typeof bills.$inferSelect;

/**
 * Marks the bill paid and records the expense in one transaction, so the balance and the bill always agree.
 * A monthly bill also gets next month's bill, unless one with the same title and date exists already
 * (paying, undoing and paying again must not add a second one).
 * Returns false when another submit paid the bill first. Caller checks ownership of the account and category.
 */
export async function recordBillPayment(
  userId: number,
  bill: Bill,
  input: { date: string; accountId: number; categoryId: number },
): Promise<boolean> {
  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(transactions)
        .values({
          userId,
          date: input.date,
          amount: bill.amount,
          accountId: input.accountId,
          categoryId: input.categoryId,
          toAccountId: null,
          note: bill.title,
        })
        .returning({ id: transactions.id });
      // Only an unpaid bill gets linked. Two submits at once: the second finds it paid and rolls back its expense.
      const linked = await tx
        .update(bills)
        .set({ paidOn: input.date, paymentTransactionId: row.id })
        .where(and(eq(bills.id, bill.id), eq(bills.userId, userId), isNull(bills.paidOn)))
        .returning({ id: bills.id });
      if (linked.length === 0) tx.rollback();

      if (bill.repeatMonthly) {
        // shortcut: the day drifts after a short month (31 Jan -> 28 Feb -> 28 Mar); store an anchor day if that matters.
        const dueDate = nextMonthDate(bill.dueDate);
        const [exists] = await tx
          .select({ id: bills.id })
          .from(bills)
          .where(and(eq(bills.userId, userId), eq(bills.title, bill.title), eq(bills.dueDate, dueDate)));
        if (!exists) {
          await tx.insert(bills).values({ userId, title: bill.title, amount: bill.amount, dueDate, repeatMonthly: true, paidOn: null });
        }
      }
    });
  } catch (err) {
    if (err instanceof TransactionRollbackError) return false;
    throw err;
  }
  return true;
}
