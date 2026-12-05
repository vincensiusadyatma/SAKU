import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { recurring } from "@/db/schema";
import { ownsRecurringRefs } from "@/lib/recurring";
import { recurringSchema } from "@/lib/recurring-input";
import { type Ctx, fail, json, parseId, readBody, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// PUT JSON: sama seperti POST. Perubahan berlaku mulai bulan berikutnya; transaksi yang sudah dibuat tidak berubah.
export async function PUT(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  const input = await readBody(request, recurringSchema);
  if (!id || !input || !(await ownsRecurringRefs(user.id, input))) return fail("Periksa lagi isian transaksi berulang.");

  const updated = await db
    .update(recurring)
    .set(input)
    .where(and(eq(recurring.id, id), eq(recurring.userId, user.id)))
    .returning({ id: recurring.id });
  if (updated.length === 0) return fail("Transaksi berulang tidak ditemukan.", 404);
  return json({ id });
}

// Menghentikan transaksi berikutnya. Yang sudah dibuat tetap ada.
export async function DELETE(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (!id) return fail("Transaksi berulang tidak ditemukan.", 404);

  await db.delete(recurring).where(and(eq(recurring.id, id), eq(recurring.userId, user.id)));
  return json({ ok: true });
}
