import "server-only";
import { and, eq, gt, lte, sql } from "drizzle-orm";
import * as z from "zod";
import { db } from "@/db";
import { loginAttempts, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/password";

// Dipakai web (server action) dan mobile (API route). Satu aturan login untuk keduanya.

export const INVALID_LOGIN = "Username atau password salah.";
export const LOCKED = "Terlalu banyak percobaan. Coba lagi dalam 15 menit.";

// Mobile: hanya username dan password. Pembatasan percobaan (isLocked) tetap berlaku.
export const credentialsSchema = z.object({
  username: z.string().trim().toLowerCase(),
  password: z.string().max(128),
});
// Web: form juga membawa captcha, yang dicek di server action sebelum checkLogin.
export const loginSchema = credentialsSchema.extend({
  captchaHash: z.string().max(200),
  captchaText: z.string().max(10),
});
export type Credentials = z.infer<typeof credentialsSchema>;

export type LoginOutcome = { ok: true; user: { id: number; username: string } } | { ok: false; error: string };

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

export async function checkLogin(input: Credentials): Promise<LoginOutcome> {
  const { username, password } = input;
  if (await isLocked(username)) return { ok: false, error: LOCKED };

  const [user] = await db.select().from(users).where(eq(users.username, username));
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !ok) {
    await recordFailure(username);
    return { ok: false, error: INVALID_LOGIN };
  }

  await db.delete(loginAttempts).where(eq(loginAttempts.username, username));
  return { ok: true, user: { id: user.id, username: user.username } };
}
