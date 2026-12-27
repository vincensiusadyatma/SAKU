"use server";

import { sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { accounts, categories, users } from "@/db/schema";
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from "@/lib/defaults";
import type { FormState } from "@/lib/form-state";
import { hashPassword } from "@/lib/password";
import { createSession, requireSuperadmin } from "@/lib/session";

const resetSchema = z.object({
  confirm: z.literal("RESET", { message: "Ketik RESET (huruf besar) untuk konfirmasi." }),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.]{3,32}$/, "Username 3-32 karakter: huruf, angka, titik, atau garis bawah."),
  password: z.string().min(8, "Password minimal 8 karakter.").max(128),
});

/**
 * Empties the whole database: every user, session, and piece of data. Then creates one new superadmin
 * with the username and password from the form, and signs that superadmin in. Cannot be undone.
 */
export async function resetApp(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperadmin();
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const passwordHash = await hashPassword(parsed.data.password);
  const newId = await db.transaction(async (tx) => {
    await tx.execute(sql`truncate table
      login_attempts, audit_log, transaction_tags, tags, bills, budgets, transactions, budget_plans, recurring,
      categories, accounts, sessions, users
      restart identity cascade`);
    const [created] = await tx
      .insert(users)
      .values({ username: parsed.data.username, passwordHash, role: "superadmin" })
      .returning({ id: users.id });
    // Same starter data as a new user from Pengguna, so the app is usable right after the reset.
    await tx.insert(accounts).values(DEFAULT_ACCOUNTS.map((a) => ({ ...a, userId: created.id })));
    await tx.insert(categories).values(DEFAULT_CATEGORIES.map((c) => ({ ...c, userId: created.id })));
    return created.id;
  });

  await createSession(newId);
  redirect("/");
}
