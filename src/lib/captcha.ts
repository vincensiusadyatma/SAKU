import "server-only";
import { randomBytes } from "node:crypto";
import { checkCaptcha as libCheck, createCaptcha as libCreate } from "react-next-captcha";

// Wraps react-next-captcha. The library never expires a captcha and only marks one used on success,
// so this wrapper adds both rules: every captcha lasts 5 minutes and gets exactly one attempt, right or wrong.

const TTL_MS = 5 * 60_000;
const issued = new Map<string, number>(); // hash -> expiry, for captchas not yet tried

export type CaptchaView = { image: string; hash: string; expiresIn: number };

export function issueCaptcha(): CaptchaView {
  // A random salt per captcha. The library's default salt is public, so it must not be used.
  const salt = randomBytes(16).toString("hex");
  // Capitals and digits only. Digits are listed twice so they show up often. No 0/O or 1/I/L.
  const captcha = libCreate(
    {
      size: 6,
      noise: 8,
      charPreset: "ABCDEFGHJKMNPQRSTUVWXYZ2345678923456789",
      color: true,
      background: "#f1f5f9",
    },
    salt,
  );

  const now = Date.now();
  if (issued.size > 2000) for (const [h, exp] of issued) if (exp < now) issued.delete(h);
  issued.set(captcha.hash, now + TTL_MS);

  return {
    image: `data:image/svg+xml;base64,${Buffer.from(captcha.data).toString("base64")}`,
    hash: captcha.hash,
    expiresIn: TTL_MS,
  };
}

/** True when the typed text matches the captcha. The captcha is used up either way. */
export function checkCaptcha(hash: string, text: string): boolean {
  const exp = issued.get(hash);
  issued.delete(hash);
  if (exp === undefined || Date.now() > exp) return false;
  // The captcha is capitals only, so a lowercase answer counts too.
  return libCheck(text.trim().toUpperCase(), hash).success === true;
}
