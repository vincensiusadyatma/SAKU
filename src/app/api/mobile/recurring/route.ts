import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, categories, recurring } from "@/db/schema";
import { ownsRecurringRefs } from "@/lib/recurring";
import { recurringSchema } from "@/lib/recurring-input";
import { fail, json, readBody, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET: daftar transaksi berulang.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const list = await db
    .select({
      id: recurring.id,
      note: recurring.note,
      amount: recurring.amount,
      accountId: recurring.accountId,
      categoryId: recurring.categoryId,
      dayOfMonth: recurring.dayOfMonth,
      startMonth: recurring.startMonth,
      categoryName: categories.name,
      categoryType: categories.type,
      accountName: accounts.name,
    })
    .from(recurring)
    .innerJoin(categories, eq(recurring.categoryId, categories.id))
    .innerJoin(accounts, eq(recurring.accountId, accounts.id))
    .where(eq(recurring.userId, user.id))
    .orderBy(asc(recurring.note));
  return json({ recurring: list });
}

// POST JSON: { note, amount, accountId, categoryId, dayOfMonth, startMonth }
export async function POST(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const input = await readBody(request, recurringSchema);
  if (!input || !(await ownsRecurringRefs(user.id, input))) return fail("Periksa lagi isian transaksi berulang.");

  const [row] = await db
    .insert(recurring)
    .values({ ...input, userId: user.id, lastMonth: null })
    .returning({ id: recurring.id });
  return json({ id: row.id }, 201);
}
