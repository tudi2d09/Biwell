import QRCode from "qrcode";
import { formatWaNumber } from "@/lib/whatsapp";
import { DownloadIcon } from "@/components/icons";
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
    <section id={id} className="panel panel-isi scroll-mt-6">
      <h2 className="mb-4">{title}</h2>
      {children}
    </section>
  );
}

export default async function SettingsPage() {
  const admin = await requireAdmin();
  const db = await requestDb();
  const [s, accounts] = await Promise.all([getSettings(db), listUsers(db)]);
  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const qr = await QRCode.toDataURL(appUrl, { width: 600, margin: 2, color: { dark: "#3b1c08", light: "#ffffff" } });

  return (
    <div className="toko-isi">
      <h1>Pengaturan</h1>
      {/* Dua kolom lepas supaya bagian yang pendek tidak meninggalkan ruang kosong. */}
      <div className="mt-6 grid gap-5 lg:grid-cols-2 lg:items-start">
        <div className="grid min-w-0 gap-5">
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
        </div>

        <div className="grid min-w-0 gap-5">
          <Section title="Gambar QRIS">
            <ImageSetting kind="qris" current={imageUrl(s.qrisImageId)} hint="Ditampilkan ke pembeli yang memilih bayar QRIS. Gunakan foto QRIS yang jelas dan tidak terpotong." />
          </Section>

          <Section title="QR code untuk pembeli">
            <div className="flex flex-wrap items-center gap-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt={`QR code ke ${appUrl}`} className="h-40 w-40" />
              <div className="flex-1 basis-52">
                <p className="text-kulit-muda">Cetak dan tempel di toko atau di kemasan. Pembeli scan untuk langsung memesan.</p>
                <p className="my-3 break-all font-semibold">{appUrl}</p>
                <a href={qr} download="qr-pesan-biwell-shot.png" className="tombol tombol-jeruk">
                  <DownloadIcon /> Unduh QR code
                </a>
              </div>
            </div>
          </Section>

          <Section title="Logo">
            <ImageSetting kind="logo" current={imageUrl(s.logoImageId)} hint="Opsional, mengganti logo bawaan. Tampil di aplikasi, tidak dicetak di struk." />
          </Section>

          <Section title="Ganti password">
            <p className="mb-4 text-kulit-muda">Masuk sebagai {admin.username}.</p>
            <PasswordForm />
          </Section>

          <Section title="Akun toko">
            <p className="mb-3 text-kulit-muda">Semua akun punya akses yang sama. Akun yang dihapus langsung tidak bisa masuk lagi.</p>
            <AccountList accounts={accounts} currentUserId={admin.userId} />
            <h3 className="mb-3 mt-6 text-lg font-semibold">Tambah akun</h3>
            <AccountForm />
          </Section>
        </div>
      </div>
    </div>
  );
}
