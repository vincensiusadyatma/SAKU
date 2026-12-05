import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { budgets } from "@/db/schema";
import { MAX_AMOUNT } from "@/lib/limits";
import { type Ctx, fail, json, parseId, readBody, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

const limitSchema = z.object({ limitAmount: z.coerce.number().int().positive().max(MAX_AMOUNT) });

// PUT JSON: { limitAmount }
export async function PUT(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  const input = await readBody(request, limitSchema);
  if (!id || !input) return fail("Periksa lagi isian budget.");

  const updated = await db
    .update(budgets)
    .set(input)
    .where(and(eq(budgets.id, id), eq(budgets.userId, user.id)))
    .returning({ id: budgets.id });
  if (updated.length === 0) return fail("Budget tidak ditemukan.", 404);
  return json({ id });
}

export async function DELETE(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (!id) return fail("Budget tidak ditemukan.", 404);

  await db.delete(budgets).where(and(eq(budgets.id, id), eq(budgets.userId, user.id)));
  return json({ ok: true });
}
