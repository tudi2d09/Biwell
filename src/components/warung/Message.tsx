/** Hasil aksi server di dekat tombolnya: merah bila gagal, hijau bila berhasil. */
export function Message({ state }: { state: { error?: string; ok?: string } }) {
  if (state.error) return <p role="alert" className="kabar kabar-salah">{state.error}</p>;
  if (state.ok) return <p role="status" className="kabar kabar-ok">{state.ok}</p>;
  return null;
}
