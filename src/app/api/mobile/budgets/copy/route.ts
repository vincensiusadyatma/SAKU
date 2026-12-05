import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { budgets } from "@/db/schema";
import { shiftMonth } from "@/lib/ledger";
import { fail, json, readBody, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

const copySchema = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) });

// POST JSON: { month }. Salin batas bulan lalu ke bulan itu. Kategori yang sudah punya batas dilewati.
export async function POST(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const input = await readBody(request, copySchema);
  if (!input) return fail("Periksa lagi isian budget.");
  const target = input.month;
  const source = shiftMonth(target, -1);

  const copied = await db.transaction(async (tx) => {
    const taken = new Set(
      (
        await tx
          .select({ categoryId: budgets.categoryId })
          .from(budgets)
          .where(and(eq(budgets.month, target), eq(budgets.userId, user.id)))
      ).map((r) => r.categoryId),
    );
    const rows = (await tx.select().from(budgets).where(and(eq(budgets.month, source), eq(budgets.userId, user.id))))
      .filter((b) => !taken.has(b.categoryId))
      .map((b) => ({ userId: user.id, categoryId: b.categoryId, month: target, limitAmount: b.limitAmount }));
    if (rows.length > 0) await tx.insert(budgets).values(rows);
    return rows.length;
  });
  return json({ copied });
}
