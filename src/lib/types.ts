export interface AppSettings {
  nama_team: string;
  subjudul: string;
  jadwal_latihan: string;
  biaya_mingguan: string;
  cp_pelatih: string;
  rek_bca: string;
  no_dana: string;
  logo_url: string;
  updated_at?: string;
  [key: string]: string | undefined;
}

export interface AdminRecord {
  id?: string;
  username: string;
  password: string;
  nama: string;
  role: "pelatih";
}

export interface MemberRecord {
  id: string;
  nama: string;
  kelas: string;
  jenisKelamin: string;
  noTelp: string;
  status: string;
  username: string;
  password: string;
  foto: string;
  tanggalDaftar: string;
  updatedAt?: string;
}

export interface AttendanceRecord {
  id: string;
  tanggal: string;
  bulan: number;
  tahun: number;
  minggu?: string;
  pertemuan: string;
  _hasExplicitMinggu?: boolean;
  idAnggota: string;
  nama: string;
  kelas: string;
  status: string;
  keterangan: string;
  updatedAt?: string;
}

export interface PaymentRecord {
  id: string;
  tanggalMulai: string;
  bulan: number;
  tahun: number;
  minggu?: string;
  pertemuan: string;
  _hasExplicitMinggu?: boolean;
  idAnggota: string;
  nama: string;
  kelas: string;
  nominal: number;
  status: string;
  keterangan: string;
  kunciPembayaran?: string;
  sumber?: string;
  updatedAt?: string;
}

export interface AttendancePaymentSyncCreateItem {
  id: string;
  kunciPembayaran: string;
  tanggalMulai: string;
  bulan: number;
  tahun: number;
  minggu: string;
  pertemuan: string;
  idAnggota: string;
  nama: string;
  kelas: string;
  nominal: number;
  status: "Belum Lunas";
  keterangan: string;
  sumber: "absensi";
}

export interface AttendancePaymentSyncSkipItem {
  kunciPembayaran: string;
  idAnggota: string;
  nama: string;
  kelas: string;
  bulan: number;
  tahun: number;
  minggu: string;
  existingStatus: string;
  existingSumber: string;
}

export interface AttendancePaymentSyncDeleteItem {
  id: string;
  kunciPembayaran: string;
  idAnggota: string;
  nama: string;
  kelas: string;
  bulan: number;
  tahun: number;
  minggu: string;
}

export interface AttendancePaymentSyncWarnItem {
  id: string;
  kunciPembayaran: string;
  idAnggota: string;
  nama: string;
  kelas: string;
  bulan: number;
  tahun: number;
  minggu: string;
  existingStatus: string;
  existingSumber: string;
  reason: string;
}

export interface AttendancePaymentSyncSummary {
  toCreate: AttendancePaymentSyncCreateItem[];
  toSkip: AttendancePaymentSyncSkipItem[];
  toDelete: AttendancePaymentSyncDeleteItem[];
  toWarn: AttendancePaymentSyncWarnItem[];
}

export interface AttendanceWeekScope {
  idAnggota: string;
  tahun: number;
  bulan: number;
  minggu: string | number;
}

export interface TransferRecord {
  id: string;
  tanggalUpload: string;
  idAnggota: string;
  nama: string;
  kelas: string;
  bulan: number;
  tahun: number;
  pertemuan: string;
  nominal: number;
  metode: string;
  catatan: string;
  buktiBase64: string;
  hasBukti: boolean;
  statusVerifikasi: string;
  updatedAt?: string;
}

export interface ResetRequestRecord {
  id: string;
  waktu: string;
  namaAnggota: string;
  noTelp: string;
  keterangan: string;
  status: string;
}

export interface DataReportRecord {
  id: string;
  waktu: string;
  idAnggota: string;
  namaAnggota: string;
  kelas: string;
  noTelp: string;
  kategori: string;
  bulan: number;
  tahun: number;
  minggu?: string;
  pertemuan: string;
  keterangan: string;
  status: string;
  updatedAt?: string;
}

export interface SessionUser {
  role: "pelatih" | "anggota";
  id?: string;
  username: string;
  nama: string;
  kelas?: string;
  jenisKelamin?: string;
  noTelp?: string;
  status?: string;
  password?: string;
  foto?: string;
  tanggalDaftar?: string;
}

export interface BootstrapPayload {
  ok: boolean;
  unchanged?: boolean;
  serverTs: number;
  serverRev: string;
  lightMode?: boolean;
  sessionUser?: SessionUser | null;
  settings: AppSettings;
  admins: AdminRecord[];
  members: MemberRecord[];
  attendance: AttendanceRecord[];
  payments: PaymentRecord[];
  transfers: TransferRecord[];
  resetRequests: ResetRequestRecord[];
  dataReports: DataReportRecord[];
}
