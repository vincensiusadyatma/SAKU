"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { accounts, categories, recurring } from "@/db/schema";
import { MAX_AMOUNT } from "@/lib/limits";
import { ownsAll } from "@/lib/ownership";
import { requireUser } from "@/lib/session";

const recurringSchema = z.object({
  note: z.string().trim().min(1).max(80),
  amount: z.coerce.number().int().positive().max(MAX_AMOUNT),
  accountId: z.coerce.number().int().positive(),
  categoryId: z.coerce.number().int().positive(),
  dayOfMonth: z.coerce.number().int().min(1).max(28),
  startMonth: z.string().regex(/^\d{4}-\d{2}$/),
});

function refresh() {
  revalidatePath("/", "layout");
}

/** True when the account and category both belong to this user. */
async function ownsRefs(userId: number, v: z.infer<typeof recurringSchema>) {
  return (
    (await ownsAll(accounts, userId, [v.accountId])) && (await ownsAll(categories, userId, [v.categoryId]))
  );
}

/** Only the template is saved. Transactions are created by materializeRecurring when pages load. */
export async function createRecurring(formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = recurringSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !(await ownsRefs(user.id, parsed.data))) redirect("/pengaturan/rutin?error=isian");

  await db.insert(recurring).values({ ...parsed.data, userId: user.id, lastMonth: null });
  refresh();
}

/** Changes apply from the next month. Transactions already created are not touched. */
export async function updateRecurring(id: number, formData: FormData): Promise<void> {
  const user = await requireUser();
  const parsed = recurringSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success || !(await ownsRefs(user.id, parsed.data))) redirect(`/pengaturan/rutin/${id}?error=isian`);

  await db.update(recurring).set(parsed.data).where(and(eq(recurring.id, id), eq(recurring.userId, user.id)));
  refresh();
  redirect("/pengaturan/rutin");
}

/** Stops future transactions. Transactions already created are kept. */
export async function deleteRecurring(id: number): Promise<void> {
  const user = await requireUser();
  await db.delete(recurring).where(and(eq(recurring.id, id), eq(recurring.userId, user.id)));
  refresh();
}
