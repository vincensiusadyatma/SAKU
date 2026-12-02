import { ErrorView } from "@/components/error-view";

export default function NotFound() {
  return (
    <ErrorView
      code="404"
      title="Halaman tidak ditemukan"
      message="Alamat yang kamu buka tidak ada atau sudah dipindah."
    />
  );
}
