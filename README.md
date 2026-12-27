# Saku

Aplikasi keuangan pribadi (Next.js 16, React 19, Drizzle ORM, PostgreSQL/Supabase, Tailwind CSS 4).

## Fitur

- **Dashboard**: saldo total, pemasukan/pengeluaran bulan ini dibanding periode yang sama bulan lalu,
  rata-rata harian dan proyeksi akhir bulan, selisih dan persen yang tersisa, arus kas 6 bulan,
  pengeluaran per kategori, budget, tagihan mendatang, catatan otomatis, dan transaksi berulang bulan ini.
- **Transaksi**: pemasukan, pengeluaran, transfer, tag. Filter tanggal, jenis, rekening (mutasi), kategori, tag,
  dan pencarian. Export CSV.
- **Tagihan**: jatuh tempo, pengingat, tandai lunas (otomatis jadi pengeluaran). Tagihan bulanan membuat
  tagihan bulan berikutnya setelah dibayar.
- **Budget** per kategori per bulan: sisa, laju harian, peringatan di 80% dan saat lewat batas, salin dari bulan lalu.
- **Budget tujuan**: budget bernama (misal "Main ke Surabaya"), berkurang saat dipilih sebagai sumber pengeluaran.
- **Laporan** per periode (preset atau rentang bebas), dibanding periode sebelumnya, rincian kategori,
  pengeluaran terbesar, export CSV.
- **Pengaturan**: rekening, kategori, tag, transaksi berulang, backup SQL/CSV, mode gelap, notifikasi,
  pengguna dan password.
- **API mobile** di `src/app/api/mobile/*` (Bearer token).

## Menjalankan

1. Buat `.env` berisi `DATABASE_URL=...` (connection string PostgreSQL/Supabase).
2. `npm install`
3. `npm run db:migrate` untuk membuat atau memperbarui tabel.
4. `npm run db:seed` untuk membuat user admin pertama.
5. `npm run dev`, lalu buka http://127.0.0.1:3000

## Skrip

| Skrip | Fungsi |
| --- | --- |
| `npm run dev` / `build` / `start` | Server pengembangan, build, produksi |
| `npm run db:generate` | Buat migration dari perubahan `src/db/schema.ts` |
| `npm run db:migrate` | Jalankan migration ke database |
| `npm run db:seed` | Buat user admin |
| `npm run db:seed-finance` / `db:seed-categories` | Data contoh |
| `npm run db:reset` | Kosongkan database |

## Struktur

- `src/app`: halaman (App Router), server actions di `src/app/actions`, API mobile di `src/app/api/mobile`.
- `src/components`: komponen UI. `finance-ui.tsx` berisi komponen bersama (PageHeader, CardHeader, Meter, ikon).
- `src/lib`: logika (ledger, insight, tagihan, transaksi berulang, sesi).
- `src/db/schema.ts`: skema database. Migration ada di `drizzle/`.

## Tema

Warna memakai token semantik di `src/app/globals.css` (`bg-surface`, `text-muted`, `bg-brand`, `text-accent`,
`text-negative`, dll.). Mode gelap hanya mengganti nilai variabelnya. Pakai token ini untuk komponen baru,
bukan warna hex, supaya mode gelap ikut benar.
