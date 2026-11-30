# Kasir YANBENJO

Aplikasi pemesanan dan kasir untuk warung makan YANBENJO.

- **Pembeli** scan QR code, memilih makan di tempat atau dibungkus, memesan menu, lalu memilih bayar Cash atau QRIS. Nomor pesanan dan statusnya tampil di HP pembeli.
- **Warung** (wajib login) menerima pesanan, menandai lunas, mencetak struk ke printer Bluetooth, membuat pesanan manual, serta mengelola stok, menu, riwayat pembayaran, dan laporan.

Harga menu dihitung otomatis: **HPP** (harga pokok penjualan) = jumlah `takaran × harga per satuan` semua bahan; **harga jual** = `HPP × (1 + margin menu)`, dibulatkan ke atas ke kelipatan Rp1.000. Harga bahan diatur di **Stok**, margin diatur di tiap **Menu**. Rincian lengkapnya ada di [dokumen desain](docs/superpowers/specs/2026-11-17-kasir-warung-design.md).

## Menjalankan di komputer sendiri

Butuh Node.js 20 atau lebih baru. Database lokal memakai PGlite, jadi tidak perlu memasang PostgreSQL.

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run user:create -- <username> <password>
npm run seed:demo   # opsional: bahan & menu contoh
npm run dev
```

- Halaman pembeli: http://localhost:3000
- Halaman warung: http://localhost:3000/warung

Untuk mencoba dari HP di jaringan Wi-Fi yang sama, buka `http://<IP-komputer>:3000`.

### Perintah lain

| Perintah | Fungsi |
|---|---|
| `npm test` | Menjalankan semua tes otomatis |
| `npm run build` | Build produksi |
| `npm run lint` | Pemeriksaan kode |
| `npm run db:generate` | Membuat migrasi baru setelah `src/db/schema.ts` diubah |

## Variabel lingkungan

| Nama | Isi |
|---|---|
| `DATABASE_URL` | Kosong atau `pglite:<folder>` untuk database lokal. Untuk produksi isi URL PostgreSQL. |
| `SESSION_SECRET` | Teks acak minimal 32 karakter. **Wajib** di produksi. |
| `APP_URL` | Alamat publik aplikasi, dipakai untuk QR code pembeli. Contoh: `https://yanbenjo.vercel.app` |

## Memasang online (Vercel + PostgreSQL)

1. Buat database PostgreSQL gratis di [Neon](https://neon.tech) atau [Supabase](https://supabase.com), lalu salin connection string-nya.
2. Push repository ini ke GitHub, lalu import di [Vercel](https://vercel.com).
3. Di Vercel, isi Environment Variables: `DATABASE_URL`, `SESSION_SECRET`, dan `APP_URL`.
4. Dari komputer, jalankan migrasi dan buat akun warung ke database produksi:
   ```bash
   DATABASE_URL="postgres://..." npm run db:migrate
   DATABASE_URL="postgres://..." npm run user:create -- <username> <password>
   ```
5. Buka `APP_URL/warung`, login, lalu isi stok, menu, dan gambar QRIS di **Pengaturan**.

### Koneksi database di Vercel

Produksi memakai driver `pg` dengan `attachDatabasePool` dari `@vercel/functions`, plus batas waktu (koneksi 10 dtk, query 15 dtk, koneksi menganggur ditutup setelah 5 dtk). Ini mencegah halaman menggantung karena koneksi ke pooler Supabase terputus diam-diam saat server Vercel dibekukan. Pastikan **Fluid compute** aktif di Vercel: Project → Settings → Functions.

## Buka/tutup warung

Di halaman **Pesanan** (warung) ada tombol **Tutup warung / Buka warung**. Saat tutup, pembeli yang membuka aplikasi melihat emotikon sedih dengan pesan:

- **"Maaf kak, tolong pesan saat kami buka besok ya"**: masih di hari yang sama dengan saat warung ditutup.
- **"Maaf kak, kami sebentar lagi siap"**: sudah berganti hari (WIB) sejak ditutup.

Pesanan pembeli ditolak server selama tutup. Kasir tetap bisa membuat pesanan manual.

## Menyiapkan HP kasir dan printer iWare

Struk dicetak dari HP/tablet **Android** lewat aplikasi gratis **RawBT**.

1. Nyalakan printer iWare, lalu pasangkan (pair) lewat Bluetooth di pengaturan Android.
2. Pasang **RawBT** dari Play Store. Buka, pilih printer iWare, pilih lebar kertas (58 mm atau 80 mm), lalu lakukan tes cetak.
3. Di Chrome Android, login ke halaman warung. Atur lebar kertas yang sama di **Pengaturan**.
4. Tekan **Cetak** pada pesanan. Saat pertama kali, Android akan menanyakan aplikasi pembuka. Pilih RawBT, lalu centang "selalu".

Waktu cetak otomatis:

- **Cetak struk otomatis saat pesanan masuk** (saklar di halaman Pesanan, per perangkat): struk dicetak begitu pesanan masuk, dan tidak dicetak lagi saat Lunas. Nyalakan hanya di HP yang tersambung ke printer.
- Bila saklar itu mati, struk dicetak saat pesanan ditandai **Lunas** (bisa dimatikan di **Pengaturan**).

Chrome Android kadang memblokir pembukaan RawBT tanpa ketukan layar. Bila struk tidak keluar, ketuk tombol **Cetak** yang muncul di banner.

## Memasang sebagai aplikasi (PWA)

Ada dua aplikasi terpisah yang bisa dipasang ke layar utama HP, tampil tanpa bilah browser. Keduanya bisa terpasang di HP yang sama. Syaratnya aplikasi dibuka lewat alamat online (HTTPS).

| Aplikasi | Ikon | Dipasang dari | Membuka |
|---|---|---|---|
| **YANBENJO** (pembeli) | hijau | beranda `/` | halaman pemesanan |
| **YANBENJO Kasir** | kuning | halaman `/warung` | pesanan masuk (`/warung`) |

- **Android (Chrome):** buka alamatnya, lalu ketuk menu ⋮ → **Instal aplikasi** / **Tambahkan ke layar utama**. Di halaman warung juga muncul tombol **Pasang aplikasi** di bagian atas. Tekan lama ikon Kasir untuk pintasan **Pesanan baru** dan **Stok**.
- **iPhone (Safari):** buka alamatnya, ketuk tombol Bagikan → **Tambahkan ke Layar Utama**.

Saat tidak ada internet, aplikasi menampilkan halaman "Tidak ada koneksi internet". Menu dan pesanan sengaja tidak disimpan offline agar selalu terbaru.

Ikon dibuat oleh `scripts/generate-icons.tsx`. Jalankan `npx tsx scripts/generate-icons.tsx` bila desainnya diubah. Isi manifest ada di `src/lib/pwa-manifest.ts`.

## QR code untuk meja

Di **Pengaturan → QR code untuk pembeli**, unduh gambar QR code, cetak, lalu tempel di meja atau dinding. Pastikan `APP_URL` sudah berisi alamat online aplikasi.

## Struktur kode

```
src/lib/      aturan murni: harga, pembulatan, tanggal WIB, struk ESC/POS, agregasi laporan
src/server/   service yang menerima db: stok, menu, pesanan, laporan, akun, pengaturan
src/db/       skema Drizzle dan koneksi (PGlite / PostgreSQL)
src/app/      halaman pembeli (publik) dan halaman warung (/warung, wajib login)
drizzle/      migrasi database
```
