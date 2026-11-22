# Desain Aplikasi Kasir Warung Makan YANBENJO

Tanggal: 2026-11-17
Status: Draf, menunggu persetujuan

## 1. Latar belakang dan tujuan

Warung makan **YANBENJO** (nama ini dipakai di aplikasi dan struk) sangat ramai di jam makan siang. Pesanan masih dicatat manual, sehingga antrean di kasir menjadi sangat panjang.

Aplikasi ini memungkinkan pembeli **memesan sendiri dari HP masing-masing** dengan scan QR. Kasir cukup menerima pembayaran dan mencetak struk. Saat sepi, kasir tetap bisa membuatkan pesanan secara manual. Sekaligus, warung mendapat pengelolaan stok, harga menu yang dihitung otomatis dari harga bahan, dan laporan penjualan.

**Ukuran keberhasilan:** di jam ramai, pembeli tidak perlu antre untuk memesan. Kasir hanya menerima bayaran, menandai lunas, dan mencetak struk.

## 2. Pengguna dan hak akses

| Peran | Cara masuk | Boleh | Tidak boleh |
|---|---|---|---|
| **Pembeli** | Scan QR, tanpa login | Melihat menu (nama, foto, harga, tersedia/habis), memesan, melihat status pesanannya sendiri | Melihat stok, komposisi bahan, pesanan orang lain, riwayat pembayaran, laporan |
| **Warung** | Login (username + password) | Semua: pesanan, kasir manual, stok, menu, riwayat pembayaran, laporan, pengaturan | — |

- Hak akses diperiksa di **server**, tidak cukup hanya menyembunyikan tombol. API untuk pembeli tidak pernah mengirim data stok, harga bahan, atau komposisi.
- Pembeli hanya bisa membuka pesanannya sendiri lewat tautan berisi token acak yang tidak bisa ditebak.
- *(Keputusan saya)* Hanya ada satu peran warung. Semua akun warung punya akses yang sama. Pemisahan pemilik dan kasir tidak termasuk versi ini.

## 3. Alur pembeli

1. **Beranda**: scan QR di meja atau dinding lalu halaman beranda terbuka. Pilih **Makan di tempat** atau **Dibungkus**.
2. **Menu**: daftar menu dengan foto, nama, dan harga. Menu yang bahannya tidak cukup tampil **"Habis"** dan tidak bisa dipilih. Tombol +/− untuk jumlah.
3. **Keranjang**: total pesanan selalu terlihat dan diperbarui langsung. Pembeli mengisi:
   - **Nama pemesan**: **wajib**, untuk dipanggil saat pesanan siap. Pesanan tidak bisa dikirim kalau nama kosong.
   - **Catatan khusus**: opsional, teks bebas untuk permintaan khusus (misalnya "tidak pedas", "sambal dipisah"). Catatan ikut tercetak di struk.
4. **Pilih pembayaran**: **Cash** atau **QRIS**.
5. **Pesanan dibuat**: muncul halaman konfirmasi berisi:
   - **Nomor pesanan**: dimulai dari `#001` setiap hari, lalu `#002`, `#003`, dan seterusnya
   - Rincian pesanan dan total
   - Status **"Menunggu bayar"** dengan petunjuk:
     - Cash: "Silakan bayar di kasir dengan menyebut nomor pesanan."
     - QRIS: gambar QRIS warung ditampilkan, ditambah "Atau scan QRIS di kasir, lalu tunjukkan bukti bayar ke kasir."
   - Status diperbarui otomatis (Menunggu bayar → Lunas → Selesai).
6. Tombol **"Kembali ke beranda"** untuk memulai pesanan baru.

Harga yang tersimpan di pesanan adalah harga **saat pesanan dibuat**. Perubahan harga stok setelahnya tidak mengubah pesanan atau laporan lama.

## 4. Alur warung (kasir)

Halaman warung dibuka di HP/tablet **Android (Chrome)** yang tersambung ke printer struk.

### 4.1 Daftar pesanan masuk
- Pesanan baru muncul otomatis (diperbarui tiap beberapa detik) dengan **bunyi notifikasi**.
- Setiap pesanan menampilkan nomor, nama pemesan, makan di tempat/dibungkus, item, catatan khusus (kalau ada, ditonjolkan), total, metode bayar, dan status.
- Status pesanan:
  - **Menunggu bayar**: status awal untuk Cash maupun QRIS.
  - **Lunas**: kasir menekan "Lunas" setelah menerima uang tunai atau mengecek mutasi QRIS. Stok dikurangi di titik ini.
  - **Selesai**: makanan sudah diserahkan.
  - **Batal**: dibatalkan kasir (hanya dari Menunggu bayar). Stok tidak berubah.
- Saat menandai Lunas untuk Cash, kasir bisa mengisi uang diterima, dan kembaliannya ditampilkan *(keputusan saya)*.

### 4.2 Pesanan manual
Kasir membuat pesanan dengan layar menu yang sama seperti pembeli (makan di tempat/dibungkus, item, nama pemesan wajib, catatan khusus opsional, metode bayar). Pesanan manual bisa langsung ditandai Lunas.

### 4.3 Cetak struk
- Struk dicetak ke printer **iWare** (thermal, ESC/POS, Bluetooth) lewat aplikasi Android gratis **RawBT**. Web mengirim data struk ke RawBT, lalu RawBT mencetaknya.
- Lebar kertas bisa diatur: **58 mm** (default) atau 80 mm.
- Tombol "Cetak" tersedia di setiap pesanan. Ada pengaturan **cetak otomatis saat Lunas** (default menyala) *(keputusan saya)*.
- Isi struk: **YANBENJO** (teks saja, tanpa logo), nomor pesanan, tanggal-jam, makan di tempat/dibungkus, nama pemesan, item × jumlah × harga, catatan khusus, total, metode bayar, status (LUNAS / BELUM LUNAS), uang diterima & kembalian (Cash).

## 5. Stok (bahan)

Setiap bahan punya:
- **Nama**: misalnya Ayam, Nasi, Telur, Minyak.
- **Satuan**: dipilih dari gram, kg, ml, liter, butir, pcs.
- **Jumlah stok**: angka desimal dalam satuan tersebut.
- **Harga per satuan**: bisa diubah. Menjadi dasar HPP menu.
- **Batas peringatan stok**: angka pasti dalam satuan bahan itu (contoh: Ayam 2.000 gram, Telur 30 butir). Diisi saat menambahkan bahan baru dan bisa diubah kapan saja.

Fitur:
- Tambah, ubah, dan hapus bahan. Bahan yang masih dipakai di menu tidak bisa dihapus.
- **Tambah stok** (restock) dan **koreksi stok** (stok opname).
- Setiap perubahan harga bahan **langsung mengubah HPP dan harga semua menu** yang memakai bahan itu.
- Peringatan **"Stok menipis, segera restok"** saat jumlah stok sama dengan atau di bawah batas peringatan bahan itu. Bahan yang menipis ditandai di halaman Stok dan muncul sebagai pemberitahuan di halaman utama warung.

## 6. Menu dan perhitungan harga

### 6.1 Kelola menu (hanya warung)
- **Tambah menu**: nama, foto, kategori opsional, **komposisi** (pilih bahan + takaran dalam satuan bahan itu, contoh: Ayam 300 gram, Nasi 500 gram), dan **margin (%)** menu (default 10).
- Ubah nama, foto, komposisi. Aktif/nonaktifkan menu (menu nonaktif tidak tampil untuk pembeli).
- Saat mengisi komposisi, harga dihitung dan ditampilkan langsung beserta rinciannya.

### 6.2 Rumus harga
*(Diubah 2026-11-22: margin pindah dari bahan ke menu.)*

```
HPP (harga pokok penjualan) = jumlah (takaran × harga per satuan) semua bahan dalam menu
harga menu                  = HPP × (1 + margin menu / 100), lalu dibulatkan ke atas ke kelipatan Rp1.000
```

Contoh (ayam Rp60/gram, nasi Rp12/gram, margin menu 10%):

| | Takaran | Biaya |
|---|---|---|
| Ayam | 300 g × Rp60 | Rp18.000 |
| Nasi | 500 g × Rp12 | Rp6.000 |
| **HPP** | | **Rp24.000** |
| Margin 10% | | + Rp2.400 |
| Sebelum dibulatkan | | Rp26.400 |
| **Harga menu** | | **Rp27.000** |

Menu yang dibuat sebelum perubahan ini mendapat margin menu yang setara dengan margin per bahan lamanya, sehingga harganya tidak berubah.

- **Pembulatan**: selalu ke atas ke kelipatan Rp1.000. Contoh: Rp15.100 → Rp16.000; Rp15.000 tetap Rp15.000. Rincian sebelum dibulatkan tetap ditampilkan untuk warung.
- Uang disimpan sebagai bilangan bulat rupiah. Perhitungan antara memakai desimal, dan pembulatan hanya di akhir.

### 6.3 Ketersediaan
Sebuah menu tampil **"Habis"** bila ada satu bahannya yang stoknya kurang dari takaran untuk 1 porsi.
*(Keputusan saya)* Pesanan yang masih "Menunggu bayar" **tidak** memesan stok. Kalau saat ditandai Lunas stok ternyata kurang, kasir mendapat peringatan tetapi tetap bisa melanjutkan, dan stok boleh menjadi negatif (supaya bisa dikoreksi kemudian, karena makanannya kenyataannya sudah dibuat).

## 7. Riwayat pembayaran

Daftar semua pesanan berstatus Lunas/Selesai, dengan filter tanggal (default hari ini) dan metode bayar (Cash/QRIS). Menampilkan nomor, waktu, nama pemesan, total, metode, dan detail item.

Di bagian atas daftar selalu ada ringkasan untuk rentang tanggal yang dipilih:
- **Total Cash diterima** (dan jumlah transaksinya)
- **Total QRIS diterima** (dan jumlah transaksinya)
- Total keseluruhan

Dengan begitu kasir bisa mencocokkan uang tunai di laci dengan total Cash, dan mutasi rekening dengan total QRIS hari itu.

## 8. Laporan

Laporan hanya menghitung pesanan **Lunas atau Selesai**. Hari dihitung dalam zona waktu **WIB (Asia/Jakarta)** *(keputusan saya; bisa diatur)*.

### 8.1 Laporan harian
Pilih tanggal (default hari ini), lalu tampilkan:
- **Total masuk via Cash** dan **total masuk via QRIS**, terpisah, plus jumlah transaksi masing-masing.
- Total keseluruhan.
- **Menu terlaris hari itu**: peringkat menu berdasarkan jumlah porsi terjual, dengan pendapatan per menu.

### 8.2 Laporan 30 hari
Untuk 30 hari terakhir (bisa digeser per tanggal akhir):
- Peringkat semua menu aktif berdasarkan **total porsi terjual selama 30 hari**.
- **Paling laku** (teratas) dan **paling tidak laku** (terbawah, termasuk menu yang terjual 0 porsi).
- Total Cash dan QRIS untuk periode itu.

## 9. Pengaturan warung
- Nama warung (default **YANBENJO**) dan logo (opsional, hanya tampil di aplikasi, tidak di struk)
- Gambar QRIS statis (ditampilkan ke pembeli yang memilih QRIS)
- Lebar kertas struk, cetak otomatis saat Lunas
- Kode QR untuk halaman pembeli (bisa diunduh/dicetak untuk ditempel)
- Kelola akun warung

## 10. Teknologi (pendekatan A)

| Bagian | Pilihan |
|---|---|
| Aplikasi web | **Next.js** (TypeScript, App Router), Tailwind CSS, tampilan mobile-first |
| Database | **PostgreSQL** + Prisma |
| Login warung | Sesi berbasis cookie, password di-hash |
| Foto menu & gambar QRIS | Penyimpanan file (object storage dari penyedia hosting) |
| Pembaruan otomatis | Polling berkala (cukup untuk skala satu warung) |
| Cetak | ESC/POS dikirim ke aplikasi **RawBT** di Android |
| Hosting | Penyedia online (misalnya Vercel + Supabase, versi gratis cukup untuk mulai); pilihan akhir diserahkan ke builder |

## 11. Pendekatan yang dipertimbangkan

| | Pendekatan | Kelebihan | Kekurangan |
|---|---|---|---|
| **A (dipilih)** | Web online + RawBT untuk cetak | Paling cepat jadi; pembeli cukup scan QR; laporan bisa dibuka dari mana saja; cocok dengan printer Bluetooth Classic seperti iWare | Butuh internet dan RawBT terpasang di HP kasir |
| B | Web online + aplikasi Android khusus kasir | Cetak paling mulus tanpa aplikasi tambahan | Lebih lama dibuat; pembaruan harus pasang ulang APK |
| C | Server lokal di warung | Tanpa biaya hosting | Pembeli harus tersambung ke Wi-Fi warung; laptop harus menyala terus; laporan tidak bisa dibuka dari luar |

A dipilih oleh pemilik. Kalau RawBT terasa merepotkan, bisa naik ke B tanpa mengubah sisi pembeli.

## 12. Di luar cakupan versi ini (non-goals)
- QRIS dinamis/payment gateway (verifikasi QRIS tetap manual oleh kasir)
- Pembeli login atau menyimpan riwayat
- Layar dapur terpisah (struk berfungsi sebagai tiket dapur)
- Nomor meja, pilihan modifier terstruktur (permintaan khusus cukup lewat catatan khusus), diskon, pajak
- Banyak cabang, peran pemilik vs kasir
- Mode offline

## 13. Anti-goals (gagal walaupun "jalan")
- Pembeli bisa melihat data stok, harga bahan, atau pesanan orang lain.
- Memesan di HP terasa lebih lambat daripada antre di kasir. Alur pembeli harus selesai dalam beberapa ketukan.
- Laporan berubah karena harga bahan diubah belakangan.

## 14. Diserahkan ke builder
- Struktur folder, skema database rinci, desain visual
- Penyedia hosting dan penyimpanan file yang tepat
- Interval polling dan cara memainkan bunyi notifikasi
- Pengujian: wajib ada tes otomatis untuk rumus harga, pembulatan, pengurangan stok, ketersediaan menu, peringatan stok menipis, penomoran pesanan harian, dan agregasi laporan (harian, 30 hari, ringkasan riwayat pembayaran).

## 15. Risiko yang diterima
- **Pesanan iseng**: siapa pun yang scan QR bisa membuat pesanan. Karena pesanan baru diproses setelah dibayar di kasir, kerugiannya hanya tampilan yang ramai. Kasir bisa membatalkan.
- **Verifikasi QRIS manual**: kasir tetap harus mengecek mutasi. Bisa ditingkatkan ke QRIS dinamis nanti.
