import { and, eq, ne } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { categoryUseCounts } from "@/lib/ledger-data";
import { type Ctx, fail, json, parseId, readBody, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

const renameSchema = z.object({ name: z.string().trim().min(1).max(40) });

// PUT JSON: { name }. Jenis kategori tidak bisa diubah: transaksi sudah bergantung padanya.
export async function PUT(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  const input = await readBody(request, renameSchema);
  if (!id || !input) return fail("Periksa lagi isian kategori.");

  const [current] = await db
    .select({ type: categories.type })
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, user.id)));
  if (!current) return fail("Kategori tidak ditemukan.", 404);

  const [exists] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        eq(categories.name, input.name),
        eq(categories.type, current.type),
        eq(categories.userId, user.id),
        ne(categories.id, id),
      ),
    );
  if (exists) return fail("Kategori dengan nama dan jenis ini sudah ada.", 409);

  await db.update(categories).set({ name: input.name }).where(and(eq(categories.id, id), eq(categories.userId, user.id)));
  return json({ id });
}

// Kategori yang sudah dipakai transaksi, budget, atau berulang tidak bisa dihapus.
export async function DELETE(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (!id) return fail("Kategori tidak ditemukan.", 404);
  if (((await categoryUseCounts(user.id)).get(id) ?? 0) > 0) {
    return fail("Kategori ini dipakai. Hapus data yang memakainya dulu.", 409);
  }

  await db.delete(categories).where(and(eq(categories.id, id), eq(categories.userId, user.id)));
  return json({ ok: true });
}
