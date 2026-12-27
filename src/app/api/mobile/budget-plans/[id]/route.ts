import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { budgetPlans } from "@/db/schema";
import { budgetPlanSchema } from "@/lib/budget-plan-input";
import { type Ctx, fail, json, parseId, readBody, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// PUT JSON: { name, amount }
export async function PUT(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  const input = await readBody(request, budgetPlanSchema);
  if (!id || !input) return fail("Periksa lagi isian budget.");

  const updated = await db
    .update(budgetPlans)
    .set(input)
    .where(and(eq(budgetPlans.id, id), eq(budgetPlans.userId, user.id)))
    .returning({ id: budgetPlans.id });
  if (updated.length === 0) return fail("Budget tidak ditemukan.", 404);
  return json({ id });
}

// Pengeluarannya tetap ada dan menjadi non-budget (ON DELETE SET NULL).
export async function DELETE(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (!id) return fail("Budget tidak ditemukan.", 404);

  await db.delete(budgetPlans).where(and(eq(budgetPlans.id, id), eq(budgetPlans.userId, user.id)));
  return json({ ok: true });
}
