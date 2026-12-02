import { PocketArt } from "./pocket-art";

/**
 * Full-screen loading state. Fades in on mount and fades out when `visible` turns false,
 * so keep it mounted and toggle `visible` instead of unmounting it.
 * Motion is skipped when the user prefers reduced motion.
 */
export function LoadingScreen({ label = "Memuat...", visible = true }: { label?: string; visible?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-8 bg-[#00805f] font-sans text-white transition-[opacity,visibility] duration-500 ease-in-out ${
        visible ? "opacity-100 motion-safe:animate-[fade-in_500ms_ease-in-out]" : "pointer-events-none invisible opacity-0"
      }`}
    >
      <PocketArt className="h-36 w-auto motion-safe:animate-pulse" />
      <p className="text-3xl font-bold tracking-tight">Saku</p>
      <div className="flex items-center gap-2" aria-hidden="true">
        {[0, 150, 300].map((delay) => (
          <span
            key={delay}
            style={{ animationDelay: `${delay}ms` }}
            className="size-2.5 rounded-full bg-[#f4c453] motion-safe:animate-bounce"
          />
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}
