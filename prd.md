# PRD & MASTER CONTEXT: UKOPSI PANONGAN — Migrasi GAS ke Next.js + Vercel + Neon + Vercel Blob

## ZONA ATAS: REVERSE-PRD & SPESIFIKASI PRODUK (HASIL BEDAH `_gas_bridge/`)

### 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** UKOPSI PANONGAN — Sistem Absensi & Pembayaran Pencak Silat
- **Sumber Migrasi:** Google Apps Script + Google Sheets (8 tab), ditarik *real-time* via `clasp` ke `_gas_bridge/` (7 file, 100% identik dengan salinan lokal; total ~539rb karakter / ~11.865 baris).
- **Masalah yang Diselesaikan:** Memindahkan seluruh sistem absensi mingguan (`Minggu 1–5` & `Pertemuan 1–5`), tagihan iuran latihan Rp 50.000/minggu, verifikasi bukti transfer anggota, laporan ketidaksesuaian data, reset akun, serta cetak laporan dari ekosistem Google Apps Script (lambat, terbatas kuota/iframe banner, batas 50.000 karakter sel gambar base64) menjadi Web App modern yang cepat, aman, tanpa banner Apps Script, dan scalable.

### 2. Peran Pengguna & Seluruh Halaman (13 View + Login/Registrasi)
1. **Halaman Awal (`WelcomeScreen`) & Gerbang Autentikasi (`LoginScreen`)**:
   - **`WelcomeScreen`** (muncul pertama kali sebelum login & saat logout; jika sesi aktif langsung masuk dashboard): kartu biru navy seragam dengan Header Logo/Judul/Subjudul, Sambutan, Opsi 1 (*Sudah Punya Akun?* → tombol **Masuk ke Halaman Login** default tab `Login Pelatih`), pemisah **ATAU**, Opsi 2 (*Belum Punya Akun?* → kotak info biru muda, tombol **Registrasi Akun Baru** langsung membuka tab `Registrasi`, tombol hijau WhatsApp **Tanya Admin via WhatsApp** ke `6285216439758` tab baru), dan footer IPSI Kabupaten Tangerang.
   - **`LoginScreen`**: 3 Tab sejajar: **`Login Pelatih`**, **`Login Anggota`**, dan **`Registrasi`** + tombol **`← Kembali`** di sudut kiri atas header (kembali ke `WelcomeScreen`), ikon mata password, banner notifikasi animasi, tombol **Lupa Username / Password** → modal `#forgot-modal`, serta persetujuan bergabung & ketentuan iuran Rp 50.000/minggu → `#reg-confirm-modal` & `#reg-created-modal`.
2. **Pelatih / Admin (`role: 'pelatih'`) — 7 View + Submenu Dropdown**:
   - `Dashboard Statistik` (`view-coach-dashboard`): Mini pill 3 seksi, banner pemberitahuan admin (Laporan, Registrasi Pending, Lupa Password, Bukti TF), hero identitas tim, 4 kartu statistik, grafik kehadiran per bulan (Chart.js + filter tahun), donut kas, tabel Absensi Terakhir (filter Nama & Minggu Ke).
   - `Daftar Anggota` (`view-coach-members`): Dropdown 2 submenu — **`Daftar Anggota`** (cari nama/telp/username, filter kelas, pagination default 5 baris, tombol ACC / Edit / Hapus) & **`Tambah Anggota`** / **`Edit Data Anggota`**.
   - `Absensi Anggota` (`view-coach-attendance` & `view-coach-rekap`): Dropdown 3 submenu:
     - **`Input Absensi`**: Tanggal, Bulan, Tahun, Filter Anggota, tombol pilihan `Minggu 1–5` & `Pertemuan 1–5`, tombol *Tandai Semua Hadir*, status `HADIR` / `IZIN` + keterangan lintas halaman pagination (`attFormDrafts`), konfirmasi simpan batch.
     - **`Rekap Absensi`**: Filter Nama Anggota, Minggu Ke, **`Filter Status`** (`Semua Status`, `Hadir`, `Tidak Hadir`), Dari Bulan, Sampai Bulan, Tahun, 2 kartu ringkasan (`KETERANGAN HADIR` & `KETERANGAN TIDAK HADIR`), tabel 9 kolom + pagination, tombol **Buka Preview & Cetak di Tab Baru** (ikut filter status).
     - **`Data & Edit Absensi`**: Filter Nama, Minggu Ke, rentang bulan & tahun, tabel baca-saja + tombol `Edit` (modal `#att-edit-modal`) & `Hapus`.
   - `Pembayaran (50rb/Mgg)` (`view-coach-payments`): Banner aturan Rp 50.000/minggu + dropdown 4 submenu:
     - **`Input`**: Tanggal Mulai, Bulan, Tahun, Anggota, pilihan `Minggu Ke 1–5 (Rp 50.000)`, status `LUNAS` / `BELUM LUNAS`, keterangan, konfirmasi *Ya, Kirim & Simpan*.
     - **`Riwayat / Edit`**: Filter Nama, Minggu Ke, **`Filter Status`** (`Semua Status`, `Lunas`, `Belum Lunas`), Bulan, Tahun, tabel 9 kolom baca-saja + tombol `Edit` (modal `#pay-edit-modal` tanpa input keterangan) & `Hapus`.
     - **`Cek Status`**: Filter Nama, Minggu Ke, **`Filter Status`** (`Semua Status`, `Sudah Lunas`, `Belum Lunas`), rentang Bulan/Tahun Mulai–Akhir, 2 kartu ringkasan (`KETERANGAN LUNAS` & `KETERANGAN BELUM LUNAS`), tabel 8 kolom kronologis + pagination, tombol **Buka Preview & Cetak Pembayaran di Tab Baru** (ikut filter status).
     - **`Verifikasi`**: Filter Nama Anggota, thumbnail bukti TF klik preview tab baru, tombol **`ACC Bukti`** (manual, **TIDAK auto-lunas** — Opsi A), **`Input Bayar`** (prefill ke panel Input), dan **`Hapus`**.
   - `Akun Admin & Anggota` (`view-coach-accounts`): Mini pill 4 seksi — ACC Pendaftaran Baru, Laporan Ketidaksesuaian Data (+ tombol *Cek di Pembayaran/Absensi* & *Sudah Diperbaiki*), Lupa Username/Password (+ tombol *Pilih & Reset*), Ganti Akun Admin & Reset Akun Anggota.
   - `Pengaturan Tim` (`view-coach-settings`): Upload Logo Tim (Vercel Blob), Nama Team, Subjudul, Jadwal Latihan, CP Pelatih, No. Rekening BCA, No. DANA.
   - Plus: Topbar notifikasi lonceng (`#notif-center-modal`), tombol **Sinkronkan**, **Layar Penuh**, **Logout** (`#logout-confirm-modal`), navigasi bawah khusus mobile (`#mobile-bottom-nav-pelatih`), dan tombol melayang **Kembali ke Atas**. *(Tombol "Hapus Banner Atas" / `openBannerFreeWindow` otomatis ditiadakan karena Next.js di Vercel tidak memiliki banner Google Apps Script).*
3. **Anggota (`role: 'anggota'`) — 6 View**:
   - `Halaman Utama` (`view-member-dashboard`): Hero profil, jadwal & CP Pelatih, rekening BCA & DANA, 4 kartu statistik pribadi, kotak cepat Lapor Ketidaksesuaian.
   - `Lihat & Cetak Absensi` (`view-member-attendance`): Filter rentang bulan/tahun + auto-expand + info bar, tabel absensi pribadi + tombol *Laporkan ke Admin* preset, tombol **Preview & Cetak Absensi**.
   - `Cek Status Pembayaran` (`view-member-payments`): Filter rentang bulan/tahun + auto-expand + info bar, 2 kartu ringkasan pribadi, tabel pembayaran + tombol *Laporkan ke Admin*, tombol **Preview & Cetak Bukti Pembayaran (Kartu Iuran Matriks Minggu 1–5 — Opsi A)**.
   - `Upload Bukti TF` (`view-member-transfer`): Bulan, Tahun, Metode Transfer, Upload Foto Bukti TF (auto-kompres browser < 1.5 MB → Vercel Blob), Catatan, tabel riwayat kiriman.
   - `Lapor ke Admin` (`view-member-report`): Kategori, Bulan, Tahun, Minggu Ke, Pertemuan Ke, Detail, tabel riwayat laporan pribadi.
   - `Akun & Foto Profil` (`view-member-account`): Upload Foto Profil (Vercel Blob), edit No. Telp, Username, Password.

### 3. Arsitektur Target (Hasil Pilihan User)
- **Framework:** Next.js (App Router, TypeScript, Tailwind CSS, `src/` directory, `export const dynamic = "force-dynamic"`).
- **Database:** **Neon.tech PostgreSQL** (wajib region **Singapore `aws-ap-southeast-1`**) + **Drizzle ORM** (`@neondatabase/serverless`).
- **Storage Foto/File:** **Vercel Blob** (`@vercel/blob`, public store, domain `*.public.blob.vercel-storage.com` didaftarkan di `next.config.ts`) + kompresi otomatis di browser (< 1.5 MB) + kompatibilitas mundur (*backward-compatible*) untuk foto base64 lama hasil import CSV.
- **Hosting & Repo:** **Vercel** (target domain yang diajukan user: `ukopsi.vercel.app` — akan dicek ketersediaannya sebelum link/deploy sesuai Aturan #5) & **GitHub Public** (seluruh file `.env*`, `_gas_bridge/`, `_legacy_apps_script/`, dan `data-csv/*.csv` diproteksi ketat di `.gitignore`).
- **Migrasi Data Lama:** Script importer CSV (`scripts/import-csv.ts`) untuk memindahkan data dari 8 tab Google Sheets ke Neon PostgreSQL secara idempoten.
- **Sesi & Keamanan:** Cookie sesi `HttpOnly` bertanda tangan HMAC (`ukopsi_session`), otorisasi berbasis role di server (Anggota hanya menerima data miliknya sendiri, tidak menerima data anggota lain maupun akun admin).

### 4. Desain Basis Data PostgreSQL (`src/db/schema.ts`)
Semua 8 tab Google Sheets dipetakan 1-ke-1 ke tabel PostgreSQL dengan tipe data tepat (`text`, `integer`, `timestamptz`) dan indeks B-tree pada kolom pencarian/filter:
1. `pengaturan`: `key` (PK), `value` (`text`), `updated_at` (`timestamptz`).
2. `akun_admin`: `username` (PK), `password` (`text`), `nama_pelatih` (`text`), `role` (`text`, default `'pelatih'`), `updated_at` (`timestamptz`).
3. `anggota`: `id` (PK), `nama`, `kelas`, `jenis_kelamin`, `no_telp`, `status`, `username`, `password`, `foto` (URL Vercel Blob atau legacy base64), `tanggal_daftar`, `updated_at` — *Index:* `status`, `kelas`, `username`.
4. `absensi`: `id` (PK), `tanggal` (`yyyy-MM-dd`), `bulan` (`integer`), `tahun` (`integer`), `pertemuan` (`Minggu X | Pertemuan Y`), `id_anggota`, `nama`, `kelas`, `status_kehadiran`, `keterangan`, `updated_at` — *Index:* `(tahun, bulan)`, `id_anggota`, `status_kehadiran`.
5. `pembayaran`: `id` (PK), `tanggal_mulai` (`yyyy-MM-dd`), `bulan` (`integer`), `tahun` (`integer`), `pertemuan` (`Minggu X | Pertemuan Y`, hanya kompatibilitas tampilan kolom `Pertemuan` di `Riwayat / Edit`), `id_anggota`, `nama`, `kelas`, `nominal` (`integer`, default `50000`), `status_pembayaran`, `keterangan`, `kunci_pembayaran` (`text`, default `''`, format `ID_Anggota_Tahun_Bulan_MingguNum` tanpa Pertemuan), `sumber` (`text`, default `''`: `'absensi'` | `'manual'` | `''` legacy), `updated_at` — *Index:* `(tahun, bulan)`, `id_anggota`, `status_pembayaran`, `kunci_pembayaran` (non-unique agar 17 pasangan historis Nov 2026 tetap utuh).
6. `bukti_tf`: `id` (PK), `tanggal_upload`, `id_anggota`, `nama`, `kelas`, `bulan` (`integer`), `tahun` (`integer`), `pertemuan` (default `'-'`), `nominal` (`integer`), `metode`, `catatan`, `bukti_url` (URL Vercel Blob atau legacy base64), `status_verifikasi`, `created_at` — *Index:* `id_anggota`, `status_verifikasi`, `(tahun, bulan)`.
7. `lupa_password`: `id` (PK), `waktu`, `nama_anggota`, `no_telp`, `keterangan`, `status`, `created_at` — *Index:* `status`.
8. `laporan_ketidaksesuaian`: `id` (PK), `waktu`, `id_anggota`, `nama_anggota`, `kelas`, `no_telp`, `kategori`, `bulan` (`integer`), `tahun` (`integer`), `pertemuan`, `keterangan`, `status`, `updated_at` — *Index:* `id_anggota`, `status`.
9. `app_meta`: `key` (PK, misal `'data_rev'`), `value` (`text`), `updated_at` (`timestamptz`) — pengganti `PropertiesService`/`CacheService` untuk smart polling ringan.

### 5. Aturan Validasi & Logika Khusus (100% Dipertahankan)
- Iuran Rp 50.000/minggu (`Minggu 1–5`, `Pertemuan 1–5`), hadir 1x tetap dihitung penuh.
- Registrasi mandiri → wajib centang persetujuan ketentuan latihan & iuran → status awal `Menunggu ACC Admin` → belum bisa login sebelum di-ACC Pelatih.
- Verifikasi Bukti TF (Opsi A): `ACC Bukti` hanya mengubah status bukti TF menjadi `Bukti Diterima (Dicek Pelatih)` tanpa otomatis mencatat Lunas di `pembayaran`; tombol `Input Bayar` mengisi form Input Pembayaran.
- Anti-duplikat & sinkronisasi otomatis Absensi ↔ Pembayaran (`src/lib/paymentSync.ts`):
  - Kunci unik pembayaran 4 komponen **tanpa Pertemuan**: `kunci_pembayaran = ID_Anggota_Tahun_Bulan_MingguNum` (contoh: `ANG-5812_2026_12_1`).
  - Minimal 1× `Hadir` dalam 1 minggu (Pertemuan 1–5) → buat tepat 1 tagihan `Rp 50.000` (`Belum Lunas`, `keterangan: "Otomatis dari Absensi"`, `sumber: "absensi"`, ID deterministik `PAY-AUTO-<kunci>`). Full `Izin` → tidak membuat tagihan. Jika sudah ada (`Belum Lunas`/`Lunas`) → dilewati tanpa menimpa tanggal pertama, nominal, status, maupun metode bayar.
  - Koreksi `Hadir → Izin` (atau edit pindah minggu/bulan) yang menyisakan `0` `Hadir` pada minggu tersebut → hapus otomatis **hanya** jika `status !== "Lunas"` **dan** `sumber === "absensi"`; jika `Lunas`, `manual`, atau data lama `""` → **tidak** dihapus otomatis & tampilkan peringatan khusus pada pop-up konfirmasi.
  - Input/edit manual di `Pembayaran > Input` atau `Riwayat / Edit` melakukan upsert berdasarkan `kunci_pembayaran` dan menandai `sumber: "manual"` (dilindungi dari hapus otomatis absensi). Form `Pembayaran > Input` menampilkan indikator info jika minggu terpilih sudah memiliki tagihan/pembayaran dan pop-up peringatan khusus bila status sudah `LUNAS`.
- Anti-duplikat saat simpan/edit Absensi: cocokkan prioritas `id` lalu bersihkan bentrokan slot `(bulan, tahun, minggu, pertemuan, anggota)`.
- Data lama tidak pernah dihapus/dimodifikasi massal (termasuk 17 pasangan duplikat historis Nov 2026 di tabel `pembayaran`).
- Sinkronisasi otomatis perubahan `nama` & `kelas` anggota ke tabel `absensi` dan `pembayaran`.
- Pencatatan waktu baku zona `Asia/Jakarta` (`yyyy-MM-dd` dan `yyyy-MM-dd HH:mm`).
- Tidak ada layanan `DriveApp`, `MailApp`, maupun `ScriptApp.newTrigger` (cron) pada proyek lama.

### 6. Kriteria Pengujian Pasca-Migrasi
1. Login Pelatih & Login Anggota bekerja dengan akun hasil import CSV + sesi bertahan saat refresh tab.
2. Registrasi Anggota baru → muncul di Notifikasi & `Akun Admin & Anggota` → setelah di-ACC bisa login.
3. CRUD Anggota, Input Absensi batch lintas halaman, Edit Modal Absensi, Rekap Absensi (Filter `Hadir` / `Tidak Hadir` + Cetak).
4. Input Pembayaran, Riwayat/Edit Pembayaran (Filter `Lunas` / `Belum Lunas` + Edit Modal), Cek Status Pembayaran (Filter `Sudah Lunas` / `Belum Lunas` + Cetak Pelatih & Kartu Iuran Anggota Opsi A).
5. Upload Foto Bukti TF, Foto Profil Anggota, & Logo Tim tersimpan ke **Vercel Blob** dan tampil cepat tanpa error; ACC Bukti tidak auto-lunas.
6. Lapor Ketidaksesuaian Data & Lupa Password tampil real-time di Pelatih dan bisa diselesaikan/dihapus.
7. `npm run build` sukses bersih & live di domain Vercel bersih pilihan user.

---

## ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)

- **Status Saat Ini:** ✅ **MIGRASI SELESAI & LIVE DI PRODUKSI** (100% Parity — 73/73 item Traceability Matrix terpenuhi).
- **URL Live Produksi:** https://ukopsi.vercel.app (domain bersih tanpa sufiks acak)
- **Repository GitHub (Public):** https://github.com/adenwicaksana-satria/ukopsi
- **Database Cloud:** Neon.tech PostgreSQL (`ukopsi-panongan-db`, ID `lucky-water-00646887`, Region **Singapore `aws-ap-southeast-1`**) + Drizzle ORM (9 tabel + indeks B-tree, sudah `db:push` & `db:seed`).
- **Storage Foto/File:** Vercel Blob (`ukopsi-blob`, public store, otomatis terhubung ke semua environment Vercel via `BLOB_READ_WRITE_TOKEN`) + kompresi browser otomatis (< 1.5 MB) + kompatibel dengan foto base64 lama.
- **Migrasi Data Lama (CSV/XLSX):** ✅ **SELESAI DIIMPOR KE NEON SINGAPORE** melalui `scripts/import-csv.ts` — seluruh data asli Google Sheets (`9` Pengaturan, `1` Akun Admin, `20` Anggota, `164` Absensi, `156` Pembayaran, `0` Bukti TF, `0` Lupa Password, `0` Laporan Ketidaksesuaian) telah masuk penuh (100% identik dengan file `.xlsx` lengkap), termasuk migrasi otomatis Logo Tim & 3 foto profil anggota dari base64 ke **Vercel Blob** serta normalisasi awalan `0` nomor WA/DANA. Folder lokal `data-csv/` terproteksi ketat di `.gitignore` & `.vercelignore`.
- **Arsip Lama:** File Apps Script lama tersimpan aman di `_legacy_apps_script/` dan hasil tarik live `clasp` tersimpan di `_gas_bridge/` (keduanya masuk `.gitignore` dan `.vercelignore`, tidak ikut terunggah ke GitHub Public).
- **Log Pembaruan Resmi:**
  - **2026-12-20:** Migrasi penuh dari Google Apps Script + Google Sheets ke Next.js 16 (App Router) + Neon.tech PostgreSQL (Singapore) + Drizzle ORM + Vercel Blob selesai dibangun, lulus TypeScript & production build tanpa error, lulus 100% Lapis 5 Parity Check Gate (8 sheet → 9 tabel, 42 fungsi backend, 13 view + Login/Registrasi, 8 modal, 2 laporan cetak tab baru termasuk Kartu Iuran Anggota Opsi A, serta seluruh 3 filter status terbaru), dipush ke GitHub Public `ukopsi`, dan tayang di `https://ukopsi.vercel.app`.
  - **2026-12-20 (Import Data Asli):** Seluruh 8 sheet data asli Spreadsheet (`DATABASE ABSENSI UKOPSI PANONGAN - antigravitiy`) sukses diimpor ke Neon Singapore (`9` Pengaturan, `1` Akun Admin, `20` Anggota, `164` Absensi, `156` Pembayaran), Logo Tim & 3 foto profil anggota dimigrasikan otomatis ke Vercel Blob (`HTTP 200`), awalan `0` pada 20 nomor telepon anggota & nomor DANA dinormalisasi, serta diverifikasi langsung aktif di `https://ukopsi.vercel.app`.
  - **2026-12-20 (Sinkronisasi Absensi ↔ Pembayaran Anti-Dobel):** Menambahkan kolom non-destruktif `kunci_pembayaran` & `sumber` + indeks B-tree non-unique pada tabel `pembayaran`, helper tunggal `src/lib/paymentSync.ts`, sinkronisasi otomatis dua arah di `Input Absensi` & `Data & Edit Absensi` (termasuk pindah minggu/bulan dan proteksi hapus otomatis untuk `Lunas`/manual/legacy), upsert kunci 4 komponen di `Pembayaran > Input` & `Riwayat / Edit`, indikator info minggu eksisting & konfirmasi ulang bila `LUNAS`, ringkasan dampak pembayaran pada pop-up konfirmasi absensi, pencegahan klik ganda, serta perubahan teks banner kuning `(Per Pertemuan)` → `(Bukan Per Pertemuan)`. Seluruh 8 skenario + 3 uji tambahan lulus 100% tanpa mengganggu data produksi (`absensi=164`, `pembayaran=156`).
  - **2026-12-20 (Halaman Awal / Welcome Page):** Menambahkan `WelcomeScreen` (`src/components/auth/WelcomeScreen.tsx`) sebelum halaman Login (senada palet biru navy, responsif HP/desktop, tombol **Masuk ke Halaman Login**, **Registrasi Akun Baru**, & **Tanya Admin via WhatsApp** ke `6285216439758` tab baru) serta tombol **`← Kembali`** pada header `LoginScreen` (tampil di tab Login & Registrasi). Pengguna yang sudah login tetap langsung masuk dashboard masing-masing.
  - **2026-12-20 (Penyesuaian Judul Welcome):** Menghapus garis kuning di bawah teks aksen dan menyusun ulang judul sambutan menjadi 2 baris: `SELAMAT DATANG` di atas dan `UKOPSI` di bawahnya.
  - **2026-12-20 (Welcome Page Ringkas 1 Layar HP):** Merapikan spacing vertikal `.welcome-*` agar seluruh kartu Welcome (header sampai footer) pas utuh dalam 1 layar HP, memperbarui sambutan menjadi `SELAMAT DATANG DI` / `UKOPSI PANONGAN` + SVG kilau kuning halus, caption Opsi 1, ikon lampu & teks ringkas Opsi 2, ikon daftar/edit & subteks `Buat akun anggota baru untuk mendaftar`, serta badge `Langsung ke WA` pada tombol WhatsApp.
