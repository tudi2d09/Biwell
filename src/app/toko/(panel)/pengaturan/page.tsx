import QRCode from "qrcode";
import { formatWaNumber } from "@/lib/whatsapp";
import { SoundSettings } from "@/components/warung/SoundSettings";
import { AccountForm, AccountList, ImageSetting, PasswordForm, ScheduleForm, ShopForm } from "@/components/warung/SettingsForms";
import { requireAdmin } from "@/server/auth";
import { requestDb } from "@/server/request-db";
import { getSettings } from "@/server/settings";
import { imageUrl } from "@/server/images";
import { listUsers } from "@/server/users";

export const metadata = { title: "Pengaturan — Biwell Shot" };

function Section({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 rounded-2xl bg-white border border-garis p-5">
      <h2 className="mb-4 text-lg font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const admin = await requireAdmin();
  const db = await requestDb();
  const [s, accounts] = await Promise.all([getSettings(db), listUsers(db)]);
  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const qr = await QRCode.toDataURL(appUrl, { width: 600, margin: 2, color: { dark: "#1a1d1a", light: "#ffffff" } });

  return (
    <div className="px-4 py-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Pengaturan</h1>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Section title="Toko dan struk">
          <ShopForm
            shopName={s.shopName}
            paperWidth={s.paperWidth}
            autoPrint={s.autoPrint}
            whatsappNumber={s.whatsappNumber ? formatWaNumber(s.whatsappNumber) : ""}
          />
        </Section>

        <Section title="Jam buka otomatis" id="jadwal">
          <ScheduleForm enabled={s.scheduleEnabled} openTime={s.openTime} closeTime={s.closeTime} />
        </Section>

        <Section title="Suara notifikasi" id="suara">
          <SoundSettings />
        </Section>

        <Section title="QR code untuk pembeli">
          <p className="text-abu">Cetak dan tempel di toko atau di kemasan. Pembeli scan untuk langsung memesan.</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR code ke ${appUrl}`} className="mt-3 h-48 w-48" />
          <p className="mt-2 break-all text-sm text-abu">{appUrl}</p>
          <a href={qr} download="qr-pesan-yanbenjo.png" className="mt-3 inline-block rounded-xl bg-daun px-4 py-2.5 font-bold text-white">
            Unduh QR code
          </a>
        </Section>

        <Section title="Gambar QRIS">
          <ImageSetting kind="qris" current={imageUrl(s.qrisImageId)} hint="Ditampilkan ke pembeli yang memilih bayar QRIS. Gunakan foto QRIS yang jelas dan tidak terpotong." />
        </Section>

        <Section title="Logo">
          <ImageSetting kind="logo" current={imageUrl(s.logoImageId)} hint="Opsional, mengganti logo bawaan. Tampil di aplikasi, tidak dicetak di struk." />
        </Section>

        <Section title="Ganti password">
          <p className="mb-3 text-abu">Masuk sebagai {admin.username}.</p>
          <PasswordForm />
        </Section>

        <Section title="Akun toko">
          <p className="mb-3 text-abu">Semua akun punya akses yang sama. Akun yang dihapus langsung tidak bisa masuk lagi.</p>
          <AccountList accounts={accounts} currentUserId={admin.userId} />
          <h3 className="mt-5 mb-2 font-bold">Tambah akun</h3>
          <div>
            <AccountForm />
          </div>
        </Section>
      </div>
    </div>
  );
}
