"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { accounts } from "@/db/schema";
import { ACCOUNT_TYPES } from "@/lib/account-type";
import type { FormState } from "@/lib/form-state";
import { MAX_AMOUNT } from "@/lib/limits";
import { accountUseCounts } from "@/lib/ledger-data";
import { requireUser } from "@/lib/session";

const accountSchema = z.object({
  name: z.string().trim().min(1).max(50),
  initialBalance: z.coerce.number().int().nonnegative().max(MAX_AMOUNT),
  type: z.enum(ACCOUNT_TYPES),
});

const invalid: FormState = { error: "Periksa lagi isian rekening." };

function refresh() {
  revalidatePath("/", "layout");
}

export async function createAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = accountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid;

  await db.insert(accounts).values({ ...parsed.data, userId: user.id });
  refresh();
  redirect("/rekening");
}

export async function updateAccount(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = accountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid;

  await db.update(accounts).set(parsed.data).where(and(eq(accounts.id, id), eq(accounts.userId, user.id)));
  refresh();
  redirect("/rekening");
}

export async function deleteAccount(id: number): Promise<void> {
  const user = await requireUser();
  if (((await accountUseCounts(user.id)).get(id) ?? 0) > 0) redirect("/rekening?error=dipakai");

  await db.delete(accounts).where(and(eq(accounts.id, id), eq(accounts.userId, user.id)));
  refresh();
}
