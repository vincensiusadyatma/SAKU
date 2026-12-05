"use client";

import { useActionState, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { login, refreshCaptcha } from "@/app/actions/auth";
import type { CaptchaView } from "@/lib/captcha";
import { LoadingScreen } from "./loading-screen";
import { PocketArt } from "./pocket-art";
import { SplashArt } from "./splash-art";

function Field({
  label,
  trailing,
  ...props
}: ComponentProps<"input"> & { label: string; trailing?: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={props.name} className="text-sm font-medium text-[#1d3a31]">
        {label}
      </label>
      <div className="flex h-12 items-center rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow focus-within:border-[#007a5c] focus-within:ring-4 focus-within:ring-[#007a5c]/15">
        {/* text-base on mobile stops iOS from zooming in when an input is focused. */}
        <input
          {...props}
          id={props.name}
          required
          className="h-full min-w-0 flex-1 rounded-xl bg-transparent px-4 text-base outline-none placeholder:text-slate-400 lg:text-[15px]"
        />
        {trailing}
      </div>
    </div>
  );
}

export function AuthForm({ initialCaptcha }: { initialCaptcha: CaptchaView }) {
  const [state, action, pending] = useActionState(login, undefined);
  const [captcha, setCaptcha] = useState<CaptchaView>(initialCaptcha);
  // Countdown starts on the browser after mount, so server and client render the same first frame.
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [renewing, setRenewing] = useState(false);
  const expired = deadline !== null && now >= deadline;
  const secondsLeft = deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000));
  const [showPassword, setShowPassword] = useState(false);
  const [started, setStarted] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const passwordType = showPassword ? "text" : "password";

  // A failed login returns a fresh captcha. Each captcha shown gets its own countdown.
  useEffect(() => {
    if (state?.captcha) setCaptcha(state.captcha);
  }, [state]);
  useEffect(() => {
    setDeadline(Date.now() + captcha.expiresIn);
  }, [captcha]);
  useEffect(() => {
    if (deadline === null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [deadline]);

  async function renewCaptcha() {
    setRenewing(true);
    setCaptcha(await refreshCaptcha());
    setRenewing(false);
  }

  // Mobile: welcome screen, then the form. Desktop: one full-viewport split screen, no scroll.
  // shortcut: the browser back button does not return to the welcome screen; use a route if that matters.
  function open() {
    setStarted(true);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function back() {
    setStarted(false);
    requestAnimationFrame(() => startRef.current?.focus());
  }

  return (
    // The reference design is light only, so this screen does not follow dark mode.
    <>
      <LoadingScreen visible={pending} label="Memproses..." />
      <main className="flex h-dvh flex-col overflow-hidden bg-[#f6f9f7] font-sans text-[#10261f] scheme-light selection:bg-[#bfe9d8] lg:block lg:h-dvh lg:overflow-hidden">
        {/* Mobile welcome screen */}
        <section className={`${started ? "hidden" : "flex"} h-dvh flex-col overflow-hidden bg-[#00805f] lg:hidden`}>
          <p className="shrink-0 pt-[8dvh] text-center text-4xl font-bold tracking-tight text-white">Saku</p>
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <SplashArt className="h-[min(21rem,42dvh)] w-full" />
          </div>
          <div className="shrink-0 bg-[#d3efe4] px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6">
            <div className="mx-auto flex w-full max-w-sm flex-col gap-4">
              <p className="text-center text-sm text-[#16483a]">Catat pemasukan dan pengeluaran pribadi Anda.</p>
              <button
                ref={startRef}
                type="button"
                onClick={open}
                className="h-12 rounded-xl bg-[#007a5c] text-sm font-semibold text-white transition-colors hover:bg-[#00634a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007a5c]"
              >
                Masuk ke Saku
              </button>
            </div>
          </div>
        </section>

        <div
          className={`${started ? "flex" : "hidden"} h-dvh flex-col overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:overflow-hidden`}
        >
          <aside className="relative hidden flex-col justify-between overflow-hidden bg-linear-to-br from-[#00875f] via-[#00694f] to-[#003f2e] p-14 text-white lg:flex">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(255,255,255,0.14),transparent_45%)]" />
            <div className="relative flex items-center gap-3">
              <PocketArt className="h-10 w-auto" />
              <span className="text-xl font-semibold tracking-tight">Saku</span>
            </div>
            <div className="relative flex min-h-0 flex-1 items-center justify-center py-8">
              <SplashArt className="h-[min(62dvh,32rem)] w-full max-w-xl" />
            </div>
          </aside>

          <div className="relative flex min-h-0 flex-1 flex-col justify-start overflow-y-auto bg-[#f6f9f7] pt-12 pb-4 lg:flex-none lg:flex-1 lg:justify-center lg:p-10">
            <button
              type="button"
              onClick={back}
              aria-label="Kembali"
              className="absolute left-3 top-3 flex size-11 items-center justify-center rounded-full text-[#10261f] hover:bg-[#e2eee9] focus-visible:outline-2 focus-visible:outline-[#007a5c] lg:hidden"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-6"
              >
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <div className="mx-auto w-full max-w-sm px-6 py-4 lg:px-0 lg:py-0">
              <p className="text-center text-3xl font-bold tracking-tight text-[#007a5c] lg:hidden">Saku</p>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="mt-4 text-center text-xl font-semibold tracking-tight outline-none lg:mt-0 lg:text-left lg:text-3xl"
              >
                Masuk ke Saku
              </h1>
              <p className="mt-2 hidden text-sm text-slate-600 lg:block">
                Masukkan username dan password untuk melanjutkan.
              </p>

              <form action={action} className="mt-5 flex flex-col gap-3 lg:mt-10 lg:gap-5">
                <Field
                  label="Username"
                  name="username"
                  placeholder="Masukkan username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  defaultValue={state?.username}
                />
                <Field
                  label="Password"
                  name="password"
                  type={passwordType}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  maxLength={128}
                  trailing={
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="Tampilkan password"
                      aria-pressed={showPassword}
                      className="mr-1 flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#007a5c]"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="size-5"
                      >
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                        {showPassword && <path d="M4 4l16 16" />}
                      </svg>
                    </button>
                  }
                />
                <div className="flex flex-col gap-2 text-sm font-medium text-slate-700">
                  <div className="flex items-center justify-between gap-3">
                    <span>Kode captcha</span>
                    <span
                      role="timer"
                      className={`text-xs font-semibold tabular-nums ${expired ? "text-red-700" : "text-slate-500"}`}
                    >
                      {deadline === null ? "" : expired ? "Kedaluwarsa" : `Berlaku ${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, "0")}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {/* Data URI from the server, so next/image does not apply. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={captcha.image} alt="Kode captcha" width={200} height={70} className="h-14 w-auto shrink-0 rounded-xl" />
                    <button
                      type="button"
                      onClick={renewCaptcha}
                      disabled={renewing}
                      aria-label="Ganti kode captcha"
                      title="Ganti kode"
                      className="flex size-10 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#007a5c] disabled:opacity-50"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`size-5 ${renewing ? "animate-spin" : ""}`}>
                        <path d="M21 12a9 9 0 1 1-2.6-6.4" />
                        <path d="M21 4v5h-5" />
                      </svg>
                    </button>
                  </div>
                  <input type="hidden" name="captchaHash" value={captcha.hash} />
                  <input
                    name="captchaText"
                    required
                    disabled={expired}
                    maxLength={6}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    placeholder="Ketik kode di gambar"
                    aria-label="Ketik kode captcha"
                    className="h-12 rounded-xl border border-slate-200 bg-white px-4 font-normal uppercase tracking-[0.3em] placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-[#007a5c] disabled:bg-slate-100 disabled:text-slate-400"
                  />
                  {expired && <p className="text-xs font-normal text-red-700">Kode sudah kedaluwarsa. Tekan ikon putar untuk kode baru.</p>}
                </div>
                {state?.error && (
                  <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                    {state.error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={pending || expired}
                  className="mt-2 h-12 rounded-xl bg-[#007a5c] text-sm font-semibold text-white shadow-lg shadow-[#007a5c]/25 transition-colors hover:bg-[#00634a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007a5c] disabled:cursor-wait disabled:opacity-60"
                >
                  {pending ? "Memproses..." : "Masuk"}
                </button>
              </form>
              <p className="mt-10 hidden text-center text-xs text-slate-500 lg:block">
                Data keuangan disimpan di perangkat ini.
              </p>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
