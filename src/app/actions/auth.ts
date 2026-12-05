"use server";

import { and, eq, gt, lte, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { loginAttempts, users } from "@/db/schema";
import { checkCaptcha, issueCaptcha, type CaptchaView } from "@/lib/captcha";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createSession, destroySession } from "@/lib/session";

// A failed attempt returns a new captcha, because the old one is used up.
export type AuthState = { error: string; username: string; captcha: CaptchaView } | undefined;

const loginSchema = z.object({
  username: z.string().trim().toLowerCase(),
  password: z.string().max(128),
  captchaHash: z.string().max(200),
  captchaText: z.string().max(10),
});

const fail = (formData: FormData, error: string): AuthState => ({
  error,
  username: String(formData.get("username") ?? ""),
  captcha: issueCaptcha(),
});

// Checked for every username, known or not, so an unknown name still uses up attempts.
// Counted in the database, so a server restart does not clear them. The clock is the database's (now()).
const MAX_FAILURES = 5;
const WINDOW = sql`now() + interval '15 minutes'`;

async function isLocked(username: string) {
  const [row] = await db
    .select({ count: loginAttempts.count })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.username, username), gt(loginAttempts.expiresAt, sql`now()`)));
  return (row?.count ?? 0) >= MAX_FAILURES;
}

async function recordFailure(username: string) {
  // Drops old rows, so the table does not grow with every name ever tried.
  await db.delete(loginAttempts).where(lte(loginAttempts.expiresAt, sql`now()`));
  await db
    .insert(loginAttempts)
    .values({ username, count: 1, expiresAt: WINDOW })
    .onConflictDoUpdate({
      target: loginAttempts.username,
      set: {
        count: sql`case when ${loginAttempts.expiresAt} > now() then ${loginAttempts.count} + 1 else 1 end`,
        expiresAt: sql`case when ${loginAttempts.expiresAt} > now() then ${loginAttempts.expiresAt} else ${WINDOW} end`,
      },
    });
}

// Verified when the username does not exist, so a wrong username takes as long as a wrong password.
const dummyHash = hashPassword("saku-dummy-password");

export async function login(_state: AuthState, formData: FormData): Promise<AuthState> {
  const invalid = "Username atau password salah.";
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(formData, invalid);

  const { username, password, captchaHash, captchaText } = parsed.data;
  if (!checkCaptcha(captchaHash, captchaText)) return fail(formData, "Kode captcha salah atau sudah kedaluwarsa.");
  if (await isLocked(username)) return fail(formData, "Terlalu banyak percobaan. Coba lagi dalam 15 menit.");

  const [user] = await db.select().from(users).where(eq(users.username, username));
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !ok) {
    await recordFailure(username);
    return fail(formData, invalid);
  }

  await db.delete(loginAttempts).where(eq(loginAttempts.username, username));
  await createSession(user.id);
  redirect("/");
}

/** New captcha for the login form, when the old one expired or is hard to read. */
export async function refreshCaptcha(): Promise<CaptchaView> {
  return issueCaptcha();
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
