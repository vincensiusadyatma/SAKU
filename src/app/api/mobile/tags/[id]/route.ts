import { and, eq, ne } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { tags } from "@/db/schema";
import { type Ctx, fail, json, parseId, readBody, unauthorized } from "@/lib/mobile-api";
import { parseTags } from "@/lib/tags";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

const renameSchema = z.object({ name: z.string().max(200) });

// PUT JSON: { name }. Mengganti nama berlaku di semua transaksi yang memakai tag ini.
export async function PUT(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  const input = await readBody(request, renameSchema);
  const names = input ? parseTags(input.name) : [];
  if (!id || names.length !== 1) return fail("Isi satu nama tag saja, tanpa koma.");
  const name = names[0];

  const [taken] = await db
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.name, name), eq(tags.userId, user.id), ne(tags.id, id)));
  if (taken) return fail("Sudah ada tag dengan nama itu.", 409);

  const updated = await db
    .update(tags)
    .set({ name })
    .where(and(eq(tags.id, id), eq(tags.userId, user.id)))
    .returning({ id: tags.id });
  if (updated.length === 0) return fail("Tag tidak ditemukan.", 404);
  return json({ id });
}

// Menghapus tag. Transaksinya tetap ada, hanya tag-nya yang lepas.
export async function DELETE(request: Request, { params }: Ctx) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const id = parseId((await params).id);
  if (!id) return fail("Tag tidak ditemukan.", 404);

  await db.delete(tags).where(and(eq(tags.id, id), eq(tags.userId, user.id)));
  return json({ ok: true });
}
