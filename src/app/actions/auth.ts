"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createSession, destroySession } from "@/lib/session";

export type AuthState = { error: string; username: string } | undefined;

const loginSchema = z.object({
  username: z.string().trim().toLowerCase(),
  password: z.string().max(128),
});

const fail = (formData: FormData, error: string): AuthState => ({
  error,
  username: String(formData.get("username") ?? ""),
});

// Checked for every username, known or not, so an unknown name still uses up attempts.
// Kept in memory: a server restart clears the counts.
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; expiresAt: number }>();

function isLocked(username: string) {
  const entry = attempts.get(username);
  if (!entry || entry.expiresAt <= Date.now()) {
    attempts.delete(username);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(username: string) {
  const now = Date.now();
  const entry = attempts.get(username);
  if (!entry || entry.expiresAt <= now) attempts.set(username, { count: 1, expiresAt: now + WINDOW_MS });
  else entry.count += 1;
}

// Verified when the username does not exist, so a wrong username takes as long as a wrong password.
const dummyHash = hashPassword("saku-dummy-password");

export async function login(_state: AuthState, formData: FormData): Promise<AuthState> {
  const invalid = "Username atau password salah.";
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(formData, invalid);

  const { username, password } = parsed.data;
  if (isLocked(username)) return fail(formData, "Terlalu banyak percobaan. Coba lagi dalam 15 menit.");

  const user = db.select().from(users).where(eq(users.username, username)).get();
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !ok) {
    recordFailure(username);
    return fail(formData, invalid);
  }

  attempts.delete(username);
  await createSession(user.id);
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
