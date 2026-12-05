"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { tags } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { parseTags } from "@/lib/tags";

/** Renames a tag. Every transaction that uses it shows the new name. */
export async function renameTag(id: number, formData: FormData): Promise<void> {
  const user = await requireUser();
  const names = parseTags(String(formData.get("name") ?? ""));
  if (names.length !== 1) redirect("/pengaturan/tag?error=isian");
  const name = names[0];

  const [taken] = await db
    .select({ id: tags.id })
    .from(tags)
    .where(and(eq(tags.name, name), eq(tags.userId, user.id)));
  if (taken && taken.id !== id) redirect("/pengaturan/tag?error=ada");

  await db.update(tags).set({ name }).where(and(eq(tags.id, id), eq(tags.userId, user.id)));
  revalidatePath("/", "layout");
}

/** Deletes a tag. Its links to transactions are removed by the cascade; the transactions stay. */
export async function deleteTag(id: number): Promise<void> {
  const user = await requireUser();
  await db.delete(tags).where(and(eq(tags.id, id), eq(tags.userId, user.id)));
  revalidatePath("/", "layout");
}
