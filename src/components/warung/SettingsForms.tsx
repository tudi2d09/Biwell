"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addAccount, removeAccount, saveSchedule, savePassword, saveShop, saveShopImage, type SettingsResult } from "@/app/warung/(panel)/pengaturan/actions";
import { shrinkFileInput } from "./resize-image";
import { PasswordInput } from "@/components/PasswordInput";

const field = "w-full rounded-xl border-2 border-garis bg-white px-3 py-2 focus:border-daun outline-none";
const button = "rounded-xl bg-daun px-4 py-2.5 font-bold text-white disabled:opacity-60";

function Message({ state }: { state: SettingsResult }) {
  if (state.error) return <p role="alert" className="font-semibold text-sambal">{state.error}</p>;
  if (state.ok) return <p role="status" className="font-semibold text-daun">{state.ok}</p>;
  return null;
}

export function ShopForm({
  shopName,
  paperWidth,
  autoPrint,
  whatsappNumber,
}: {
  shopName: string;
  paperWidth: number;
  autoPrint: boolean;
  whatsappNumber: string;
}) {
  const [state, action, pending] = useActionState(saveShop, {});
  const [name, setName] = useState(shopName);
  const [width, setWidth] = useState(String(paperWidth));
  const [auto, setAuto] = useState(autoPrint);
  const [wa, setWa] = useState(whatsappNumber);
  return (
    <form action={action} className="grid gap-4">
      <label className="grid gap-1">
        <span className="font-semibold">Nama warung</span>
        <input name="shopName" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required className={field} />
        <span className="text-sm text-abu">Tampil di aplikasi dan di struk.</span>
      </label>
      <label className="grid gap-1">
        <span className="font-semibold">Nomor WhatsApp Business warung</span>
        <input
          name="whatsappNumber"
          type="tel"
          inputMode="tel"
          value={wa}
          onChange={(e) => setWa(e.target.value)}
          maxLength={20}
          placeholder="0812 3456 7890"
          className={field}
        />
        <span className="text-sm text-abu">Pembeli bisa langsung chat ke nomor ini setelah memesan. Kosongkan untuk menyembunyikan tombol chat.</span>
      </label>
      <label className="grid gap-1">
        <span className="font-semibold">Lebar kertas struk</span>
        <select name="paperWidth" value={width} onChange={(e) => setWidth(e.target.value)} className={field}>
          <option value="58">58 mm</option>
          <option value="80">80 mm</option>
        </select>
      </label>
      <label className="flex items-center gap-3 font-semibold">
        <input type="checkbox" name="autoPrint" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="h-5 w-5 accent-daun" />
        Cetak struk otomatis saat pesanan ditandai lunas
      </label>
      <div className="flex items-center gap-3">
        <button disabled={pending} className={button}>
          Simpan
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}

export function ScheduleForm({ enabled, openTime, closeTime }: { enabled: boolean; openTime: string; closeTime: string }) {
  const [state, action, pending] = useActionState(saveSchedule, {});
  const [on, setOn] = useState(enabled);
  const [open, setOpen] = useState(openTime);
  const [close, setClose] = useState(closeTime);
  const overnight = open > close;
  return (
    <form action={action} className="grid gap-4">
      <label className="flex items-center gap-3 font-semibold">
        <input type="checkbox" name="scheduleEnabled" checked={on} onChange={(e) => setOn(e.target.checked)} className="h-5 w-5 accent-daun" />
        Buka dan tutup warung otomatis sesuai jam
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1">
          <span className="font-semibold">Jam buka</span>
          <input type="time" name="openTime" value={open} onChange={(e) => setOpen(e.target.value)} required className={field} />
        </label>
        <label className="grid gap-1">
          <span className="font-semibold">Jam tutup</span>
          <input type="time" name="closeTime" value={close} onChange={(e) => setClose(e.target.value)} required className={field} />
        </label>
      </div>
      <p className="text-sm text-abu">
        Berlaku setiap hari, waktu WIB.{overnight ? " Tutup keesokan harinya (melewati tengah malam)." : ""} Tombol Buka/Tutup di halaman Pesanan tetap bisa
        dipakai dan berlaku sampai jadwal berikutnya.
      </p>
      <div className="flex items-center gap-3">
        <button disabled={pending} className={button}>
          Simpan jadwal
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}

export function ImageSetting({ kind, current, hint }: { kind: "logo" | "qris"; current: string | null; hint: string }) {
  const [state, action, pending] = useActionState(saveShopImage, {});
  const [error, setError] = useState<string | null>(null);
  const [shrinking, setShrinking] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.at) formRef.current?.reset();
  }, [state.at]);
  return (
    <div className="grid gap-3">
      {current ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={current} alt={kind === "logo" ? "Logo warung" : "QRIS warung"} className={`rounded-xl border border-garis bg-white object-contain ${kind === "logo" ? "h-20 w-20" : "h-56 w-56 p-2"}`} />
      ) : (
        <p className="text-abu">{kind === "logo" ? "Belum ada logo." : "Belum ada gambar QRIS. Pembeli yang memilih QRIS akan diminta scan QRIS di kasir."}</p>
      )}
      <p className="text-sm text-abu">{hint}</p>
      <form ref={formRef} action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="kind" value={kind} />
        <input
          type="file"
          name="file"
          accept="image/*"
          required
          onChange={async (e) => {
            const el = e.currentTarget;
            setError(null);
            setShrinking(true);
            try {
              await shrinkFileInput(el, kind === "qris" ? { maxSize: 1000, png: true } : { maxSize: 400, png: true });
            } catch {
              el.value = "";
              setError("Gambar tidak bisa dibaca. Coba gambar lain.");
            } finally {
              setShrinking(false);
            }
          }}
          className="text-sm"
        />
        <button disabled={pending || shrinking} className={button}>
          {shrinking ? "Memproses…" : "Unggah"}
        </button>
      </form>
      {current && (
        <form action={action}>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="remove" value="1" />
          <button disabled={pending} className="text-sm font-semibold text-sambal">
            Hapus {kind === "logo" ? "logo" : "gambar QRIS"}
          </button>
        </form>
      )}
      {error && <p className="font-semibold text-sambal">{error}</p>}
      <Message state={state} />
    </div>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(savePassword, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.at) formRef.current?.reset();
  }, [state.at]);
  return (
    <form ref={formRef} action={action} className="grid gap-3 max-w-sm">
      <PasswordInput name="oldPassword" placeholder="Password lama" autoComplete="current-password" required inputClassName={field} />
      <PasswordInput name="newPassword" placeholder="Password baru (min. 8 karakter)" autoComplete="new-password" required minLength={8} inputClassName={field} />
      <PasswordInput name="confirmPassword" placeholder="Ulangi password baru" autoComplete="new-password" required inputClassName={field} />
      <div className="flex items-center gap-3">
        <button disabled={pending} className={button}>
          Ganti password
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}

export function AccountList({ accounts, currentUserId }: { accounts: Array<{ id: number; username: string }>; currentUserId: number }) {
  const [state, action, pending] = useActionState(removeAccount, {});
  return (
    <div className="grid gap-2">
      <ul className="divide-y divide-garis rounded-xl border border-garis">
        {accounts.map((a) => (
          <li key={a.id} className="flex items-center gap-3 px-3 py-2">
            <span className="flex-1 font-semibold">{a.username}</span>
            {a.id === currentUserId ? (
              <span className="text-sm text-abu">Akun ini</span>
            ) : (
              <form
                action={action}
                onSubmit={(e) => {
                  if (!confirm(`Hapus akun ${a.username}? Akun ini langsung tidak bisa masuk lagi.`)) e.preventDefault();
                }}
              >
                <input type="hidden" name="id" value={a.id} />
                <button disabled={pending} className="text-sm font-semibold text-sambal">
                  Hapus
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
      <Message state={state} />
    </div>
  );
}

export function AccountForm() {
  const [state, action, pending] = useActionState(addAccount, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.at) formRef.current?.reset();
  }, [state.at]);
  return (
    <form ref={formRef} action={action} className="grid gap-3 max-w-sm">
      <input name="username" placeholder="Username (huruf kecil, angka, _)" autoCapitalize="none" required className={field} />
      <PasswordInput name="password" placeholder="Password (min. 8 karakter)" autoComplete="new-password" required minLength={8} inputClassName={field} />
      <div className="flex items-center gap-3">
        <button disabled={pending} className={button}>
          Tambah akun
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}
