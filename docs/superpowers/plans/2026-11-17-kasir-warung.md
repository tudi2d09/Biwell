# Aplikasi Kasir Warung YANBENJO — Rencana Implementasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Aplikasi web tempat pembeli memesan sendiri lewat scan QR, dan warung mengelola pesanan, stok, menu (harga otomatis dari bahan), riwayat pembayaran, dan laporan.

**Architecture:** Next.js (App Router) satu aplikasi dengan dua area: publik (`/`, `/menu`, `/pesanan/[token]`) dan warung (`/warung/*`, wajib login). Semua aturan bisnis ada di fungsi murni `src/lib/*` dan service `src/server/*` yang menerima `db` sebagai parameter, sehingga bisa dites dengan database PGlite di memori. UI hanya memanggil service lewat server action dan route handler.

**Tech Stack:** Next.js 15+ (TypeScript, App Router), Tailwind CSS, Drizzle ORM, PostgreSQL (produksi, via `postgres` driver) / PGlite (dev & tes, tanpa instalasi), iron-session + bcryptjs, Vitest, `qrcode`.

**Spec:** `docs/superpowers/specs/2026-11-17-kasir-warung-design.md`

## Global Constraints

- Semua teks UI berbahasa Indonesia. Nama warung default: `YANBENJO`.
- Uang disimpan sebagai **bilangan bulat rupiah**. Tampilan: `Rp27.000` (pemisah ribuan titik).
- Harga menu = Σ (takaran × harga per satuan × (1 + margin/100)) per bahan, lalu **dibulatkan ke atas ke kelipatan Rp1.000** (Rp15.100 → Rp16.000; Rp15.000 tetap).
- Margin default per bahan **10%**. Satuan bahan: `gram`, `kg`, `ml`, `liter`, `butir`, `pcs`. Takaran di komposisi memakai satuan bahan itu.
- Status pesanan: `MENUNGGU_BAYAR` → `LUNAS` → `SELESAI`; `BATAL` hanya dari `MENUNGGU_BAYAR`. Cash dan QRIS sama-sama mulai dari `MENUNGGU_BAYAR`.
- Stok dikurangi saat pesanan menjadi `LUNAS`, memakai komposisi menu saat itu. Stok boleh negatif (dengan peringatan).
- Nomor pesanan per hari mulai `#001` (format 3 digit, `#1000` jika lewat 999). Hari = tanggal **WIB (Asia/Jakarta)**.
- Nama pemesan **wajib** (setelah trim, 1–40 karakter). Catatan khusus opsional (maks 200 karakter).
- Laporan dan riwayat hanya menghitung status `LUNAS` dan `SELESAI`, dikelompokkan menurut `paidDate` (tanggal WIB saat ditandai lunas).
- Pembeli tidak pernah menerima data stok, harga bahan, margin, komposisi, atau pesanan orang lain. Setiap server action/route warung memanggil `requireAdmin()`.
- Struk: lebar 58 mm = 32 karakter/baris, 80 mm = 48 karakter/baris. Dicetak lewat RawBT (Android).

## Review Focus

1. **Pembulatan saat angka pas ribuan dengan error floating point** — bahan Rp10.000 margin 10% harus jadi Rp11.000, bukan Rp12.000 (`1.1 × 10000 = 11000.000000000002`). Tes di Task 2.
2. **Dua pembeli memesan di detik yang sama** — nomor pesanan harus unik dan berurutan, tidak ada yang gagal. Tes di Task 5.
3. **Data pesanan dimanipulasi dari HP pembeli** — harga dari klien diabaikan; jumlah < 1 atau > 99, menu nonaktif/habis, nama kosong ditolak dengan pesan jelas. Tes di Task 5.
4. **Kasir menekan "Lunas" dua kali (double tap)** — stok hanya berkurang sekali; panggilan kedua ditolak. Tes di Task 5.
5. **Batas hari WIB** — dibayar 23.30 WIB masuk hari itu, 00.10 WIB masuk hari berikutnya (padahal tanggal UTC berbeda). Tes di Task 2 dan Task 6.

---

## Struktur file

```
src/
  db/schema.ts            # tabel Drizzle
  db/client.ts            # getDb(): PGlite (dev) atau Postgres (DATABASE_URL)
  db/test-db.ts           # createTestDb(): PGlite memori + migrasi
  lib/money.ts            # formatRupiah, roundUpToThousand
  lib/pricing.ts          # calculateMenuPrice, isMenuAvailable
  lib/dates.ts            # wibDate, addDays
  lib/order-number.ts     # formatOrderNumber
  lib/receipt.ts          # buildReceiptLines, encodeEscPos, rawbtUrl
  lib/report.ts           # aggregate harian / 30 hari / ringkasan pembayaran (murni)
  server/settings.ts  server/images.ts  server/ingredients.ts
  server/menus.ts     server/orders.ts  server/reports.ts  server/auth.ts
  app/(publik)/page.tsx, menu/page.tsx, pesanan/[token]/page.tsx
  app/warung/login, page.tsx (pesanan), pesanan-baru, stok, menu, riwayat, laporan, pengaturan
  app/api/gambar/[id]/route.ts, api/pesanan/[token]/route.ts, api/warung/pesanan/route.ts
  components/OrderForm.tsx  # dipakai pembeli & kasir
  middleware.ts
scripts/create-user.ts, scripts/seed-demo.ts
drizzle/                  # migrasi hasil drizzle-kit
```

---

### Task 1: Kerangka proyek dan database

**Files:**
- Create: `package.json`, konfigurasi Next/Tailwind/TS (dari `create-next-app`), `vitest.config.ts`, `drizzle.config.ts`, `src/db/schema.ts`, `src/db/client.ts`, `src/db/test-db.ts`, `drizzle/*`, `.env.example`
- Test: `src/db/schema.test.ts`

**Interfaces:**
- Produces:
  - `type Db = PgDatabase<any, typeof schema>` dan `getDb(): Db` di `src/db/client.ts` — kalau `DATABASE_URL` kosong atau diawali `pglite:`, pakai PGlite di folder `.data/pglite` (path setelah `pglite:`); selain itu `drizzle-orm/postgres-js`.
  - `createTestDb(): Promise<Db>` — PGlite di memori, migrasi dari `drizzle/` dijalankan.
  - Tabel (nama TS → kolom penting):
    - `settings` (satu baris `id=1`): `shopName` text default `'YANBENJO'`, `logoImageId` uuid null, `qrisImageId` uuid null, `paperWidth` int default 58, `autoPrint` bool default true.
    - `images`: `id` uuid, `mime` text, `data` bytea (customType), `createdAt`.
    - `users`: `id` serial, `username` text unique, `passwordHash`, `createdAt`.
    - `ingredients`: `id` serial, `name` text unique, `unit` enum `ingredient_unit`, `stock` numeric(14,3), `pricePerUnit` numeric(14,4), `marginPercent` numeric(6,2) default 10, `lowStockThreshold` numeric(14,3), timestamps. Semua numeric `mode: 'number'`.
    - `menus`: `id` serial, `name`, `category` null, `imageId` null, `active` bool default true, `createdAt`.
    - `menuIngredients`: `menuId`, `ingredientId` (FK restrict), `quantity` numeric(14,3), PK gabungan.
    - `orders`: `id` serial, `publicToken` text unique, `businessDate` date (string), `dailyNumber` int, unique(`businessDate`,`dailyNumber`), `customerName`, `note` null, `serviceType` enum (`DINE_IN`,`TAKEAWAY`), `paymentMethod` enum (`CASH`,`QRIS`), `status` enum (4 status), `source` enum (`PEMBELI`,`KASIR`), `total` int, `cashReceived` int null, `createdAt`, `paidAt` null, `paidDate` date null.
    - `orderItems`: `id`, `orderId`, `menuId`, `menuName`, `unitPrice` int, `quantity` int.

- [ ] **Step 1:** `npx create-next-app@latest . --ts --tailwind --app --src-dir --eslint --import-alias "@/*" --use-npm` (folder sudah berisi `docs/` dan `.gitignore`; gabungkan `.gitignore`, tambahkan `.data/`). Pasang: `drizzle-orm postgres @electric-sql/pglite iron-session bcryptjs qrcode` dan dev: `drizzle-kit vitest @types/bcryptjs @types/qrcode tsx`.
- [ ] **Step 2:** Tulis tes `schema.test.ts`: `createTestDb()` lalu insert baris `settings` id 1 → select `shopName` === `'YANBENJO'`, `paperWidth` === 58; insert ingredient dengan `stock: 1.5` → terbaca kembali sebagai number `1.5`.
- [ ] **Step 3:** `npx vitest run src/db` → FAIL (modul belum ada).
- [ ] **Step 4:** Tulis schema, client, test-db; `npx drizzle-kit generate`.
- [ ] **Step 5:** `npx vitest run src/db` → PASS. `npm run build` → sukses.
- [ ] **Step 6:** Tambah script npm: `test`, `db:generate`, `db:migrate` (menjalankan migrator sesuai driver). Commit `chore: kerangka Next.js, Drizzle, PGlite`.

---

### Task 2: Fungsi uang, harga, dan tanggal

**Files:**
- Create: `src/lib/money.ts`, `src/lib/pricing.ts`, `src/lib/dates.ts`, `src/lib/order-number.ts`
- Test: `src/lib/pricing.test.ts`, `src/lib/money.test.ts`, `src/lib/dates.test.ts`, `src/lib/order-number.test.ts`

**Interfaces:**
- Produces:
  - `formatRupiah(n: number): string` → `"Rp27.000"`.
  - `roundUpToThousand(n: number): number` — bulatkan dulu ke 2 desimal (`Math.round(n*100)/100`) lalu `Math.ceil(x/1000)*1000`.
  - `type CompositionLine = { ingredientId: number; name: string; unit: Unit; quantity: number; pricePerUnit: number; marginPercent: number }`
  - `type PriceBreakdown = { lines: Array<CompositionLine & { cost: number; withMargin: number }>; subtotal: number; price: number }`
  - `calculateMenuPrice(lines: CompositionLine[]): PriceBreakdown` — `cost` dan `withMargin` per baris dibulatkan ke 2 desimal; `subtotal` = Σ withMargin (2 desimal); `price` = `roundUpToThousand(subtotal)`.
  - `isMenuAvailable(lines: Array<{ quantity: number; stock: number }>): boolean` — false jika kosong atau ada `stock < quantity`.
  - `wibDate(d: Date): string` (`YYYY-MM-DD`, Asia/Jakarta), `addDays(date: string, n: number): string`.
  - `formatOrderNumber(n: number): string` → `#001`, `#042`, `#1000`.

- [ ] **Step 1: Tes (assertion persis):**
  - Contoh spec: Ayam 300 × 60 × 10% + Nasi 500 × 12 × 10% → `lines[0].withMargin === 19800`, `lines[1].withMargin === 6600`, `subtotal === 26400`, `price === 27000`.
  - `roundUpToThousand(15100) === 16000`, `roundUpToThousand(15000) === 15000`, `roundUpToThousand(0) === 0`.
  - **Review Focus 1:** bahan qty 1, harga 10000, margin 10 → `price === 11000`.
  - Margin berbeda per bahan: qty 100 harga 10 margin 50 + qty 1 harga 2000 margin 0 → subtotal 3500, price 4000.
  - `isMenuAvailable([])===false`; `[{quantity:300,stock:299}]`→false; `[{quantity:300,stock:300}]`→true.
  - `formatRupiah(27000)==="Rp27.000"`, `formatRupiah(0)==="Rp0"`.
  - **Review Focus 5:** `wibDate(new Date("2026-11-17T16:30:00Z"))==="2026-11-17"` (23.30 WIB); `wibDate(new Date("2026-11-17T17:10:00Z"))==="2026-11-18"` (00.10 WIB). `addDays("2026-11-30", 1)==="2026-12-01"`, `addDays("2026-11-17",-29)==="2026-10-19"`.
  - `formatOrderNumber(1)==="#001"`, `(1000)==="#1000"`.
- [ ] **Step 2:** `npx vitest run src/lib` → FAIL.
- [ ] **Step 3:** Implementasi (formatRupiah pakai `Intl.NumberFormat('id-ID')`, wibDate pakai `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })`).
- [ ] **Step 4:** `npx vitest run src/lib` → PASS.
- [ ] **Step 5:** Commit `feat: rumus harga menu, pembulatan, tanggal WIB`.

---

### Task 3: Service pengaturan, gambar, dan stok

**Files:**
- Create: `src/server/settings.ts`, `src/server/images.ts`, `src/server/ingredients.ts`, `src/server/errors.ts`
- Test: `src/server/ingredients.test.ts`, `src/server/settings.test.ts`

**Interfaces:**
- Consumes: `Db`, `createTestDb`.
- Produces:
  - `class UserError extends Error` (pesan aman ditampilkan ke pengguna, Bahasa Indonesia).
  - `getSettings(db): Promise<Settings>` (buat baris default jika belum ada), `updateSettings(db, patch: Partial<Omit<Settings,'id'>>): Promise<Settings>` — `paperWidth` hanya 58 atau 80.
  - `saveImage(db, { mime, data: Uint8Array }): Promise<string>` — hanya `image/png|jpeg|webp`, maks 1 MB, selain itu `UserError`. `getImage(db, id): Promise<{ mime; data } | null>`.
  - `type IngredientInput = { name: string; unit: Unit; stock: number; pricePerUnit: number; marginPercent: number; lowStockThreshold: number }`
  - `createIngredient(db, input): Promise<Ingredient>`, `updateIngredient(db, id, input: Omit<IngredientInput,'stock'>)`, `restockIngredient(db, id, amount: number)` (amount > 0), `adjustIngredientStock(db, id, newStock: number)` (≥ 0), `deleteIngredient(db, id)`, `listIngredients(db): Promise<Array<Ingredient & { isLow: boolean }>>`, `listLowStock(db)`.
  - `isLow` = `stock <= lowStockThreshold`.

- [ ] **Step 1: Tes:**
  - create lalu list → field sama, `isLow` false saat stock 5000 threshold 2000; setelah `adjustIngredientStock(id, 2000)` → `isLow` true (batas inklusif) dan muncul di `listLowStock`.
  - `restockIngredient(id, 1500)` dari 2000 → 3500. `restockIngredient(id, 0)` → `UserError`.
  - Validasi `createIngredient` → `UserError` untuk: nama kosong, nama duplikat (tidak peka huruf besar), harga < 0, margin < 0, threshold < 0, stok < 0.
  - `deleteIngredient` bahan yang dipakai menu (insert `menuIngredients` langsung) → `UserError("Bahan masih dipakai di menu: …")`; bahan tidak dipakai → terhapus.
  - `getSettings` di DB kosong → `shopName === 'YANBENJO'`; `updateSettings({ paperWidth: 70 })` → `UserError`.
  - `saveImage` dengan mime `text/plain` → `UserError`; data 1.000.001 byte → `UserError`.
- [ ] **Step 2:** `npx vitest run src/server` → FAIL.
- [ ] **Step 3:** Implementasi.
- [ ] **Step 4:** `npx vitest run src/server` → PASS.
- [ ] **Step 5:** Commit `feat: service stok, pengaturan, gambar`.

---

### Task 4: Service menu

**Files:**
- Create: `src/server/menus.ts`
- Test: `src/server/menus.test.ts`

**Interfaces:**
- Consumes: `calculateMenuPrice`, `isMenuAvailable`, `UserError`.
- Produces:
  - `type MenuInput = { name: string; category: string | null; imageId: string | null; active: boolean; composition: Array<{ ingredientId: number; quantity: number }> }`
  - `createMenu(db, input): Promise<number>`, `updateMenu(db, id, input): Promise<void>`
  - `getMenuForAdmin(db, id): Promise<AdminMenu>`; `listMenusForAdmin(db): Promise<AdminMenu[]>` dengan `AdminMenu = { id; name; category; imageId; active; available: boolean; breakdown: PriceBreakdown }`.
  - `listMenusForPublic(db): Promise<PublicMenu[]>` dengan `PublicMenu = { id; name; category; imageUrl: string | null; price: number; available: boolean }` — **hanya** field ini, hanya menu aktif, urut kategori lalu nama. `imageUrl` = `/api/gambar/<id>`.
  - `getMenusForOrder(db, ids: number[]): Promise<Map<number, { name; price; available; active }>>` (dipakai Task 5).

- [ ] **Step 1: Tes:**
  - Buat Ayam (60/gram, margin 10) dan Nasi (12/gram, margin 10), menu "Nasi Ayam" 300 g + 500 g → `listMenusForPublic()[0].price === 27000`.
  - `updateIngredient` harga Ayam jadi 70 → harga publik menu jadi `roundUpToThousand(300*70*1.1 + 6600) === 30000`.
  - Ubah margin Nasi jadi 20 → harga ikut berubah (assert nilai hitungan).
  - Stok Ayam 299 → `available === false` di publik dan admin.
  - Menu `active:false` tidak ada di `listMenusForPublic`, ada di `listMenusForAdmin`.
  - `Object.keys(listMenusForPublic()[0]).sort()` persis `['available','category','id','imageUrl','name','price']`.
  - Validasi `UserError`: nama kosong, komposisi kosong ("Menu harus punya minimal satu bahan"), takaran ≤ 0, bahan duplikat dalam komposisi, `ingredientId` tidak ada.
  - `updateMenu` mengganti komposisi seluruhnya (bahan lama yang tidak dikirim terhapus).
- [ ] **Step 2:** Jalankan → FAIL. **Step 3:** Implementasi. **Step 4:** Jalankan → PASS.
- [ ] **Step 5:** Commit `feat: service menu dengan harga otomatis`.

---

### Task 5: Service pesanan

**Files:**
- Create: `src/server/orders.ts`
- Test: `src/server/orders.test.ts`

**Interfaces:**
- Consumes: `getMenusForOrder`, `wibDate`, `formatOrderNumber`, `UserError`.
- Produces:
  - `type CreateOrderInput = { customerName: string; note?: string | null; serviceType: 'DINE_IN'|'TAKEAWAY'; paymentMethod: 'CASH'|'QRIS'; source: 'PEMBELI'|'KASIR'; items: Array<{ menuId: number; quantity: number }> }`
  - `createOrder(db, input, now = new Date()): Promise<{ id: number; publicToken: string; number: string }>` — harga diambil dari server; item dengan `menuId` sama digabung; token `crypto.randomBytes(24).toString('base64url')`; nomor = max(`dailyNumber`) hari WIB itu + 1 di dalam transaksi, ulang hingga 5× bila bentrok unique.
  - `getPublicOrder(db, token): Promise<PublicOrder | null>` — `{ number, customerName, note, serviceType, paymentMethod, status, total, items: [{ name, quantity, unitPrice }], createdAt, qrisImageUrl: string | null }` (qrisImageUrl hanya jika QRIS).
  - `listOrdersForAdmin(db, { date: string; status?: OrderStatus[] }): Promise<AdminOrder[]>` — urut terbaru dulu; `AdminOrder` = semua kolom order + items + `number`.
  - `markOrderPaid(db, id, { cashReceived?: number }, now = new Date()): Promise<{ warnings: string[] }>` — hanya dari `MENUNGGU_BAYAR` (pakai `UPDATE … WHERE status='MENUNGGU_BAYAR' RETURNING`, kalau 0 baris → `UserError("Pesanan sudah diproses")`); CASH: jika `cashReceived` diisi harus ≥ total; set `paidAt`, `paidDate = wibDate(now)`; kurangi stok per komposisi saat ini × jumlah; `warnings` berisi `"Stok <bahan> menjadi minus (<angka> <satuan>)"` untuk stok yang < 0.
  - `markOrderDone(db, id)` (hanya dari `LUNAS`), `cancelOrder(db, id)` (hanya dari `MENUNGGU_BAYAR`).

- [ ] **Step 1: Tes (setup menu Nasi Ayam Rp27.000 dari Task 4):**
  - Pesanan pertama hari itu → `number === '#001'`, kedua `'#002'`; pesanan dengan `now` keesokan hari WIB → `'#001'` lagi.
  - **Review Focus 2:** `Promise.all` 5× `createOrder` → nomor `#001`–`#005` semua berbeda, tidak ada yang reject.
  - Total = 2 × 27000 = 54000; item `{menuId, 1}` + `{menuId, 1}` digabung jadi quantity 2.
  - **Review Focus 3:** `UserError` untuk: nama `"   "`, nama 41 karakter, catatan 201 karakter, items kosong, quantity 0, quantity 100, quantity 1.5, menu tidak aktif, menu habis, menuId tidak ada. Field harga apa pun di input diabaikan (input tidak punya field harga; tes memastikan total dari server).
  - `markOrderPaid` → status `LUNAS`, stok Ayam berkurang 600 untuk 2 porsi, `paidDate` = `wibDate(now)`.
  - **Review Focus 4:** `markOrderPaid` dua kali → kedua `UserError`, stok hanya berkurang sekali.
  - CASH `cashReceived` 50000 untuk total 54000 → `UserError("Uang diterima kurang dari total")`.
  - Stok tidak cukup saat lunas → tetap `LUNAS`, stok negatif, `warnings.length === 1`.
  - `cancelOrder` pesanan LUNAS → `UserError`; dari MENUNGGU_BAYAR → `BATAL`, stok tidak berubah.
  - `getPublicOrder` token salah → `null`; hasilnya tidak punya key `id`, `publicToken`, atau `cashReceived`; `qrisImageUrl` null untuk CASH.
- [ ] **Step 2:** Jalankan → FAIL. **Step 3:** Implementasi. **Step 4:** Jalankan → PASS.
- [ ] **Step 5:** Commit `feat: service pesanan, pembayaran, pengurangan stok`.

---

### Task 6: Laporan dan riwayat pembayaran

**Files:**
- Create: `src/lib/report.ts`, `src/server/reports.ts`
- Test: `src/lib/report.test.ts`, `src/server/reports.test.ts`

**Interfaces:**
- Produces:
  - `type PaymentSummary = { cash: { total: number; count: number }; qris: { total: number; count: number }; grandTotal: number }`
  - `type MenuSales = { menuId: number; name: string; quantity: number; revenue: number }`
  - `getDailyReport(db, date: string): Promise<{ date; payments: PaymentSummary; menuRanking: MenuSales[] }>` — ranking turun menurut quantity, seri → revenue, lalu nama.
  - `getThirtyDayReport(db, endDate: string): Promise<{ startDate; endDate; payments: PaymentSummary; ranking: MenuSales[]; best: MenuSales | null; worst: MenuSales | null }>` — rentang `addDays(endDate,-29)`..`endDate` inklusif; ranking mencakup **semua menu aktif**, yang tidak terjual quantity 0; menu nonaktif hanya muncul kalau terjual.
  - `getPaymentHistory(db, { from: string; to: string; method?: 'CASH'|'QRIS' }): Promise<{ summary: PaymentSummary; orders: AdminOrder[] }>` — summary selalu menghitung **kedua** metode untuk rentang tanggal (tidak terpengaruh filter metode), daftar order mengikuti filter.
  - Fungsi agregasi murni di `src/lib/report.ts`: `summarizePayments(orders)`, `rankMenus(items, activeMenus)`.

- [ ] **Step 1: Tes:**
  - 2 order CASH (27000, 54000) + 1 QRIS (27000) lunas hari ini, 1 CASH masih `MENUNGGU_BAYAR`, 1 `BATAL` → `cash = {total: 81000, count: 2}`, `qris = {total: 27000, count: 1}`, `grandTotal 108000`.
  - Order `SELESAI` tetap dihitung.
  - **Review Focus 5:** order dibayar `2026-11-17T16:30:00Z` masuk laporan `2026-11-17`; dibayar `2026-11-17T17:10:00Z` masuk `2026-11-18`.
  - 30 hari: penjualan di `endDate-29` masuk, di `endDate-30` tidak; menu aktif tanpa penjualan muncul dengan quantity 0 dan menjadi `worst`; `best` = quantity terbanyak.
  - `getPaymentHistory({ method: 'QRIS' })` → `orders` hanya QRIS, `summary.cash.total` tetap 81000.
- [ ] **Step 2:** Jalankan → FAIL. **Step 3:** Implementasi. **Step 4:** Jalankan → PASS.
- [ ] **Step 5:** Commit `feat: laporan harian, 30 hari, riwayat pembayaran`.

---

### Task 7: Login warung

**Files:**
- Create: `src/server/auth.ts`, `src/middleware.ts`, `scripts/create-user.ts`
- Test: `src/server/auth.test.ts`

**Interfaces:**
- Produces:
  - `createUser(db, username, password): Promise<void>` (username 3–30 karakter `[a-z0-9_]`, password ≥ 8), `verifyCredentials(db, username, password): Promise<{ id; username } | null>`, `changePassword(db, userId, oldPw, newPw)`.
  - `getSession()` (iron-session, cookie `kasir_session`, `SESSION_SECRET` ≥ 32 karakter dari env, `httpOnly`, `sameSite: 'lax'`, `secure` di produksi, umur 12 jam), `requireAdmin(): Promise<{ userId; username }>` — melempar `UserError("Silakan login")` bila tidak ada sesi.
  - `middleware.ts`: semua `/warung/*` kecuali `/warung/login` dan semua `/api/warung/*` tanpa cookie sesi → redirect ke `/warung/login` (API: 401). Middleware hanya pemeriksaan awal; server action tetap memanggil `requireAdmin()`.
  - Script: `npm run user:create -- <username> <password>`.

- [ ] **Step 1: Tes:** `verifyCredentials` benar → objek user; password salah → null; username tidak ada → null; `createUser` username duplikat → `UserError`; password 7 karakter → `UserError`; `passwordHash` di DB tidak sama dengan password asli.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: login akun warung`.

---

### Task 8: Struk dan cetak RawBT

**Files:**
- Create: `src/lib/receipt.ts`
- Test: `src/lib/receipt.test.ts`

**Interfaces:**
- Produces:
  - `buildReceiptLines(order: AdminOrder, opts: { shopName: string; paperWidth: 58 | 80 }): string[]` — setiap baris ≤ 32 (58 mm) atau ≤ 48 (80 mm) karakter; nama menu panjang dipotong ke baris berikutnya. Urutan: nama warung (tengah), garis `-`, `No: #001`, tanggal-jam WIB `17/11/2026 12:05`, `Makan di tempat`/`Dibungkus`, `Nama: …`, garis, per item `Nama Menu` lalu `2 x 27.000      54.000` (rata kanan), garis, `TOTAL  Rp54.000`, `Bayar: CASH`/`QRIS`, untuk CASH lunas dengan `cashReceived`: `Diterima` dan `Kembali`, `Catatan: …` jika ada, status `** LUNAS **` atau `** BELUM LUNAS **` (tengah), `Terima kasih`.
  - `encodeEscPos(lines: string[], opts: { boldFirstLine: true }): Uint8Array` — `ESC @` init, teks ASCII (karakter non-ASCII diganti `?`), `LF` per baris, 3× feed, `GS V 1` potong.
  - `rawbtUrl(bytes: Uint8Array): string` → `"intent:base64," + b64 + "#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;"`.

- [ ] **Step 1: Tes:** contoh order 2 × Nasi Ayam, CASH, diterima 60000 → baris berisi `No: #001`, `TOTAL`, `Rp54.000`, `Kembali`, `6.000`, `** LUNAS **`; semua baris ≤ 32 untuk 58 mm dan ≤ 48 untuk 80 mm; nama menu 40 karakter pecah jadi 2 baris; order `MENUNGGU_BAYAR` → `** BELUM LUNAS **`; catatan muncul bila ada; `encodeEscPos` diawali `[0x1b,0x40]` dan diakhiri `[0x1d,0x56,0x01]`; `rawbtUrl` diawali `intent:base64,` dan base64-nya kembali ke bytes yang sama.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: struk ESC/POS untuk RawBT`.

> Logo di struk ditunda sampai logo tersedia (perlu konversi gambar ke raster ESC/POS). Logo tetap bisa tampil di aplikasi lewat Task 12.

---

### Task 9: Halaman pembeli

**Files:**
- Create: `src/app/(publik)/layout.tsx`, `src/app/(publik)/page.tsx`, `src/app/(publik)/menu/page.tsx`, `src/app/(publik)/menu/actions.ts`, `src/components/OrderForm.tsx`, `src/app/(publik)/pesanan/[token]/page.tsx`, `src/components/OrderStatusLive.tsx`, `src/app/api/pesanan/[token]/route.ts`, `src/app/api/gambar/[id]/route.ts`

**Interfaces:**
- Consumes: `listMenusForPublic`, `createOrder`, `getPublicOrder`, `getSettings`, `getImage`, `formatRupiah`.
- Produces: `<OrderForm menus serviceType source onSubmit />` — komponen klien (dipakai ulang Task 10) berisi daftar menu (foto, nama, harga, tombol +/−, label "Habis"), total berjalan yang selalu terlihat (bar bawah), input Nama pemesan (wajib), Catatan khusus (opsional), pilihan Cash/QRIS, tombol "Pesan Sekarang".

Perilaku:
- `/`: logo/nama YANBENJO, dua tombol besar **Makan di tempat** / **Dibungkus** → `/menu?tipe=DINE_IN|TAKEAWAY` (tipe tidak valid → kembali ke `/`).
- `/menu`: server component memuat menu publik → `OrderForm`. Keranjang disimpan di `sessionStorage` (dibungkus try/catch). Server action `submitOrder` memanggil `createOrder` dengan `source:'PEMBELI'`; `UserError` → pesan tampil di form; sukses → redirect `/pesanan/<token>` dan keranjang dikosongkan.
- `/pesanan/[token]`: nomor besar, nama, rincian, total, status berbahasa Indonesia (`Menunggu bayar`, `Lunas — pesanan sedang disiapkan`, `Selesai`, `Dibatalkan`), petunjuk sesuai metode (spec §3 langkah 5), gambar QRIS jika QRIS dan belum lunas. Polling `/api/pesanan/[token]` tiap 5 detik sampai `SELESAI`/`BATAL`. Tombol **Kembali ke beranda**. Token tidak ditemukan → 404.
- `/api/gambar/[id]`: kirim bytes + `Content-Type`, `Cache-Control: public, max-age=31536000, immutable`.

- [ ] **Step 1:** Buat `scripts/seed-demo.ts` + script npm `seed:demo` (isi: lihat Task 13) memakai `createIngredient`/`createMenu`; jalankan `npm run db:migrate && npm run seed:demo`, lalu `npm run dev`.
- [ ] **Step 2:** Verifikasi di browser lebar 375 px: pilih Dibungkus → tambah 2 menu → total benar → kirim tanpa nama → pesan "Nama pemesan wajib diisi" → isi nama + catatan → QRIS → halaman status `#001` dengan gambar QRIS → kembali ke beranda.
- [ ] **Step 3:** Pastikan respons `/api/pesanan/<token>` tidak memuat field selain `PublicOrder`. `npm run build` sukses, `npm test` hijau.
- [ ] **Step 4:** Commit `feat: halaman pemesanan pembeli`.

---

### Task 10: Halaman kasir — pesanan masuk dan pesanan manual

**Files:**
- Create: `src/app/warung/layout.tsx` (navigasi: Pesanan, Pesanan Baru, Stok, Menu, Riwayat, Laporan, Pengaturan, Keluar), `src/app/warung/login/page.tsx` + `actions.ts`, `src/app/warung/page.tsx`, `src/app/warung/actions.ts`, `src/components/warung/OrderBoard.tsx`, `src/app/api/warung/pesanan/route.ts`, `src/app/warung/pesanan-baru/page.tsx`

**Interfaces:**
- Consumes: `requireAdmin`, `listOrdersForAdmin`, `markOrderPaid`, `markOrderDone`, `cancelOrder`, `createOrder`, `listLowStock`, `getSettings`, `buildReceiptLines`, `encodeEscPos`, `rawbtUrl`, `OrderForm`.

Perilaku:
- Login: form username/password, gagal → "Username atau password salah".
- `/warung`: banner stok menipis (daftar bahan + link ke Stok). Tab: **Menunggu bayar**, **Lunas**, **Selesai/Batal** (hari ini). Kartu pesanan: nomor, nama, tipe, item, **catatan khusus disorot**, total, metode, waktu. Polling `/api/warung/pesanan?date=` tiap 5 detik; pesanan baru → bunyi pendek (Web Audio, perlu tombol "Aktifkan suara" sekali) dan kartu disorot.
- Tombol **Lunas**: untuk CASH buka dialog input "Uang diterima" (opsional) dengan kembalian langsung terhitung; panggil `markOrderPaid`; tampilkan `warnings`; bila `autoPrint` → langsung cetak. Tombol **Selesai**, **Batal** (dengan konfirmasi), **Cetak** (di semua status) → `window.location.href = rawbtUrl(...)`.
- `/warung/pesanan-baru`: `OrderForm` dengan pilihan tipe di atas, `source:'KASIR'`, plus centang **"Langsung tandai lunas"** (default menyala) + input uang diterima untuk CASH.

- [ ] **Step 1:** `npm run user:create -- kasir rahasia123` di DB dev.
- [ ] **Step 2:** Verifikasi di browser: `/warung` tanpa login → redirect ke login; login; pesanan dari Task 9 muncul; buat pesanan baru dari tab lain sebagai pembeli → muncul dalam ≤ 5 detik dengan bunyi; Lunas CASH dengan 60000 → kembalian 6.000 tampil; stok bahan berkurang; Cetak menghasilkan URL `intent:base64,...` (cek di console); pesanan manual "Langsung lunas" masuk tab Lunas.
- [ ] **Step 3:** Panggil server action `markOrderPaid` tanpa cookie (fetch dari halaman logout) → ditolak. `npm run build`, `npm test` hijau.
- [ ] **Step 4:** Commit `feat: halaman kasir pesanan masuk dan pesanan manual`.

---

### Task 11: Halaman stok dan menu

**Files:**
- Create: `src/app/warung/stok/page.tsx` + `actions.ts`, `src/components/warung/IngredientForm.tsx`, `src/app/warung/menu/page.tsx`, `src/app/warung/menu/baru/page.tsx`, `src/app/warung/menu/[id]/page.tsx`, `src/app/warung/menu/actions.ts`, `src/components/warung/MenuForm.tsx`

**Interfaces:**
- Consumes: service Task 3 & 4, `saveImage`, `calculateMenuPrice` (dipakai di klien untuk pratinjau harga langsung).

Perilaku:
- Stok: tabel bahan (nama, stok + satuan, harga/satuan, margin %, batas peringatan, label **Menipis** merah). Form tambah bahan berisi semua field termasuk **Batas peringatan stok** (wajib). Aksi per bahan: Ubah, **Tambah stok**, **Koreksi stok**, Hapus (konfirmasi; tampilkan pesan `UserError` bila masih dipakai).
- Menu: daftar kartu (foto, nama, harga, Aktif/Nonaktif, Tersedia/Habis). **Tambah menu**: nama, kategori, foto (input file → server action → `saveImage`), baris komposisi (pilih bahan, takaran + satuan tampil otomatis, tambah/hapus baris), tabel rincian harga per bahan yang berubah saat diketik, subtotal sebelum dibulatkan dan **harga jual** setelah dibulatkan. Halaman ubah memakai form yang sama + saklar Aktif.

- [ ] **Step 1:** Verifikasi di browser: tambah Ayam (gram, 60, 10%, batas 2000) dan Nasi; tambah menu Nasi Ayam 300 g + 500 g → pratinjau Rp26.400 → harga jual Rp27.000; ubah harga Ayam ke 70 → daftar menu menunjukkan Rp30.000; koreksi stok Ayam ke 1500 → label Menipis + banner di `/warung`; hapus Ayam → pesan "masih dipakai"; nonaktifkan menu → hilang dari `/menu` pembeli.
- [ ] **Step 2:** `npm run build`, `npm test` hijau. Commit `feat: halaman stok dan menu`.

---

### Task 12: Riwayat, laporan, pengaturan

**Files:**
- Create: `src/app/warung/riwayat/page.tsx`, `src/app/warung/laporan/page.tsx`, `src/app/warung/pengaturan/page.tsx` + `actions.ts`, `src/components/warung/PaymentSummaryCards.tsx`

**Interfaces:**
- Consumes: `getPaymentHistory`, `getDailyReport`, `getThirtyDayReport`, `getSettings`, `updateSettings`, `saveImage`, `createUser`, `changePassword`, `qrcode`.

Perilaku:
- Riwayat: filter Dari/Sampai (default hari ini) dan Metode (Semua/Cash/QRIS) lewat query string; kartu ringkasan **Total Cash** dan **Total QRIS** (jumlah transaksi masing-masing) + Total keseluruhan; tabel pesanan dengan detail item yang bisa dibuka.
- Laporan: tab **Harian** (pilih tanggal; kartu Cash/QRIS; tabel peringkat menu dengan porsi & pendapatan) dan **30 Hari** (pilih tanggal akhir; sorotan **Paling laku** dan **Paling tidak laku**; tabel peringkat lengkap; kartu Cash/QRIS periode).
- Pengaturan: nama warung, unggah logo, unggah gambar QRIS (dengan pratinjau), lebar kertas 58/80, saklar cetak otomatis, **QR code halaman pembeli** (`APP_URL` dari env, gambar PNG bisa diunduh untuk ditempel), ganti password, tambah akun warung.
- Logo (jika ada) tampil di header publik dan header warung.

- [ ] **Step 1:** Verifikasi di browser dengan data Task 9–11: angka ringkasan riwayat sama dengan laporan harian; filter QRIS tidak mengubah kartu Total Cash; laporan 30 hari menampilkan menu tanpa penjualan sebagai paling tidak laku; unggah QRIS → tampil di halaman status pesanan pembeli QRIS; QR code mengarah ke `APP_URL`.
- [ ] **Step 2:** `npm run build`, `npm test` hijau. Commit `feat: riwayat pembayaran, laporan, pengaturan`.

---

### Task 13: Data contoh, README, panduan deploy, verifikasi akhir

**Files:**
- Create: `README.md`
- Modify: `.env.example`, `scripts/seed-demo.ts` (dibuat di Task 9)

Isi:
- `seed:demo` (dipastikan lengkap): ±6 bahan (Nasi gram, Ayam gram, Telur butir, Minyak ml, Tempe gram, Es teh pcs) dan 4 menu dengan komposisi; aman dijalankan ulang (lewati yang sudah ada).
- README (Bahasa Indonesia): menjalankan lokal (`npm install`, salin `.env.example`, `npm run db:migrate`, `npm run user:create`, `npm run dev`); env (`DATABASE_URL`, `SESSION_SECRET`, `APP_URL`); deploy ke Vercel + Postgres terkelola (Neon/Supabase) langkah demi langkah; menyiapkan HP kasir: pasang **RawBT**, pasangkan printer iWare via Bluetooth, pilih printer di RawBT, uji cetak; mencetak QR code untuk ditempel.

- [ ] **Step 1:** `npm test` → semua PASS; `npm run build` → sukses; `npm run lint` → tanpa error.
- [ ] **Step 2:** Uji ujung-ke-ujung di browser 375 px dari DB kosong: seed → login → pesanan pembeli QRIS & CASH → lunas → selesai → riwayat & laporan sesuai.
- [ ] **Step 3:** Commit `docs: README, data contoh, panduan deploy`.
