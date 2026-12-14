# Biwell Shot

Aplikasi pemesanan dan kasir untuk **Biwell Shot**, ginger shot dari Bali dalam botol 60, 100, dan 250 ml. Disalin dan disederhanakan dari aplikasi kasir YANBENJO.

- **Pembeli** (web, scan QR) memilih jumlah botol, **ambil di toko** atau **diantar** (dengan alamat), lalu bayar Cash atau QRIS. Nomor pesanan dan statusnya tampil di HP pembeli. Bila nomor WhatsApp toko diisi di Pengaturan, pesanan antar dikonfirmasi lewat WhatsApp (untuk ongkir).
- **Toko** (`/toko`, wajib login) menerima pesanan, membuat pesanan baru dari perangkat di toko offline, menandai lunas, mencetak struk, serta mengelola harga produk, bahan, riwayat pembayaran, dan laporan.

Produknya satu, dijual dalam **tiga ukuran** (`src/lib/sizes.ts`), jadi tidak ada halaman menu. Tiap ukuran punya harga, resep, dan stok botol sendiri; ukuran tanpa harga belum ditawarkan ke pembeli.

### Harga Produk (HPP per botol)

Seperti Kasirin: resep dicatat **per batch** dengan bahan yang bisa ditambah sendiri (termasuk botol, tutup, label).

- Harga bahan diisi seperti nota belanja: **harga beli ÷ isi** = harga per satuan (contoh Rp40.000 / 1.000 gram = Rp40 per gram).
- **HPP per botol** = (jumlah `takaran × harga per satuan` satu batch) ÷ **botol per batch**.
- **Harga jual** diisi sendiri. Halaman menampilkan laba per botol, margin (laba ÷ harga jual), dan saran harga untuk target margin (dibulatkan ke Rp500).
- **Stok botol**: tombol *Catat produksi* menambah botol (batch × botol per batch) dan mengurangi stok bahan sesuai resep. Stok botol berkurang saat pesanan lunas. Pembeli online tidak bisa memesan melebihi stok; kasir tetap bisa (muncul peringatan bila stok jadi minus).

### Laporan

- **Harian**: botol terjual, pendapatan, HPP terjual, laba kotor, ambil vs antar, produksi, uang masuk Cash/QRIS.
- **30 hari**: ringkasan yang sama + grafik dan tabel per hari.
- Laba memakai HPP **saat pesanan dibuat**, jadi perubahan harga bahan tidak mengubah laporan lama.

Semua tanggal dan jam memakai **WITA** (Asia/Makassar).

## Menjalankan di komputer sendiri

Butuh Node.js 20 atau lebih baru. Database lokal memakai PGlite, jadi tidak perlu memasang PostgreSQL.

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run user:create -- <username> <password>
npm run seed:demo   # opsional: bahan & resep contoh (harga karangan)
npm run dev
```

- Halaman pembeli: http://localhost:3000
- Halaman toko: http://localhost:3000/toko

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

1. Import repository GitHub ini di [Vercel](https://vercel.com) (framework Next.js terdeteksi otomatis).
2. Di project Vercel: **Storage → Create Database → Neon (Postgres)**, sambungkan ke project. Vercel otomatis mengisi `DATABASE_URL`.
3. Di **Settings → Environment Variables**, tambahkan:
   - `SESSION_SECRET`: teks acak minimal 32 karakter (rahasia, jangan dibagikan).
   - `APP_URL`: alamat aplikasi, contoh `https://biwell.vercel.app` (untuk QR code).
4. **Deploy** (atau Redeploy). Skrip `vercel-build` menjalankan migrasi database dulu, baru build, jadi tabel selalu terbaru.
5. Buka `APP_URL/toko`. Karena belum ada akun, muncul halaman **Buat akun pemilik**: buat username dan password kamu sendiri. Halaman ini hanya muncul sekali (setelah ada akun, berubah menjadi halaman login). Lakukan segera setelah deploy pertama.
6. Isi **Bahan** dan **Harga Produk**, catat produksi, lalu unggah gambar QRIS dan isi nomor WhatsApp di **Pengaturan**.

Akun kasir tambahan dibuat dari **Pengaturan**, atau dari komputer: `DATABASE_URL="postgres://..." npm run user:create -- <username> <password>`.

### Koneksi database di Vercel

Produksi memakai driver `pg` dengan `attachDatabasePool` dari `@vercel/functions`, plus batas waktu (koneksi 10 dtk, query 15 dtk, koneksi menganggur ditutup setelah 5 dtk). Ini mencegah halaman menggantung karena koneksi ke pooler Supabase terputus diam-diam saat server Vercel dibekukan. Pastikan **Fluid compute** aktif di Vercel: Project → Settings → Functions.

## Buka/tutup toko

Di halaman **Pesanan** (toko) ada tombol **Tutup toko / Buka toko**. Saat tutup, pembeli yang membuka aplikasi melihat emotikon sedih dengan pesan:

- **"Maaf kak, tolong pesan saat kami buka besok ya"**: masih di hari yang sama dengan saat toko ditutup.
- **"Maaf kak, kami sebentar lagi siap"**: sudah berganti hari (WITA) sejak ditutup.

Pesanan pembeli ditolak server selama tutup. Kasir tetap bisa membuat pesanan manual.

## Menyiapkan HP kasir dan printer iWare

Struk dicetak dari HP/tablet **Android** lewat aplikasi gratis **RawBT**.

1. Nyalakan printer iWare, lalu pasangkan (pair) lewat Bluetooth di pengaturan Android.
2. Pasang **RawBT** dari Play Store. Buka, pilih printer iWare, pilih lebar kertas (58 mm atau 80 mm), lalu lakukan tes cetak.
3. Di Chrome Android, login ke halaman toko. Atur lebar kertas yang sama di **Pengaturan**.
4. Tekan **Cetak** pada pesanan. Saat pertama kali, Android akan menanyakan aplikasi pembuka. Pilih RawBT, lalu centang "selalu".

Waktu cetak otomatis:

- **Cetak struk otomatis saat pesanan masuk** (saklar di halaman Pesanan, per perangkat): struk dicetak begitu pesanan masuk, dan tidak dicetak lagi saat Lunas. Nyalakan hanya di HP yang tersambung ke printer.
- Bila saklar itu mati, struk dicetak saat pesanan ditandai **Lunas** (bisa dimatikan di **Pengaturan**).

Chrome Android kadang memblokir pembukaan RawBT tanpa ketukan layar. Bila struk tidak keluar, ketuk tombol **Cetak** yang muncul di banner.

## Memasang sebagai aplikasi (PWA)

Ada dua aplikasi terpisah yang bisa dipasang ke layar utama HP, tampil tanpa bilah browser. Keduanya bisa terpasang di HP yang sama. Syaratnya aplikasi dibuka lewat alamat online (HTTPS).

| Aplikasi | Ikon | Dipasang dari | Membuka |
|---|---|---|---|
| **Biwell Shot** (pembeli) | hijau | beranda `/` | halaman pemesanan |
| **Biwell Shot Kasir** | kuning | halaman `/toko` | pesanan masuk (`/toko`) |

- **Android (Chrome):** buka alamatnya, lalu ketuk menu ⋮ → **Instal aplikasi** / **Tambahkan ke layar utama**. Di halaman toko juga muncul tombol **Pasang aplikasi** di bagian atas. Tekan lama ikon Kasir untuk pintasan **Pesanan baru** dan **Harga Produk**.
- **iPhone (Safari):** buka alamatnya, ketuk tombol Bagikan → **Tambahkan ke Layar Utama**.

Saat tidak ada internet, aplikasi menampilkan halaman "Tidak ada koneksi internet". Produk dan pesanan sengaja tidak disimpan offline agar selalu terbaru.

Ikon dibuat oleh `scripts/generate-icons.tsx`. Jalankan `npx tsx scripts/generate-icons.tsx` bila desainnya diubah. Isi manifest ada di `src/lib/pwa-manifest.ts`.

## QR code untuk pembeli

Di **Pengaturan → QR code untuk pembeli**, unduh gambar QR code, cetak, lalu tempel di toko, kemasan, atau media promosi. Pastikan `APP_URL` sudah berisi alamat online aplikasi.

## Struktur kode

```
src/lib/      aturan murni: HPP & laba, tanggal WITA, struk ESC/POS, agregasi laporan
src/server/   service yang menerima db: produk & produksi, bahan, pesanan, laporan, akun, pengaturan
src/db/       skema Drizzle dan koneksi (PGlite / PostgreSQL)
src/app/      halaman pembeli (publik) dan halaman toko (/toko, wajib login)
drizzle/      migrasi database
```
