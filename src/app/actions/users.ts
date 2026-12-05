"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { accounts, categories, sessions, users } from "@/db/schema";
import { logAudit } from "@/lib/audit";
import type { FormState } from "@/lib/form-state";
import { DEFAULT_ACCOUNTS, DEFAULT_CATEGORIES } from "@/lib/defaults";
import { hashPassword } from "@/lib/password";
import { assignableRoles, canManage, ROLES } from "@/lib/roles";
import { requireAdmin, requireSuperadmin } from "@/lib/session";

// Lowercase, so it matches the lowercased username at login.
const userSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.]{3,32}$/, "Username 3-32 karakter: huruf, angka, titik, atau garis bawah."),
  password: z.string().min(8, "Password minimal 8 karakter.").max(128),
  role: z.enum(ROLES, { message: "Pilih role." }),
});

const passwordSchema = z.object({
  password: z.string().min(8, "Password minimal 8 karakter.").max(128),
});

// Superadmin only: admin is not a role an admin can hand out, and superadmin is never set from the UI.
const roleSchema = z.object({
  role: z.enum(["admin", "user"], { message: "Pilih role." }),
});

/**
 * Superadmin adds any role; admin adds users only (see assignableRoles). The new account gets its own
 * starter accounts and categories.
 */
export async function createUser(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const parsed = userSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!assignableRoles(me.role).includes(parsed.data.role)) return { error: "Role ini tidak bisa dipilih." };

  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.username, parsed.data.username));
  if (exists) return { error: "Username sudah dipakai." };

  const passwordHash = await hashPassword(parsed.data.password);
  await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({ username: parsed.data.username, passwordHash, role: parsed.data.role })
      .returning({ id: users.id });
    await tx.insert(accounts).values(DEFAULT_ACCOUNTS.map((a) => ({ ...a, userId: user.id })));
    await tx.insert(categories).values(DEFAULT_CATEGORIES.map((c) => ({ ...c, userId: user.id })));
  });
  await logAudit(me, "user_create", parsed.data.username, `role ${parsed.data.role}`);
  redirect("/pengaturan/pengguna?info=dibuat");
}

/** Sets a new password for a user the actor may manage, and signs that user out everywhere. */
export async function resetUserPassword(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const [target] = await db.select({ username: users.username, role: users.role }).from(users).where(eq(users.id, id));
  if (!target || id === me.id || !canManage(me.role, target.role)) {
    return { error: "Password user ini tidak bisa diubah di sini." };
  }

  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const passwordHash = await hashPassword(parsed.data.password);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash }).where(eq(users.id, id));
    await tx.delete(sessions).where(eq(sessions.userId, id));
  });
  await logAudit(me, "password_reset", target.username);
  redirect(`/pengaturan/pengguna/${id}?info=reset`);
}

/** Superadmin changes an admin or user to the other of the two. Signs that user out everywhere. */
export async function changeUserRole(id: number, _prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireSuperadmin();
  const parsed = roleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const [target] = await db.select({ username: users.username, role: users.role }).from(users).where(eq(users.id, id));
  if (!target || id === me.id || !canManage(me.role, target.role)) return { error: "Role user ini tidak bisa diubah." };

  if (target.role !== parsed.data.role) {
    await db.transaction(async (tx) => {
      await tx.update(users).set({ role: parsed.data.role }).where(eq(users.id, id));
      await tx.delete(sessions).where(eq(sessions.userId, id));
    });
    await logAudit(me, "role_change", target.username, `${target.role} -> ${parsed.data.role}`);
  }
  redirect(`/pengaturan/pengguna/${id}?info=role`);
}

/** Superadmin deletes an admin or user with all their data (accounts, transactions, budgets, bills, tags). Cannot be undone. */
export async function deleteUser(id: number): Promise<void> {
  const me = await requireSuperadmin();
  const [target] = await db.select({ username: users.username, role: users.role }).from(users).where(eq(users.id, id));
  if (!target || id === me.id || !canManage(me.role, target.role)) redirect("/pengaturan/pengguna?error=hapus");

  await logAudit(me, "user_delete", target.username, `role ${target.role}`);
  await db.delete(users).where(eq(users.id, id));
  redirect("/pengaturan/pengguna?info=dihapus");
}
