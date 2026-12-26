import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts, bills, categories } from "@/db/schema";
import { paySchema } from "@/lib/bill-input";
import { recordBillPayment } from "@/lib/bill-pay";
import { type Ctx, fail, json, parseId, readBody, unauthorized } from "@/lib/mobile-api";
import { ownsAll } from "@/lib/ownership";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// POST JSON: { date, accountId, categoryId }. Tandai lunas dan catat pengeluarannya dalam satu transaksi database.
// Tagihan bulanan (repeatMonthly) otomatis dibuatkan tagihan bulan berikutnya.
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

  if (!(await recordBillPayment(user.id, bill, input))) return fail("Tagihan ini sudah lunas.", 409);
  return json({ ok: true });
}
