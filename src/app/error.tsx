"use client";

import { ErrorView } from "@/components/error-view";

// Catches errors in pages below the root layout. Only the digest is shown, never the raw message.
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <ErrorView
      code="500"
      title="Terjadi kesalahan"
      message="Maaf, halaman ini gagal dimuat. Coba lagi beberapa saat lagi."
      digest={error.digest}
      onRetry={retry}
    />
  );
}
