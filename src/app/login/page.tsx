import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { issueCaptcha } from "@/lib/captcha";
import { getUser } from "@/lib/session";

export default async function LoginPage() {
  // getUser reads cookies first, which keeps this page from being prerendered.
  if (await getUser()) redirect("/");
  return <AuthForm initialCaptcha={issueCaptcha()} />;
}
