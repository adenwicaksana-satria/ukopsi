"use server";

import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  pengaturan,
  akunAdmin,
  anggota,
  absensi,
  pembayaran,
  buktiTf,
  lupaPassword,
  laporanKetidaksesuaian,
  appMeta,
} from "@/db/schema";
import { ensureBaseSeed } from "@/db/seed";
import { getSessionCookie } from "@/lib/auth";
import { DEFAULT_LOGO_PATH, getMingguLabel, matchMemberRecord } from "@/lib/date";
import type {
  AdminRecord,
  AppSettings,
  AttendanceRecord,
  BootstrapPayload,
  DataReportRecord,
  MemberRecord,
  PaymentRecord,
  ResetRequestRecord,
  SessionUser,
  TransferRecord,
} from "@/lib/types";

const DEFAULT_SETTINGS: AppSettings = {
  nama_team: "UKOPSI PANONGAN",
  subjudul: "UNIT KEGIATAN OLAHRAGA PENCAK SILAT - KABUPATEN TANGERANG",
  jadwal_latihan:
    "Minggu Sore (15:30 - 17:30 WIB) & Kamis Malam (19:30 - 21:30 WIB)",
  biaya_mingguan: "50000",
  cp_pelatih: "ADEN – 085216439758",
  rek_bca: "ADEN SATRIA (764-228-8850)",
  no_dana: "085216439758",
  logo_url: DEFAULT_LOGO_PATH,
};

export async function getDataRevision(): Promise<string> {
  try {
    const rows = await db
      .select()
      .from(appMeta)
      .where(eq(appMeta.key, "data_rev"));
    if (rows.length > 0 && rows[0].value) {
      return rows[0].value;
    }
    const rev = "REV-" + Date.now();
    await db
      .insert(appMeta)
      .values({ key: "data_rev", value: rev })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: rev, updatedAt: new Date() },
      });
    return rev;
  } catch {
    return "REV-" + Date.now();
  }
}

export async function bumpDataRevision(): Promise<string> {
  const rev = "REV-" + Date.now() + "-" + Math.floor(Math.random() * 10000);
  try {
    await db
      .insert(appMeta)
      .values({ key: "data_rev", value: rev })
      .onConflictDoUpdate({
        target: appMeta.key,
        set: { value: rev, updatedAt: new Date() },
      });
  } catch {
    // Abaikan error meta sementara
  }
  return rev;
}

export async function readSettingsMap(): Promise<AppSettings> {
  const rows = await db.select().from(pengaturan);
  const merged: AppSettings = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (r.key) {
      merged[r.key] = r.value ?? "";
    }
  }
  if (!merged.logo_url) merged.logo_url = DEFAULT_LOGO_PATH;
  return merged;
}

export async function readMembersList(): Promise<MemberRecord[]> {
  const rows = await db.select().from(anggota);
  return rows.map((r) => ({
    id: r.id,
    nama: r.nama,
    kelas: r.kelas || "SMP",
    jenisKelamin: r.jenisKelamin || "Laki-laki",
    noTelp: r.noTelp || "",
    status: r.status || "Aktif",
    username: r.username || "",
    password: r.password || "123456",
    foto: r.foto || "",
    tanggalDaftar: r.tanggalDaftar || "",
    updatedAt: r.updatedAt || "",
  }));
}

export async function readAttendanceList(): Promise<AttendanceRecord[]> {
  const rows = await db.select().from(absensi);
  return rows.map((r) => ({
    id: r.id,
    tanggal: r.tanggal || "",
    bulan: Number(r.bulan || 1),
    tahun: Number(r.tahun || new Date().getFullYear()),
    pertemuan: r.pertemuan || "Pertemuan 1",
    idAnggota: r.idAnggota || "",
    nama: r.nama || "",
    kelas: r.kelas || "",
    status: r.statusKehadiran || "Hadir",
    keterangan: r.keterangan || "",
    updatedAt: r.updatedAt || "",
  }));
}

export async function readPaymentsList(): Promise<PaymentRecord[]> {
  const rows = await db.select().from(pembayaran);
  return rows.map((r) => ({
    id: r.id,
    tanggalMulai: r.tanggalMulai || "",
    bulan: Number(r.bulan || 1),
    tahun: Number(r.tahun || new Date().getFullYear()),
    pertemuan: r.pertemuan || "Pertemuan 1",
    idAnggota: r.idAnggota || "",
    nama: r.nama || "",
    kelas: r.kelas || "",
    nominal: Number(r.nominal || 50000),
    status: r.statusPembayaran || "Belum Lunas",
    keterangan: r.keterangan || "",
    kunciPembayaran: r.kunciPembayaran || "",
    sumber: r.sumber || "",
    updatedAt: r.updatedAt || "",
  }));
}

export async function readTransfersList(
  omitHeavyBase64 = false
): Promise<TransferRecord[]> {
  const rows = await db
    .select()
    .from(buktiTf)
    .orderBy(desc(buktiTf.createdAt));
  return rows.map((r) => {
    const rawImg = String(r.buktiUrl || "");
    const isHeavyBase64 = rawImg.startsWith("data:") && rawImg.length > 500;
    const hasImg = rawImg.length > 10;
    return {
      id: r.id,
      tanggalUpload: r.tanggalUpload || "",
      idAnggota: r.idAnggota || "",
      nama: r.nama || "",
      kelas: r.kelas || "",
      bulan: Number(r.bulan || 1),
      tahun: Number(r.tahun || new Date().getFullYear()),
      pertemuan: r.pertemuan || "-",
      nominal: Number(r.nominal || 50000),
      metode: r.metode || "BCA",
      catatan: r.catatan || "",
      buktiBase64: omitHeavyBase64 && isHeavyBase64 ? "" : rawImg,
      hasBukti: hasImg,
      statusVerifikasi: r.statusVerifikasi || "Menunggu Konfirmasi",
    };
  });
}

export async function readResetRequestsList(): Promise<ResetRequestRecord[]> {
  const rows = await db
    .select()
    .from(lupaPassword)
    .orderBy(desc(lupaPassword.createdAt));
  return rows.map((r) => ({
    id: r.id,
    waktu: r.waktu || "",
    namaAnggota: r.namaAnggota || "",
    noTelp: r.noTelp || "",
    keterangan: r.keterangan || "",
    status: r.status || "Menunggu Admin",
  }));
}

export async function readDataReportsList(): Promise<DataReportRecord[]> {
  const rows = await db
    .select()
    .from(laporanKetidaksesuaian)
    .orderBy(desc(laporanKetidaksesuaian.createdAt));
  return rows.map((r) => ({
    id: r.id,
    waktu: r.waktu || "",
    idAnggota: r.idAnggota || "",
    namaAnggota: r.namaAnggota || "",
    kelas: r.kelas || "",
    noTelp: r.noTelp || "",
    kategori: r.kategori || "Data Pembayaran Tidak Sesuai",
    bulan: Number(r.bulan || 1),
    tahun: Number(r.tahun || new Date().getFullYear()),
    pertemuan: r.pertemuan || "Pertemuan 1",
    keterangan: r.keterangan || "",
    status: r.status || "Menunggu Dicek Admin",
    updatedAt: r.updatedAt || "",
  }));
}

export async function getBootstrapData(
  _forceFresh = false,
  lightMode = false
): Promise<BootstrapPayload> {
  await ensureBaseSeed();
  const [session, currentRev, settings] = await Promise.all([
    getSessionCookie(),
    getDataRevision(),
    readSettingsMap(),
  ]);

  // Belum login: kembalikan branding & daftar nama publik minimal untuk modal lupa password (tanpa kredensial/data sensitif)
  if (!session) {
    const publicMembers = await db
      .select({
        id: anggota.id,
        nama: anggota.nama,
        kelas: anggota.kelas,
        status: anggota.status,
      })
      .from(anggota);

    return {
      ok: true,
      serverTs: Date.now(),
      serverRev: currentRev,
      lightMode,
      sessionUser: null,
      settings,
      admins: [],
      members: publicMembers.map((m) => ({
        id: m.id,
        nama: m.nama,
        kelas: m.kelas,
        jenisKelamin: "",
        noTelp: "",
        status: m.status,
        username: "",
        password: "",
        foto: "",
        tanggalDaftar: "",
      })),
      attendance: [],
      payments: [],
      transfers: [],
      resetRequests: [],
      dataReports: [],
    };
  }

  // Role Anggota: hanya kembalikan data miliknya sendiri
  if (session.role === "anggota") {
    const [allMembers, allAtt, allPay, allTf, allRep] = await Promise.all([
      readMembersList(),
      readAttendanceList(),
      readPaymentsList(),
      readTransfersList(lightMode),
      readDataReportsList(),
    ]);
    const me =
      allMembers.find((m) => m.id === session.id) ||
      allMembers.find(
        (m) => m.username.toLowerCase() === session.username.toLowerCase()
      );
    if (!me) {
      return {
        ok: true,
        serverTs: Date.now(),
        serverRev: currentRev,
        lightMode,
        sessionUser: null,
        settings,
        admins: [],
        members: [],
        attendance: [],
        payments: [],
        transfers: [],
        resetRequests: [],
        dataReports: [],
      };
    }

    const sessionUser: SessionUser = {
      role: "anggota",
      ...me,
    };

    return {
      ok: true,
      serverTs: Date.now(),
      serverRev: currentRev,
      lightMode,
      sessionUser,
      settings,
      admins: [],
      members: [me],
      attendance: allAtt.filter((a) => matchMemberRecord(a, me)),
      payments: allPay.filter((p) => matchMemberRecord(p, me)),
      transfers: allTf.filter((t) => matchMemberRecord(t, me)),
      resetRequests: [],
      dataReports: allRep.filter(
        (r) =>
          (r.idAnggota && r.idAnggota.trim() === me.id.trim()) ||
          (r.namaAnggota &&
            r.namaAnggota.toLowerCase().trim() === me.nama.toLowerCase().trim())
      ),
    };
  }

  // Role Pelatih / Admin: akses penuh seluruh data tim
  const [
    adminRows,
    members,
    attendance,
    payments,
    transfers,
    resetRequests,
    dataReports,
  ] = await Promise.all([
    db.select().from(akunAdmin),
    readMembersList(),
    readAttendanceList(),
    readPaymentsList(),
    readTransfersList(lightMode),
    readResetRequestsList(),
    readDataReportsList(),
  ]);

  const admins: AdminRecord[] = adminRows.map((a) => ({
    id: a.id,
    username: a.username,
    password: a.password,
    nama: a.namaPelatih || "Pelatih",
    role: "pelatih",
  }));

  const activeAdmin = admins[0];
  const sessionUser: SessionUser = {
    role: "pelatih",
    id: activeAdmin?.id || "admin-1",
    username: activeAdmin?.username || session.username,
    nama: activeAdmin?.nama || session.nama || "Pelatih",
  };

  return {
    ok: true,
    serverTs: Date.now(),
    serverRev: currentRev,
    lightMode,
    sessionUser,
    settings,
    admins,
    members,
    attendance,
    payments,
    transfers,
    resetRequests,
    dataReports,
  };
}

export async function getBootstrapIfChanged(
  clientRev: string,
  lightMode = true
): Promise<BootstrapPayload> {
  const currentRev = await getDataRevision();
  if (clientRev && String(clientRev) === String(currentRev)) {
    return {
      ok: true,
      unchanged: true,
      serverRev: currentRev,
      serverTs: Date.now(),
      settings: DEFAULT_SETTINGS,
      admins: [],
      members: [],
      attendance: [],
      payments: [],
      transfers: [],
      resetRequests: [],
      dataReports: [],
    };
  }
  return getBootstrapData(false, lightMode);
}

export async function getPaginatedSheetData(
  type: string,
  params?: {
    page?: number;
    pageSize?: number;
    search?: string;
    kelas?: string;
    status?: string;
    bulan?: number;
    tahun?: number;
    minggu?: string;
    light?: boolean;
  }
) {
  const opts = params || {};
  const page = Math.max(1, Number(opts.page || 1));
  const pageSize = Math.min(100, Math.max(1, Number(opts.pageSize || 15)));
  const search = String(opts.search || "").toLowerCase().trim();
  const filterKelas = String(opts.kelas || "ALL");
  const filterStatus = String(opts.status || "ALL");
  const bulan = opts.bulan ? Number(opts.bulan) : 0;
  const tahun = opts.tahun ? Number(opts.tahun) : 0;
  const minggu = String(opts.minggu || "ALL");
  const light = opts.light !== false;

  const boot = await getBootstrapData(false, light);
  const kind = String(type || "").toLowerCase();
  let list: Array<Record<string, unknown>> = [];
  if (kind === "members") list = boot.members as unknown as Array<Record<string, unknown>>;
  else if (kind === "attendance") list = boot.attendance as unknown as Array<Record<string, unknown>>;
  else if (kind === "payments") list = boot.payments as unknown as Array<Record<string, unknown>>;
  else if (kind === "transfers") list = boot.transfers as unknown as Array<Record<string, unknown>>;
  else if (kind === "resetrequests") list = boot.resetRequests as unknown as Array<Record<string, unknown>>;
  else if (kind === "datareports") list = boot.dataReports as unknown as Array<Record<string, unknown>>;

  if (search) {
    list = list.filter(
      (item) =>
        String(item.nama || item.namaAnggota || "").toLowerCase().includes(search) ||
        String(item.keterangan || item.catatan || "").toLowerCase().includes(search) ||
        String(item.noTelp || "").toLowerCase().includes(search)
    );
  }
  if (filterKelas !== "ALL") {
    list = list.filter((item) => String(item.kelas || "") === filterKelas);
  }
  if (filterStatus !== "ALL") {
    list = list.filter(
      (item) => String(item.status || item.statusVerifikasi || "") === filterStatus
    );
  }
  if (bulan > 0) {
    list = list.filter((item) => Number(item.bulan || 0) === bulan);
  }
  if (tahun > 0) {
    list = list.filter((item) => Number(item.tahun || 0) === tahun);
  }
  if (minggu !== "ALL") {
    list = list.filter(
      (item) =>
        getMingguLabel(item as { pertemuan?: string; minggu?: string }) === minggu
    );
  }

  const totalItems = list.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;

  return {
    ok: true,
    serverRev: boot.serverRev,
    type: kind,
    page: safePage,
    pageSize,
    totalItems,
    totalPages,
    items: list.slice(startIdx, startIdx + pageSize),
  };
}
