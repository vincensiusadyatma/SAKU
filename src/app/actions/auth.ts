"use server";

import { redirect } from "next/navigation";
import { checkCaptcha, issueCaptcha, type CaptchaView } from "@/lib/captcha";
import { checkLogin, loginSchema, INVALID_LOGIN } from "@/lib/login";
import { createSession, destroySession } from "@/lib/session";

// A failed attempt returns a new captcha, because the old one is used up.
export type AuthState = { error: string; username: string; captcha: CaptchaView } | undefined;

const fail = (formData: FormData, error: string): AuthState => ({
  error,
  username: String(formData.get("username") ?? ""),
  captcha: issueCaptcha(),
});

export async function login(_state: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(formData, INVALID_LOGIN);

  if (!checkCaptcha(parsed.data.captchaHash, parsed.data.captchaText)) {
    return fail(formData, "Kode captcha salah atau sudah kedaluwarsa.");
  }
  const outcome = await checkLogin(parsed.data);
  if (!outcome.ok) return fail(formData, outcome.error);

  await createSession(outcome.user.id);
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
