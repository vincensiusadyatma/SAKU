"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { categories } from "@/db/schema";
import type { FormState } from "@/lib/form-state";
import { categoryUseCounts } from "@/lib/ledger-data";
import { requireUser } from "@/lib/session";

const categorySchema = z.object({
  name: z.string().trim().min(1).max(40),
  type: z.enum(["income", "expense"]),
});

const invalid: FormState = { error: "Periksa lagi isian kategori." };
const duplicate: FormState = { error: "Kategori dengan nama dan jenis ini sudah ada." };

function refresh() {
  revalidatePath("/", "layout");
}

export async function createCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid;

  const [exists] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        eq(categories.name, parsed.data.name),
        eq(categories.type, parsed.data.type),
        eq(categories.userId, user.id),
      ),
    );
  if (exists) return duplicate;

  await db.insert(categories).values({ ...parsed.data, userId: user.id });
  refresh();
  redirect("/kategori");
}

/** The type is fixed after creation: transactions already depend on it. */
export async function updateCategory(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = categorySchema.pick({ name: true }).safeParse(Object.fromEntries(formData));
  const [current] = await db
    .select({ type: categories.type })
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, user.id)));
  if (!parsed.success || !current) return invalid;

  const [exists] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        eq(categories.name, parsed.data.name),
        eq(categories.type, current.type),
        eq(categories.userId, user.id),
        ne(categories.id, id),
      ),
    );
  if (exists) return duplicate;

  await db
    .update(categories)
    .set({ name: parsed.data.name })
    .where(and(eq(categories.id, id), eq(categories.userId, user.id)));
  refresh();
  redirect("/kategori");
}

export async function deleteCategory(id: number): Promise<void> {
  const user = await requireUser();
  if (((await categoryUseCounts(user.id)).get(id) ?? 0) > 0) redirect("/kategori?error=dipakai");

  await db.delete(categories).where(and(eq(categories.id, id), eq(categories.userId, user.id)));
  refresh();
}
