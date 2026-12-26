import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bills, transactions } from "@/db/schema";
import { type Ctx, fail, json, parseId, readBody, unauthorized } from "@/lib/mobile-api";
import { billSchema } from "@/lib/bill-input";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// PUT JSON: { title, amount, dueDate, repeatMonthly? }. Tanpa repeatMonthly: nilai lama dipakai. Tagihan yang sudah lunas: pengeluaran pembayarannya ikut berubah.
export async function PUT(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  const input = await readBody(request, billSchema);
  if (!id || !input) return fail("Periksa lagi isian tagihan.");

  const updated = await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ paymentTransactionId: bills.paymentTransactionId })
      .from(bills)
      .where(and(eq(bills.id, id), eq(bills.userId, user.id)));
    if (!current) return false;
    await tx.update(bills).set(input).where(and(eq(bills.id, id), eq(bills.userId, user.id)));
    if (current.paymentTransactionId) {
      await tx
        .update(transactions)
        .set({ amount: input.amount, note: input.title })
        .where(and(eq(transactions.id, current.paymentTransactionId), eq(transactions.userId, user.id)));
    }
    return true;
  });
  if (!updated) return fail("Tagihan tidak ditemukan.", 404);
  return json({ id });
}

export async function DELETE(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (!id) return fail("Tagihan tidak ditemukan.", 404);

  await db.delete(bills).where(and(eq(bills.id, id), eq(bills.userId, user.id)));
  return json({ ok: true });
}
