"use client";

// Replaces the root layout when it fails, so it cannot use globals.css or ErrorView. Styles are inline.
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="id">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          padding: 24,
          textAlign: "center",
          background: "#f6f9f7",
          color: "#10261f",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "#007a5c" }}>500</p>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 600 }}>Terjadi kesalahan</h1>
        <p style={{ margin: 0, maxWidth: 360, fontSize: 14, color: "#64748b" }}>
          Maaf, aplikasi gagal dimuat. Coba lagi beberapa saat lagi.
        </p>
        {error.digest && <p style={{ margin: 0, fontSize: 12, color: "#94a3b8" }}>Kode galat: {error.digest}</p>}
        <button
          type="button"
          onClick={() => retry()}
          style={{
            height: 44,
            padding: "0 20px",
            borderRadius: 12,
            border: "1px solid #e2e8f0",
            background: "#ffffff",
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Coba lagi
        </button>
      </body>
    </html>
  );
}
