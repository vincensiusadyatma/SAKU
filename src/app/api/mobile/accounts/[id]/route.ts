import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts } from "@/db/schema";
import { accountSchema } from "@/lib/account-input";
import { type Ctx, fail, json, parseId, readBody, unauthorized } from "@/lib/mobile-api";
import { accountUseCounts } from "@/lib/ledger-data";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// PUT JSON: { name, initialBalance, type }
export async function PUT(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  const input = await readBody(request, accountSchema);
  if (!id || !input) return fail("Periksa lagi isian rekening.");

  const updated = await db
    .update(accounts)
    .set(input)
    .where(and(eq(accounts.id, id), eq(accounts.userId, user.id)))
    .returning({ id: accounts.id });
  if (updated.length === 0) return fail("Rekening tidak ditemukan.", 404);
  return json({ id });
}

// Rekening yang sudah dipakai transaksi atau transaksi berulang tidak bisa dihapus.
export async function DELETE(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (!id) return fail("Rekening tidak ditemukan.", 404);
  if (((await accountUseCounts(user.id)).get(id) ?? 0) > 0) {
    return fail("Rekening ini dipakai transaksi. Hapus transaksinya dulu.", 409);
  }

  await db.delete(accounts).where(and(eq(accounts.id, id), eq(accounts.userId, user.id)));
  return json({ ok: true });
}
