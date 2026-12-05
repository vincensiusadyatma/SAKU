import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bills, transactions } from "@/db/schema";
import { type Ctx, fail, json, parseId, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// POST: batalkan pembayaran. Tautan dilepas dulu, lalu pengeluaran pembayarannya dihapus.
export async function POST(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (!id) return fail("Tagihan tidak ditemukan.", 404);

  await db.transaction(async (tx) => {
    const [bill] = await tx
      .select({ paymentTransactionId: bills.paymentTransactionId })
      .from(bills)
      .where(and(eq(bills.id, id), eq(bills.userId, user.id)));
    await tx
      .update(bills)
      .set({ paidOn: null, paymentTransactionId: null })
      .where(and(eq(bills.id, id), eq(bills.userId, user.id)));
    if (bill?.paymentTransactionId) {
      await tx
        .delete(transactions)
        .where(and(eq(transactions.id, bill.paymentTransactionId), eq(transactions.userId, user.id)));
    }
  });
  return json({ ok: true });
}
