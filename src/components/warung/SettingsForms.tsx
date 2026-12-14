"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { addAccount, removeAccount, saveSchedule, savePassword, saveShop, saveShopImage } from "@/app/toko/(panel)/pengaturan/actions";
import { shrinkFileInput } from "./resize-image";
import { PasswordInput } from "@/components/PasswordInput";
import { Message } from "./Message";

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
      <label>
        <span className="font-semibold">Nama toko</span>
        <input name="shopName" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required className="isian" />
        <span className="mt-1.5 block text-[0.9375rem] text-kulit-muda">Tampil di aplikasi dan di struk.</span>
      </label>
      <label>
        <span className="font-semibold">Nomor WhatsApp Business toko</span>
        <input
          name="whatsappNumber"
          type="tel"
          inputMode="tel"
          value={wa}
          onChange={(e) => setWa(e.target.value)}
          maxLength={20}
          placeholder="0812 3456 7890"
          className="isian"
        />
        <span className="mt-1.5 block text-[0.9375rem] text-kulit-muda">Pembeli bisa langsung chat ke nomor ini setelah memesan. Kosongkan untuk menyembunyikan tombol chat.</span>
      </label>
      <label>
        <span className="font-semibold">Lebar kertas struk</span>
        <select name="paperWidth" value={width} onChange={(e) => setWidth(e.target.value)} className="isian">
          <option value="58">58 mm</option>
          <option value="80">80 mm</option>
        </select>
      </label>
      <label className="baris-saklar">
        Cetak struk otomatis saat pesanan ditandai lunas
        <input type="checkbox" role="switch" name="autoPrint" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="saklar" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} aria-busy={pending} className="tombol tombol-jeruk">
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
      <label className="baris-saklar">
        Buka dan tutup toko otomatis sesuai jam
        <input type="checkbox" role="switch" name="scheduleEnabled" checked={on} onChange={(e) => setOn(e.target.checked)} className="saklar" />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className="font-semibold">Jam buka</span>
          <input type="time" name="openTime" value={open} onChange={(e) => setOpen(e.target.value)} required className="isian" />
        </label>
        <label>
          <span className="font-semibold">Jam tutup</span>
          <input type="time" name="closeTime" value={close} onChange={(e) => setClose(e.target.value)} required className="isian" />
        </label>
      </div>
      <p className="text-[0.9375rem] text-kulit-muda">
        Berlaku setiap hari, waktu WITA.{overnight ? " Tutup keesokan harinya (melewati tengah malam)." : ""} Tombol Buka/Tutup di halaman Pesanan tetap bisa
        dipakai dan berlaku sampai jadwal berikutnya.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} aria-busy={pending} className="tombol tombol-jeruk">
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
        <img src={current} alt={kind === "logo" ? "Logo toko" : "QRIS toko"} className={`rounded-2xl bg-white object-contain ring-1 ring-kulit/15 ${kind === "logo" ? "h-20 w-20" : "h-56 w-56 p-2"}`} />
      ) : (
        <p className="text-kulit-muda">{kind === "logo" ? "Belum ada logo." : "Belum ada gambar QRIS. Pembeli yang memilih QRIS akan diminta scan QRIS di kasir."}</p>
      )}
      <p className="text-[0.9375rem] text-kulit-muda">{hint}</p>
      <form ref={formRef} action={action} className="flex flex-wrap items-center gap-3">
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
          aria-label={kind === "logo" ? "Pilih logo" : "Pilih gambar QRIS"}
          className="isian-berkas"
        />
        <button disabled={pending || shrinking} aria-busy={pending || shrinking} className="tombol tombol-jeruk">
          {shrinking ? "Memproses…" : "Unggah"}
        </button>
      </form>
      {current && (
        <form action={action}>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="remove" value="1" />
          <button disabled={pending} className="tombol tombol-bahaya tombol-kecil -ml-4">
            Hapus {kind === "logo" ? "logo" : "gambar QRIS"}
          </button>
        </form>
      )}
      <Message state={error ? { error } : state} />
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
    <form ref={formRef} action={action} className="grid max-w-sm gap-4">
      <label>
        <span className="font-semibold">Password lama</span>
        <PasswordInput name="oldPassword" autoComplete="current-password" required inputClassName="isian" />
      </label>
      <label>
        <span className="font-semibold">Password baru</span>
        <PasswordInput name="newPassword" autoComplete="new-password" required minLength={8} inputClassName="isian" />
        <span className="mt-1.5 block text-[0.9375rem] text-kulit-muda">Minimal 8 karakter.</span>
      </label>
      <label>
        <span className="font-semibold">Ulangi password baru</span>
        <PasswordInput name="confirmPassword" autoComplete="new-password" required inputClassName="isian" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} aria-busy={pending} className="tombol tombol-jeruk">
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
      <ul className="divide-y divide-kulit/12 border-y border-kulit/12">
        {accounts.map((a) => (
          <li key={a.id} className="flex min-h-14 items-center gap-3">
            <span className="flex-1 font-semibold">{a.username}</span>
            {a.id === currentUserId ? (
              <span className="text-kulit-muda">Akun ini</span>
            ) : (
              <form
                action={action}
                onSubmit={(e) => {
                  if (!confirm(`Hapus akun ${a.username}? Akun ini langsung tidak bisa masuk lagi.`)) e.preventDefault();
                }}
              >
                <input type="hidden" name="id" value={a.id} />
                <button disabled={pending} aria-label={`Hapus akun ${a.username}`} className="tombol tombol-bahaya tombol-kecil">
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
    <form ref={formRef} action={action} className="grid max-w-sm gap-4">
      <label>
        <span className="font-semibold">Username</span>
        <input name="username" autoCapitalize="none" autoComplete="off" required className="isian" />
        <span className="mt-1.5 block text-[0.9375rem] text-kulit-muda">Huruf kecil, angka, atau _.</span>
      </label>
      <label>
        <span className="font-semibold">Password</span>
        <PasswordInput name="password" autoComplete="new-password" required minLength={8} inputClassName="isian" />
        <span className="mt-1.5 block text-[0.9375rem] text-kulit-muda">Minimal 8 karakter.</span>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} aria-busy={pending} className="tombol tombol-jeruk">
          Tambah akun
        </button>
        <Message state={state} />
      </div>
    </form>
  );
}
