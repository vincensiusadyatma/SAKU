"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import * as z from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword } from "@/lib/password";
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

// shortcut: no login rate limit; add one before exposing the app beyond 127.0.0.1.
export async function login(_state: AuthState, formData: FormData): Promise<AuthState> {
  const invalid = "Username atau password salah.";
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(formData, invalid);

  const user = db.select().from(users).where(eq(users.username, parsed.data.username)).get();
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return fail(formData, invalid);
  }

  await createSession(user.id);
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
