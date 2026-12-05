import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { categorySchema } from "@/lib/category-input";
import { fail, json, readBody, unauthorized } from "@/lib/mobile-api";
import { getUserFromBearer } from "@/lib/session";

export const dynamic = "force-dynamic";

// GET: semua kategori, pemasukan dulu lalu pengeluaran, urut nama.
export async function GET(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const list = await db
    .select({ id: categories.id, name: categories.name, type: categories.type })
    .from(categories)
    .where(eq(categories.userId, user.id))
    .orderBy(asc(categories.type), asc(categories.name));
  return json({ categories: list });
}

// POST JSON: { name, type }
export async function POST(request: Request) {
  const user = await getUserFromBearer(request);
  if (!user) return unauthorized();

  const input = await readBody(request, categorySchema);
  if (!input) return fail("Periksa lagi isian kategori.");

  const [exists] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.name, input.name), eq(categories.type, input.type), eq(categories.userId, user.id)));
  if (exists) return fail("Kategori dengan nama dan jenis ini sudah ada.", 409);

  const [row] = await db.insert(categories).values({ ...input, userId: user.id }).returning({ id: categories.id });
  return json({ id: row.id }, 201);
}
