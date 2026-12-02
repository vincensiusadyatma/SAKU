"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { accounts } from "@/db/schema";
import { ACCOUNT_TYPES } from "@/lib/account-type";
import type { FormState } from "@/lib/form-state";
import { accountUseCounts } from "@/lib/ledger-data";
import { requireUser } from "@/lib/session";

const accountSchema = z.object({
  name: z.string().trim().min(1).max(50),
  initialBalance: z.coerce.number().int().nonnegative(),
  type: z.enum(ACCOUNT_TYPES),
});

const invalid: FormState = { error: "Periksa lagi isian rekening." };

function refresh() {
  revalidatePath("/", "layout");
}

export async function createAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const parsed = accountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid;

  db.insert(accounts).values(parsed.data).run();
  refresh();
  redirect("/rekening");
}

export async function updateAccount(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const parsed = accountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid;

  db.update(accounts).set(parsed.data).where(eq(accounts.id, id)).run();
  refresh();
  redirect("/rekening");
}

export async function deleteAccount(id: number): Promise<void> {
  await requireUser();
  if ((accountUseCounts().get(id) ?? 0) > 0) redirect("/rekening?error=dipakai");

  db.delete(accounts).where(eq(accounts.id, id)).run();
  refresh();
}
