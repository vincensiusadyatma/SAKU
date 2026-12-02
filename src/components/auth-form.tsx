"use client";

import { useActionState, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { login } from "@/app/actions/auth";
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

export function AuthForm() {
  const [state, action, pending] = useActionState(login, undefined);
  const [showPassword, setShowPassword] = useState(false);
  const [started, setStarted] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const passwordType = showPassword ? "text" : "password";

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

          <div className="relative flex min-h-0 flex-1 flex-col justify-start bg-[#f6f9f7] pt-16 pb-8 lg:flex-none lg:flex-1 lg:justify-center lg:p-10">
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
            <div className="mx-auto w-full max-w-sm px-6 py-8 lg:px-0 lg:py-0">
              <p className="text-center text-3xl font-bold tracking-tight text-[#007a5c] lg:hidden">Saku</p>
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="mt-6 text-center text-xl font-semibold tracking-tight outline-none lg:mt-0 lg:text-left lg:text-3xl"
              >
                Masuk ke Saku
              </h1>
              <p className="mt-2 hidden text-sm text-slate-600 lg:block">
                Masukkan username dan password untuk melanjutkan.
              </p>

              <form action={action} className="mt-8 flex flex-col gap-5 lg:mt-10">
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
                {state?.error && (
                  <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                    {state.error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={pending}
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
