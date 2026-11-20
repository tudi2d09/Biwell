"use client";

import { useActionState } from "react";
import { removeMenu } from "@/app/warung/(panel)/menu/actions";

/** Tombol hapus menu dengan konfirmasi. Riwayat pesanan & laporan tetap menyimpan nama menu. */
export function DeleteMenuButton({ id, name }: { id: number; name: string }) {
  const [state, action, pending] = useActionState(removeMenu, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`Hapus menu ${name}? Menu hilang dari daftar pembeli. Riwayat pesanan dan laporan tetap menyimpan namanya.`)) e.preventDefault();
      }}
      className="mt-8 rounded-2xl border-2 border-sambal/30 bg-white p-4"
    >
      <input type="hidden" name="id" value={id} />
      <h2 className="font-bold">Hapus menu</h2>
      <p className="mt-1 text-sm text-abu">
        Menu dihapus permanen. Kalau hanya ingin menyembunyikan sementara, matikan &quot;Tampilkan di menu pembeli&quot;.
      </p>
      {state.error && (
        <p role="alert" className="mt-2 font-semibold text-sambal">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="mt-3 rounded-xl bg-sambal px-4 py-2.5 font-bold text-white disabled:opacity-60">
        {pending ? "Menghapus…" : "Hapus menu ini"}
      </button>
    </form>
  );
}
