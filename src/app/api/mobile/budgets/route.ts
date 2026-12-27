import { and, asc, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { budgets, categories } from "@/db/schema";
import { todayIso } from "@/lib/dates";
import { monthLabel, shiftMonth } from "@/lib/ledger";
import { loadBudgetPlans } from "@/lib/ledger-data";
import { spentInMonth } from "@/lib/ledger-sql";
import { MAX_AMOUNT } from "@/lib/limits";
import { fail, json, readBody, unauthorized } from "@/lib/mobile-api";
import { materializeRecurring } from "@/lib/recurring";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const createSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  month: z.string().regex(MONTH),
  limitAmount: z.coerce.number().int().positive().max(MAX_AMOUNT),
});

// GET ?month=YYYY-MM: batas bulan itu, pengeluaran terpakai, kategori yang belum punya batas, dan jumlah batas bulan lalu.
// plans: budget tujuan, tidak terikat bulan. Ikut di sini supaya tab Budget cukup satu permintaan.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const today = todayIso();
  const requested = new URL(request.url).searchParams.get("month") ?? "";
  const month = MONTH.test(requested) ? requested : today.slice(0, 7);

  await materializeRecurring(user.id, today);
  const [rows, spent, expenseCategories, prevRows, plans] = await Promise.all([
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
    db
      .select({ id: budgets.id })
      .from(budgets)
      .where(and(eq(budgets.month, shiftMonth(month, -1)), eq(budgets.userId, user.id))),
    loadBudgetPlans(user.id),
  ]);
  const used = new Set(rows.map((b) => b.categoryId));
  const available = expenseCategories.filter((c) => !used.has(c.id));
  const prevCount = prevRows.length;

  return json({
    month,
    monthLabel: monthLabel(month, "long"),
    budgets: rows.map((b) => ({ ...b, spent: spent.get(b.categoryId) ?? 0 })),
    available,
    prevCount,
    plans,
  });
}

// POST JSON: { categoryId, month, limitAmount }
export async function POST(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const input = await readBody(request, createSchema);
  if (!input) return fail("Periksa lagi isian budget.");

  const [category] = await db
    .select({ type: categories.type })
    .from(categories)
    .where(and(eq(categories.id, input.categoryId), eq(categories.userId, user.id)));
  if (category?.type !== "expense") return fail("Budget hanya bisa untuk kategori pengeluaran.");

  const [exists] = await db
    .select({ id: budgets.id })
    .from(budgets)
    .where(
      and(eq(budgets.categoryId, input.categoryId), eq(budgets.month, input.month), eq(budgets.userId, user.id)),
    );
  if (exists) return fail("Kategori ini sudah punya budget di bulan tersebut.", 409);

  const [row] = await db.insert(budgets).values({ ...input, userId: user.id }).returning({ id: budgets.id });
  return json({ id: row.id }, 201);
}
