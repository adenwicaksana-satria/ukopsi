import {
  pgTable,
  text,
  integer,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const pengaturan = pgTable("pengaturan", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const akunAdmin = pgTable(
  "akun_admin",
  {
    id: text("id").primaryKey().default("admin-1"),
    username: text("username").notNull(),
    password: text("password").notNull(),
    namaPelatih: text("nama_pelatih").notNull().default("Pelatih Aden Satria"),
    role: text("role").notNull().default("pelatih"),
    updatedAt: text("updated_at").notNull().default(""),
  },
  (t) => [index("akun_admin_username_idx").on(t.username)]
);

export const anggota = pgTable(
  "anggota",
  {
    id: text("id").primaryKey(),
    nama: text("nama").notNull(),
    kelas: text("kelas").notNull().default("SMP"),
    jenisKelamin: text("jenis_kelamin").notNull().default("Laki-laki"),
    noTelp: text("no_telp").notNull().default(""),
    status: text("status").notNull().default("Aktif"),
    username: text("username").notNull().default(""),
    password: text("password").notNull().default("123456"),
    foto: text("foto").notNull().default(""),
    tanggalDaftar: text("tanggal_daftar").notNull().default(""),
    updatedAt: text("updated_at").notNull().default(""),
  },
  (t) => [
    index("anggota_status_idx").on(t.status),
    index("anggota_kelas_idx").on(t.kelas),
    index("anggota_username_idx").on(t.username),
  ]
);

export const absensi = pgTable(
  "absensi",
  {
    id: text("id").primaryKey(),
    tanggal: text("tanggal").notNull().default(""),
    bulan: integer("bulan").notNull().default(1),
    tahun: integer("tahun").notNull().default(2026),
    pertemuan: text("pertemuan").notNull().default("Pertemuan 1"),
    idAnggota: text("id_anggota").notNull().default(""),
    nama: text("nama").notNull().default(""),
    kelas: text("kelas").notNull().default(""),
    statusKehadiran: text("status_kehadiran").notNull().default("Hadir"),
    keterangan: text("keterangan").notNull().default(""),
    updatedAt: text("updated_at").notNull().default(""),
  },
  (t) => [
    index("absensi_tahun_bulan_idx").on(t.tahun, t.bulan),
    index("absensi_anggota_idx").on(t.idAnggota),
    index("absensi_status_idx").on(t.statusKehadiran),
  ]
);

export const pembayaran = pgTable(
  "pembayaran",
  {
    id: text("id").primaryKey(),
    tanggalMulai: text("tanggal_mulai").notNull().default(""),
    bulan: integer("bulan").notNull().default(1),
    tahun: integer("tahun").notNull().default(2026),
    pertemuan: text("pertemuan").notNull().default("Pertemuan 1"),
    idAnggota: text("id_anggota").notNull().default(""),
    nama: text("nama").notNull().default(""),
    kelas: text("kelas").notNull().default(""),
    nominal: integer("nominal").notNull().default(50000),
    statusPembayaran: text("status_pembayaran").notNull().default("Belum Lunas"),
    keterangan: text("keterangan").notNull().default(""),
    kunciPembayaran: text("kunci_pembayaran").notNull().default(""),
    sumber: text("sumber").notNull().default(""),
    updatedAt: text("updated_at").notNull().default(""),
  },
  (t) => [
    index("pembayaran_tahun_bulan_idx").on(t.tahun, t.bulan),
    index("pembayaran_anggota_idx").on(t.idAnggota),
    index("pembayaran_status_idx").on(t.statusPembayaran),
    index("pembayaran_kunci_idx").on(t.kunciPembayaran),
  ]
);

export const buktiTf = pgTable(
  "bukti_tf",
  {
    id: text("id").primaryKey(),
    tanggalUpload: text("tanggal_upload").notNull().default(""),
    idAnggota: text("id_anggota").notNull().default(""),
    nama: text("nama").notNull().default(""),
    kelas: text("kelas").notNull().default(""),
    bulan: integer("bulan").notNull().default(1),
    tahun: integer("tahun").notNull().default(2026),
    pertemuan: text("pertemuan").notNull().default("-"),
    nominal: integer("nominal").notNull().default(50000),
    metode: text("metode").notNull().default("BCA"),
    catatan: text("catatan").notNull().default(""),
    buktiUrl: text("bukti_url").notNull().default(""),
    statusVerifikasi: text("status_verifikasi")
      .notNull()
      .default("Menunggu Konfirmasi"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("bukti_tf_anggota_idx").on(t.idAnggota),
    index("bukti_tf_status_idx").on(t.statusVerifikasi),
    index("bukti_tf_tahun_bulan_idx").on(t.tahun, t.bulan),
  ]
);

export const lupaPassword = pgTable(
  "lupa_password",
  {
    id: text("id").primaryKey(),
    waktu: text("waktu").notNull().default(""),
    namaAnggota: text("nama_anggota").notNull().default(""),
    noTelp: text("no_telp").notNull().default(""),
    keterangan: text("keterangan").notNull().default(""),
    status: text("status").notNull().default("Menunggu Admin"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("lupa_password_status_idx").on(t.status)]
);

export const laporanKetidaksesuaian = pgTable(
  "laporan_ketidaksesuaian",
  {
    id: text("id").primaryKey(),
    waktu: text("waktu").notNull().default(""),
    idAnggota: text("id_anggota").notNull().default(""),
    namaAnggota: text("nama_anggota").notNull().default(""),
    kelas: text("kelas").notNull().default(""),
    noTelp: text("no_telp").notNull().default(""),
    kategori: text("kategori")
      .notNull()
      .default("Data Pembayaran Tidak Sesuai"),
    bulan: integer("bulan").notNull().default(1),
    tahun: integer("tahun").notNull().default(2026),
    pertemuan: text("pertemuan").notNull().default("Pertemuan 1"),
    keterangan: text("keterangan").notNull().default(""),
    status: text("status").notNull().default("Menunggu Dicek Admin"),
    updatedAt: text("updated_at").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("laporan_anggota_idx").on(t.idAnggota),
    index("laporan_status_idx").on(t.status),
  ]
);

export const appMeta = pgTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
