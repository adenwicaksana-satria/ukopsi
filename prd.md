# PRD & MASTER CONTEXT: UKOPSI PANONGAN — Migrasi GAS ke Next.js + Vercel + Neon + Vercel Blob

## ZONA ATAS: REVERSE-PRD & SPESIFIKASI PRODUK (HASIL BEDAH `_gas_bridge/`)

### 1. Nama Projek & Problem Statement
- **Nama Aplikasi:** UKOPSI PANONGAN — Sistem Absensi & Pembayaran Pencak Silat
- **Sumber Migrasi:** Google Apps Script + Google Sheets (8 tab), ditarik *real-time* via `clasp` ke `_gas_bridge/` (7 file, 100% identik dengan salinan lokal; total ~539rb karakter / ~11.865 baris).
- **Masalah yang Diselesaikan:** Memindahkan seluruh sistem absensi mingguan (`Minggu 1–5` & `Pertemuan 1–5`), tagihan iuran latihan Rp 50.000/minggu, verifikasi bukti transfer anggota, laporan ketidaksesuaian data, reset akun, serta cetak laporan dari ekosistem Google Apps Script (lambat, terbatas kuota/iframe banner, batas 50.000 karakter sel gambar base64) menjadi Web App modern yang cepat, aman, tanpa banner Apps Script, dan scalable.

### 2. Peran Pengguna & Seluruh Halaman (13 View + Login/Registrasi)
1. **Gerbang Autentikasi (`LoginScreen`)**:
   - 3 Tab sejajar: **`Login Pelatih`**, **`Login Anggota`**, dan **`Registrasi`** (disertai ikon mata password, banner notifikasi animasi, tombol **Lupa Username / Password** → modal `#forgot-modal`, serta persetujuan bergabung & ketentuan iuran Rp 50.000/minggu → `#reg-confirm-modal` & `#reg-created-modal`).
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
5. `pembayaran`: `id` (PK), `tanggal_mulai` (`yyyy-MM-dd`), `bulan` (`integer`), `tahun` (`integer`), `pertemuan` (`Minggu X | Pertemuan Y`), `id_anggota`, `nama`, `kelas`, `nominal` (`integer`, default `50000`), `status_pembayaran`, `keterangan`, `updated_at` — *Index:* `(tahun, bulan)`, `id_anggota`, `status_pembayaran`.
6. `bukti_tf`: `id` (PK), `tanggal_upload`, `id_anggota`, `nama`, `kelas`, `bulan` (`integer`), `tahun` (`integer`), `pertemuan` (default `'-'`), `nominal` (`integer`), `metode`, `catatan`, `bukti_url` (URL Vercel Blob atau legacy base64), `status_verifikasi`, `created_at` — *Index:* `id_anggota`, `status_verifikasi`, `(tahun, bulan)`.
7. `lupa_password`: `id` (PK), `waktu`, `nama_anggota`, `no_telp`, `keterangan`, `status`, `created_at` — *Index:* `status`.
8. `laporan_ketidaksesuaian`: `id` (PK), `waktu`, `id_anggota`, `nama_anggota`, `kelas`, `no_telp`, `kategori`, `bulan` (`integer`), `tahun` (`integer`), `pertemuan`, `keterangan`, `status`, `updated_at` — *Index:* `id_anggota`, `status`.
9. `app_meta`: `key` (PK, misal `'data_rev'`), `value` (`text`), `updated_at` (`timestamptz`) — pengganti `PropertiesService`/`CacheService` untuk smart polling ringan.

### 5. Aturan Validasi & Logika Khusus (100% Dipertahankan)
- Iuran Rp 50.000/minggu (`Minggu 1–5`, `Pertemuan 1–5`), hadir 1x tetap dihitung penuh.
- Registrasi mandiri → wajib centang persetujuan ketentuan latihan & iuran → status awal `Menunggu ACC Admin` → belum bisa login sebelum di-ACC Pelatih.
- Verifikasi Bukti TF (Opsi A): `ACC Bukti` hanya mengubah status bukti TF menjadi `Bukti Diterima (Dicek Pelatih)` tanpa otomatis mencatat Lunas di `pembayaran`; tombol `Input Bayar` mengisi form Input Pembayaran.
- Anti-duplikat saat simpan/edit Absensi & Pembayaran: cocokkan prioritas `id` lalu bersihkan bentrokan slot `(bulan, tahun, minggu, pertemuan, anggota)` dalam satu operasi atomik.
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

- **Status Saat Ini:** Fase Perencanaan Migrasi (Menunggu persetujuan **`OKE TERAPKAN`** pada [revisi.md](file:///c:/Users/ADVAN/OneDrive/UKOPSI%20PANONGAN/revisi.md)).
- **Status Koneksi & Alat:**
  - `Node.js LTS` (v26.15.1) ✅ | `Git` (v2.56.1) ✅ | `Google clasp` (v3.4.1, login `adenwicaksana@gmail.com`) ✅ | `GitHub CLI (gh)` ⏳ (akan dipasang setelah disetujui).
  - Kode live Apps Script berhasil ditarik ke `_gas_bridge/` (7 file, 100% sinkron dengan versi lokal).
- **Pilihan Arsitektur Terkunci:**
  - Mode: **Full Otomatis oleh AI**
  - Database: **Neon.tech (Singapore `aws-ap-southeast-1`)** + **Drizzle ORM**
  - Storage Foto: **Vercel Blob** (100% lepas dari Apps Script)
  - Data Lama: **Pindahkan via CSV** (`scripts/import-csv.ts`, folder `data-csv/` di-`.gitignore`)
  - GitHub: **Public** (seluruh `.env*`, data CSV, & arsip lama dilindungi `.gitignore`)
  - Target Domain Diajukan: `ukopsi.vercel.app` (dicek ketersediaannya di Fase 3/5 sesuai Aturan #5)
- **Log Pembaruan Resmi:**
  - *(Menunggu persetujuan `OKE TERAPKAN` untuk memulai migrasi Gelombang 1–3 ke Next.js + Neon + Vercel Blob.)*
