import { and, eq, isNull, TransactionRollbackError } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { accounts, bills, categories, transactions } from "@/db/schema";
import { type Ctx, fail, json, parseId, readBody, unauthorized } from "@/lib/mobile-api";
import { ownsAll } from "@/lib/ownership";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

const paySchema = z.object({
  date: z.iso.date(),
  accountId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
});

// POST JSON: { date, accountId, categoryId }. Tandai lunas dan catat pengeluarannya dalam satu transaksi database.
export async function POST(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (!id) return fail("Tagihan tidak ditemukan.", 404);
  const [bill] = await db
    .select()
    .from(bills)
    .where(and(eq(bills.id, id), eq(bills.userId, user.id)));
  if (!bill) return fail("Tagihan tidak ditemukan.", 404);
  if (bill.paidOn !== null) return fail("Tagihan ini sudah lunas.", 409);

  const input = await readBody(request, paySchema);
  if (!input) return fail("Pilih tanggal, rekening, dan kategori pengeluaran.");

  const [category] = await db
    .select({ type: categories.type })
    .from(categories)
    .where(and(eq(categories.id, input.categoryId), eq(categories.userId, user.id)));
  if (category?.type !== "expense") return fail("Kategori pembayaran harus jenis pengeluaran.");
  if (!(await ownsAll(accounts, user.id, [input.accountId]))) return fail("Pilih tanggal, rekening, dan kategori pengeluaran.");

  try {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(transactions)
        .values({
          userId: user.id,
          date: input.date,
          amount: bill.amount,
          accountId: input.accountId,
          categoryId: input.categoryId,
          toAccountId: null,
          note: bill.title,
        })
        .returning({ id: transactions.id });
      // Hanya tagihan yang belum lunas yang ditautkan. Dua kiriman bersamaan: yang kedua di-rollback.
      const linked = await tx
        .update(bills)
        .set({ paidOn: input.date, paymentTransactionId: row.id })
        .where(and(eq(bills.id, id), eq(bills.userId, user.id), isNull(bills.paidOn)))
        .returning({ id: bills.id });
      if (linked.length === 0) tx.rollback();
    });
  } catch (err) {
    if (err instanceof TransactionRollbackError) return fail("Tagihan ini sudah lunas.", 409);
    throw err;
  }
  return json({ ok: true });
}
