import { and, count, eq, like, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, transactions } from "@/db/schema";
import { todayIso } from "@/lib/dates";
import { monthLabel } from "@/lib/ledger";
import { json, unauthorized } from "@/lib/mobile-api";
import { materializeRecurring } from "@/lib/recurring";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

// GET ?month=YYYY-MM: pemasukan, pengeluaran, dan jumlah transaksi per tanggal, untuk kalender di app mobile.
// Transfer dihitung di jumlah transaksi, tapi bukan pemasukan atau pengeluaran.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const today = todayIso();
  const requested = new URL(request.url).searchParams.get("month") ?? "";
  const month = MONTH.test(requested) ? requested : today.slice(0, 7);

  await materializeRecurring(user.id, today);
  const days = await db
    .select({
      date: transactions.date,
      income: sql<number>`coalesce(sum(case when ${transactions.toAccountId} is null and ${categories.type} = 'income' then ${transactions.amount} end), 0)`.mapWith(Number),
      expense: sql<number>`coalesce(sum(case when ${transactions.toAccountId} is null and ${categories.type} = 'expense' then ${transactions.amount} end), 0)`.mapWith(Number),
      count: count(),
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(eq(transactions.userId, user.id), like(transactions.date, `${month}%`)))
    .groupBy(transactions.date)
    .orderBy(transactions.date);

  return json({ month, monthLabel: monthLabel(month, "long"), days });
}
