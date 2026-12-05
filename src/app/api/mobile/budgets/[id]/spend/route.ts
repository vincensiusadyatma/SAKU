import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { accounts, budgets, transactions } from "@/db/schema";
import { MAX_AMOUNT } from "@/lib/limits";
import { ownsAll } from "@/lib/ownership";
import { type Ctx, fail, json, parseId, readBody, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

const spendSchema = z.object({
  date: z.iso.date(),
  amount: z.coerce.number().int().positive().max(MAX_AMOUNT),
  accountId: z.coerce.number().int().positive(),
});

// POST JSON: { date, amount, accountId }. Mencatat pengeluaran di kategori budget ini, sama seperti "Pakai" di web.
export async function POST(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (!id) return fail("Budget tidak ditemukan.", 404);
  const [budget] = await db
    .select()
    .from(budgets)
    .where(and(eq(budgets.id, id), eq(budgets.userId, user.id)));
  if (!budget) return fail("Budget tidak ditemukan.", 404);

  const input = await readBody(request, spendSchema);
  if (!input || !(await ownsAll(accounts, user.id, [input.accountId]))) return fail("Periksa lagi isian pengeluaran.");

  await db
    .insert(transactions)
    .values({ ...input, userId: user.id, categoryId: budget.categoryId, toAccountId: null, note: null });
  return json({ ok: true }, 201);
}
