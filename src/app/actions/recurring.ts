"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { recurring } from "@/db/schema";
import { requireUser } from "@/lib/session";

const recurringSchema = z.object({
  note: z.string().trim().min(1).max(80),
  amount: z.coerce.number().int().positive(),
  accountId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
  dayOfMonth: z.coerce.number().int().min(1).max(28),
  startMonth: z.string().regex(/^\d{4}-\d{2}$/),
});

function refresh() {
  revalidatePath("/", "layout");
}

/** Only the template is saved. Transactions are created by materializeRecurring when pages load. */
export async function createRecurring(formData: FormData): Promise<void> {
  await requireUser();
  const parsed = recurringSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/pengaturan/rutin?error=isian");

  db.insert(recurring).values({ ...parsed.data, lastMonth: null }).run();
  refresh();
}

/** Changes apply from the next month. Transactions already created are not touched. */
export async function updateRecurring(id: number, formData: FormData): Promise<void> {
  await requireUser();
  const parsed = recurringSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`/pengaturan/rutin/${id}?error=isian`);

  db.update(recurring).set(parsed.data).where(eq(recurring.id, id)).run();
  refresh();
  redirect("/pengaturan/rutin");
}

/** Stops future transactions. Transactions already created are kept. */
export async function deleteRecurring(id: number): Promise<void> {
  await requireUser();
  db.delete(recurring).where(eq(recurring.id, id)).run();
  refresh();
}
