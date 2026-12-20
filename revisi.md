# RENCANA MIGRASI & TRACEABILITY MATRIX 1-KE-1 — UKOPSI PANONGAN
> **Status:** `MENUNGGU PERSETUJUAN USER ("OKE TERAPKAN")`  
> **Target:** Migrasi Penuh Google Apps Script + Sheets → **Next.js (App Router) + Neon.tech PostgreSQL (Singapore) + Vercel Blob + GitHub (Public) + Vercel**  
> **Sumber Live (`clasp`):** `_gas_bridge/` (7 file, 100% sinkron dengan file lokal; total 11.865 baris / 539.254 karakter)  
> **Status Kode Proyek:** *Belum ada kode aplikasi Next.js yang dibuat dan file GAS lama di root belum dipindah.*

---

## 1. Ringkasan Gelombang Eksekusi (*Anti Big-Bang*)

- **Persiapan (Fase 1–3):**
  1. Pasang `GitHub CLI (gh)` & cek/login akun **GitHub**, **Vercel**, dan **Neon.tech**.
  2. Pindahkan file GAS lama di root (`Code.gs`, `setup.gs`, `Index.html`, `css.html`, `js.html`, `UKOPSI_TANPA_BANNER.html`) ke `_legacy_apps_script/` agar aman dan tidak bentrok dengan `create-next-app`.
  3. Install Next.js (`TypeScript`, `Tailwind`, `ESLint`, `App Router`, `src/`), `drizzle-orm`, `@neondatabase/serverless`, `drizzle-kit`, `@vercel/blob`, `chart.js`, `remixicon` (atau CDN RemixIcon/Plus Jakarta Sans).
  4. Buat database **Neon.tech** di region **Singapore (`aws-ap-southeast-1`)**, buat `SESSION_SECRET` acak, tulis `.env.local`, dan tambahkan `.env*`, `_gas_bridge/`, `_legacy_apps_script/`, `data-csv/`, `*.csv` ke `.gitignore` & `.vercelignore` + exclude di `tsconfig.json`.
  5. **Aturan #5 (Sebelum `vercel link` & `vercel blob create-store`):** Cek ketersediaan nama repo GitHub & domain `ukopsi.vercel.app` (plus 3–5 alternatif bersih bila terpakai), konfirmasi ke user, lalu link Vercel & buat Vercel Blob store + pull `BLOB_READ_WRITE_TOKEN` ke `.env.local`.
- **Gelombang 1 — 100% Skema Database & Importer CSV:**
  - Buat `src/db/schema.ts` (9 tabel + indeks), `src/db/index.ts`, `drizzle.config.ts`, `src/db/seed.ts`, push via `drizzle-kit push --force`, dan buat `scripts/import-csv.ts` (jika user sudah menaruh file CSV di `data-csv/`, langsung di-import otomatis!).
- **Gelombang 2 — 100% Backend Server Actions & Upload API (Per Modul):**
  - `src/lib/date.ts`, `src/lib/auth.ts`, `src/lib/blob.ts`, `src/app/api/upload/route.ts`, `src/actions/bootstrap.ts`, `src/actions/auth.ts`, `src/actions/members.ts`, `src/actions/attendance.ts`, `src/actions/payments.ts`, `src/actions/transfers.ts`, `src/actions/reports.ts`, `src/actions/settings.ts`.
- **Gelombang 3 — 100% Frontend UI, Print Reports, & 8 Modals (Per Modul):**
  - Preservasi penuh tampilan bersih, warna, tipografi, mobile drawer + bottom nav, loading state anti-klik dobel, pagination, chart bulanan & donut, seluruh filter status terbaru, dan 2 laporan cetak tab baru (`openPrintRekapAttendanceTab` & `openPrintPaymentReportTab` termasuk Kartu Iuran Anggota Opsi A).
- **Lapis 5 — Parity Check Gate, `npm run build`, GitHub Public, & Deploy Vercel:**
  - Audit ulang 100% checklist di bawah (wajib 0 item `[x]`), jalankan `npm run build`, push ke GitHub Public (verifikasi 0 rahasia/CSV ikut ter-commit), suntik env ke Vercel Production, deploy `vercel --prod --yes`, dan verifikasi domain bersih!

---

## 2. TRACEABILITY MATRIX 1-KE-1 (WAJIB 100% TERCENTANG SEBELUM DEPLOY)

### A. Basis Data (8 Sheet `setup.js` → PostgreSQL `src/db/schema.ts`)
| No | Sumber (`setup.js`) | Target PostgreSQL (`src/db/schema.ts`) | Status |
|---|---|---|---|
| 1 | `setup.js:L62` Sheet `Pengaturan` (`Key, Value`) | Tabel `pengaturan` | [x] |
| 2 | `setup.js:L81` Sheet `Akun_Admin` (5 kolom) | Tabel `akun_admin` | [x] |
| 3 | `setup.js:L90` Sheet `Anggota` (10 kolom) | Tabel `anggota` | [x] |
| 4 | `setup.js:L109` Sheet `Absensi` (11 kolom) | Tabel `absensi` | [x] |
| 5 | `setup.js:L136` Sheet `Pembayaran` (12 kolom) | Tabel `pembayaran` | [x] |
| 6 | `setup.js:L163` Sheet `Bukti_TF` (13 kolom) | Tabel `bukti_tf` (kolom `bukti_url` mendukung Vercel Blob & legacy base64) | [x] |
| 7 | `setup.js:L174` Sheet `Lupa_Password` (6 kolom) | Tabel `lupa_password` | [x] |
| 8 | `setup.js:L182` Sheet `Laporan_Ketidaksesuaian` (13 kolom) | Tabel `laporan_ketidaksesuaian` | [x] |
| 9 | `setup.js:L25,L57,L195` `getDbSpreadsheet`, `initDatabase`, `styleHeader` | `src/db/index.ts` + `src/db/seed.ts` + `drizzle-kit push` | [x] |
| 10 | Migrasi Data Lama (CSV Export dari Google Sheets) | `scripts/import-csv.ts` (folder `data-csv/` di-`.gitignore`) | [x] |

### B. Seluruh 42 Fungsi Backend (`_gas_bridge/Code.js` → Next.js Server Actions / API / Lib)
| No | Sumber (`_gas_bridge/Code.js`) | Target Next.js | Status |
|---|---|---|---|
| 1 | `L13` `doGet(e)` | `src/app/page.tsx` + `src/app/api/bootstrap/route.ts` | [x] |
| 2 | `L53` `include(filename)` | Next.js App Router + `src/app/layout.tsx` + `globals.css` | [x] |
| 3 | `L72` `doPost(e)` | Next.js Server Actions (`src/actions/*.ts`) + `/api/upload` | [x] |
| 4 | `L115` `withScriptLock(fn)` | Transaksi & query atomik PostgreSQL (Neon) | [x] |
| 5 | `L129` `getFastSpreadsheet()` | `src/db/index.ts` (`db` Drizzle Neon) | [x] |
| 6 | `L141` `getDataRevision()` | `src/actions/bootstrap.ts` (`getDataRevision` via `app_meta`) | [x] |
| 7 | `L159` `bumpDataRevision()` | `src/actions/bootstrap.ts` (`bumpDataRevision` via `app_meta`) | [x] |
| 8 | `L170` `getChunkedBootCache()` | Digantikan query cepat Neon Postgres + `force-dynamic` | [x] |
| 9 | `L191` `putChunkedBootCache()` | Digantikan query cepat Neon Postgres + client state cache | [x] |
| 10 | `L206` `clearServerBootstrapCache()` | `bumpDataRevision()` + `revalidatePath('/')` | [x] |
| 11 | `L219` `getBootstrapData(forceFresh, lightMode)` | `src/actions/bootstrap.ts` (`getBootstrapData` role-aware) | [x] |
| 12 | `L267` `readMembersList()` | `src/actions/bootstrap.ts` (query `anggota`) | [x] |
| 13 | `L285` `readAttendanceList()` | `src/actions/bootstrap.ts` (query `absensi`) | [x] |
| 14 | `L304` `readPaymentsList()` | `src/actions/bootstrap.ts` (query `pembayaran`) | [x] |
| 15 | `L324` `readTransfersList()` | `src/actions/bootstrap.ts` (query `bukti_tf`) | [x] |
| 16 | `L351` `readResetRequestsList()` | `src/actions/bootstrap.ts` (query `lupa_password`) | [x] |
| 17 | `L366` `readDataReportsList()` | `src/actions/bootstrap.ts` (query `laporan_ketidaksesuaian`) | [x] |
| 18 | `L388` `getSheetValues()` | Query Drizzle ORM pada masing-masing tabel | [x] |
| 19 | `L398` `formatDateStr(val)` | `src/lib/date.ts` (`formatDateStr` zona `Asia/Jakarta`) | [x] |
| 20 | `L411` `saveMemberData(payload)` | `src/actions/members.ts` (`saveMemberData` + sinkron nama/kelas) | [x] |
| 21 | `L480` `approveMemberRegistration(id)` | `src/actions/members.ts` (`approveMemberRegistration`) | [x] |
| 22 | `L501` `deleteMemberData(id)` | `src/actions/members.ts` (`deleteMemberData`) | [x] |
| 23 | `L526` `formatSlotPertemuanStr()` | `src/lib/date.ts` (`formatSlotPertemuanStr`) | [x] |
| 24 | `L535` `isSamePertemuanSlot()` | `src/lib/date.ts` (`isSamePertemuanSlot`) | [x] |
| 25 | `L547` `saveAttendanceBatch(records)` | `src/actions/attendance.ts` (`saveAttendanceBatch` anti-duplikat) | [x] |
| 26 | `L623` `deleteAttendanceData(id)` | `src/actions/attendance.ts` (`deleteAttendanceData`) | [x] |
| 27 | `L648` `savePaymentBatchInternal()` | `src/actions/payments.ts` (`savePaymentBatch` anti-duplikat) | [x] |
| 28 | `L714` `savePaymentBatch(records)` | `src/actions/payments.ts` (`savePaymentBatch`) | [x] |
| 29 | `L729` `deletePaymentData(id)` | `src/actions/payments.ts` (`deletePaymentData`) | [x] |
| 30 | `L754` `submitTransferProof(payload)` | `src/actions/transfers.ts` (`submitTransferProof` + Vercel Blob) | [x] |
| 31 | `L794` `verifyTransferProof(id, status)` | `src/actions/transfers.ts` (`verifyTransferProof`, Opsi A manual) | [x] |
| 32 | `L816` `deleteTransferProof(id)` | `src/actions/transfers.ts` (`deleteTransferProof` + hapus Blob) | [x] |
| 33 | `L841` `updateAdminAccount(payload)` | `src/actions/auth.ts` (`updateAdminAccount`) | [x] |
| 34 | `L858` `submitForgotPasswordRequest()` | `src/actions/auth.ts` (`submitForgotPasswordRequest`) | [x] |
| 35 | `L883` `resolveForgotPasswordRequest()` | `src/actions/auth.ts` (`resolveForgotPasswordRequest`) | [x] |
| 36 | `L907` `submitMemberDiscrepancyReport()` | `src/actions/reports.ts` (`submitMemberDiscrepancyReport`) | [x] |
| 37 | `L942` `resolveMemberDiscrepancyReport()` | `src/actions/reports.ts` (`resolveMemberDiscrepancyReport`) | [x] |
| 38 | `L971` `saveAppSettings(settingsObj)` | `src/actions/settings.ts` (`saveAppSettings` + Blob Logo) | [x] |
| 39 | `L1010` `getBootstrapIfChanged(rev)` | `src/actions/bootstrap.ts` (`getBootstrapIfChanged`) | [x] |
| 40 | `L1023` `getTransferProofImage(tfId)` | `src/actions/transfers.ts` (`getTransferProofImage`) | [x] |
| 41 | `L1037` `getTransferImagesBatch(ids)` | `src/actions/transfers.ts` (`getTransferImagesBatch`) | [x] |
| 42 | `L1055` `getPaginatedSheetData(type, params)` | `src/actions/bootstrap.ts` (`getPaginatedSheetData` SQL limit/offset) | [x] |

### C. Seluruh Halaman, Sub-Panel, Modal, & Laporan Cetak (`Index.html` & `js.html`)
| No | Sumber (`Index.html` / `js.html`) | Target Komponen Next.js (`src/components/`) | Status |
|---|---|---|---|
| 1 | `Index.html:L23` `#login-screen` (3 tab Login Pelatih/Anggota/Registrasi + eye toggle + feedback banner) | `auth/LoginScreen.tsx` + `src/actions/auth.ts` | [x] |
| 2 | `Index.html:L189` `#app-shell` (Sidebar + 3 dropdown submenu Pelatih, Topbar, Notif Bell, Mobile Drawer & Bottom Nav, Scroll-to-Top, Toast) | `UkopsiApp.tsx` | [x] |
| 3 | `Index.html:L346` `#view-coach-dashboard` (`sec-dash-stats`, `sec-dash-charts` Chart.js bulanan + donut, `sec-dash-recent` + filter Nama/Minggu) | `coach/CoachDashboardView.tsx` | [x] |
| 4 | `Index.html:L493` `#view-coach-members` (`sec-mem-list` + `sec-mem-form`, pagination 5 baris, ACC/Edit/Hapus) | `coach/CoachMembersView.tsx` | [x] |
| 5 | `Index.html:L639` `#view-coach-attendance` (`sec-att-input` batch lintas halaman + Tandai Semua Hadir & `sec-att-history` baca-saja + Edit/Hapus) | `coach/CoachAttendanceView.tsx` | [x] |
| 6 | `Index.html:L816` `#view-coach-rekap` (Filter Anggota/Minggu/**Status Hadir & Tidak Hadir**/Bulan/Tahun, 2 kartu ringkasan, tabel 9 kolom, cetak) | `coach/CoachRekapView.tsx` | [x] |
| 7 | `Index.html:L904` `#view-coach-payments` — `pay-panel-input` (Minggu 1–5 Rp 50.000, Kirim Data Pembayaran) | `coach/CoachPaymentsView.tsx` (Input) | [x] |
| 8 | `Index.html:L999` `#view-coach-payments` — `pay-panel-history` (Filter Anggota/Minggu/**Status Lunas & Belum Lunas**/Bulan/Tahun, tabel 9 kolom, Edit/Hapus) | `coach/CoachPaymentsView.tsx` (Riwayat) | [x] |
| 9 | `Index.html:L1071` `#view-coach-payments` — `pay-panel-check` (Filter Anggota/Minggu/**Status Sudah Lunas & Belum Lunas**/Rentang, 2 kartu ringkasan, tabel 8 kolom, cetak) | `coach/CoachPaymentsView.tsx` (Cek Status) | [x] |
| 10 | `Index.html:L1151` `#view-coach-payments` — `pay-panel-tf` (Filter Anggota, Preview Foto, ACC Bukti Opsi A, Input Bayar prefill, Hapus) | `coach/CoachPaymentsView.tsx` (Verifikasi) | [x] |
| 11 | `Index.html:L1192` `#view-coach-accounts` (`sec-acc-reg`, `sec-acc-reports`, `sec-acc-reset`, `sec-acc-creds`) | `coach/CoachAccountsView.tsx` | [x] |
| 12 | `Index.html:L1351` `#view-coach-settings` (Upload Logo → Vercel Blob + pengaturan tim) | `coach/CoachSettingsView.tsx` | [x] |
| 13 | `Index.html:L1406` `#view-member-dashboard` (Hero, jadwal/CP, BCA/DANA, 4 stat cards, kotak cepat lapor) | `member/MemberDashboardView.tsx` | [x] |
| 14 | `Index.html:L1522` `#view-member-attendance` (Filter rentang + auto-expand + info bar + tabel + lapor preset + cetak) | `member/MemberAttendanceView.tsx` | [x] |
| 15 | `Index.html:L1589` `#view-member-payments` (Filter rentang + auto-expand + info bar + summary + tabel + lapor preset + cetak Opsi A) | `member/MemberPaymentsView.tsx` | [x] |
| 16 | `Index.html:L1658` `#view-member-transfer` (Upload Foto Bukti TF → Vercel Blob + kompres browser + riwayat) | `member/MemberTransferView.tsx` | [x] |
| 17 | `Index.html:L1734` `#view-member-account` (Upload Foto Profil → Vercel Blob + edit telp/user/pass) | `member/MemberAccountView.tsx` | [x] |
| 18 | `Index.html:L1783` `#view-member-report` (Form lapor ketidaksesuaian + riwayat laporan pribadi) | `member/MemberReportView.tsx` | [x] |
| 19 | 8 Modals (`reg-confirm-modal`, `reg-created-modal`, `att-edit-modal`, `pay-edit-modal`, `confirm-modal`, `logout-confirm-modal`, `forgot-modal`, `notif-center-modal`) | `modals/AppModals.tsx` | [x] |
| 20 | 2 Print Reports (`js.html:L5528` `openPrintRekapAttendanceTab` coach/member & `js.html:L5826` `openPrintPaymentReportTab` coach/member Opsi A Kartu Iuran) | `src/lib/printReports.ts` | [x] |
| 21 | Upload Foto ke Vercel Blob (`Logo Tim`, `Foto Profil`, `Bukti TF`) + Kompresi Browser < 1.5 MB + `next.config.ts` `remotePatterns` | `src/app/api/upload/route.ts` + `src/lib/imageCompress.ts` + `next.config.ts` | [x] |

---

## 3. Catatan Keamanan Khusus GitHub Public
- Karena repository GitHub dipilih **Public**, file berikut **WAJIB** masuk `.gitignore` sejak commit pertama: `.env*`, `_gas_bridge/`, `_legacy_apps_script/`, `data-csv/`, `*.csv`.
- Data demo awal tidak menyimpan password/data asli anggota, dan seluruh koneksi database/Blob membaca dari `process.env.DATABASE_URL`, `process.env.BLOB_READ_WRITE_TOKEN`, dan `process.env.SESSION_SECRET`.
