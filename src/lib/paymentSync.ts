import {
  formatJakartaDate,
  getMingguLabel,
  getPertemuanLabel,
  isSamePertemuanSlot,
} from "./date";
import type {
  AttendancePaymentSyncCreateItem,
  AttendancePaymentSyncDeleteItem,
  AttendancePaymentSyncSkipItem,
  AttendancePaymentSyncSummary,
  AttendancePaymentSyncWarnItem,
  AttendanceRecord,
  AttendanceWeekScope,
  PaymentRecord,
} from "./types";

/**
 * Ekstrak nomor Minggu (1..5) secara seragam dari berbagai format teks:
 * "Minggu 1", "Minggu Ke 1", "1", "Minggu 1 | Pertemuan 3", dll.
 */
export function getMingguNumber(
  input: string | number | { pertemuan?: string; minggu?: string } | null | undefined
): number {
  if (typeof input === "number") {
    return input >= 1 && input <= 5 ? Math.trunc(input) : 1;
  }
  const label = getMingguLabel(input);
  const m = label.match(/[1-5]/);
  return m ? Number(m[0]) : 1;
}

/**
 * Kunci unik pembayaran 4 komponen (TANPA nomor Pertemuan):
 *   ID_Anggota + "_" + Tahun + "_" + Bulan + "_" + Minggu
 */
export function buildPaymentKey(
  idAnggota: string,
  tahun: number | string,
  bulan: number | string,
  minggu: string | number | { pertemuan?: string; minggu?: string }
): string {
  const cleanId = String(idAnggota || "").trim();
  const cleanYear = Number(tahun || new Date().getFullYear());
  const cleanMonth = Number(bulan || 1);
  const cleanWeek = getMingguNumber(minggu);
  return `${cleanId}_${cleanYear}_${cleanMonth}_${cleanWeek}`;
}

/**
 * Hitung kunci unik 4 komponen dari sebuah PaymentRecord atau baris DB pembayaran.
 * Selalu diturunkan dari (idAnggota, tahun, bulan, minggu) agar kompatibel dengan
 * baris lama hasil migrasi yang kolom kunci_pembayaran-nya masih kosong ("").
 */
export function getPaymentRecordKey(rec: {
  idAnggota?: string;
  tahun?: number;
  bulan?: number;
  pertemuan?: string;
  minggu?: string;
}): string {
  const cleanId = String(rec.idAnggota || "").trim();
  if (!cleanId) return "";
  return buildPaymentKey(cleanId, Number(rec.tahun || 0), Number(rec.bulan || 0), rec);
}

/**
 * Cari seluruh record pembayaran yang cocok dengan kunci unik 4 komponen.
 */
export function findPaymentsByKey<
  T extends {
    idAnggota?: string;
    tahun?: number;
    bulan?: number;
    pertemuan?: string;
    minggu?: string;
  }
>(payments: T[], key: string): T[] {
  if (!key) return [];
  return payments.filter((p) => getPaymentRecordKey(p) === key);
}

/**
 * Jika kebetulan ada >1 baris lama pada minggu yang sama (data migrasi Nov 2026),
 * prioritaskan baris berstatus "Lunas", lalu "manual", lalu "absensi", lalu baris pertama.
 */
export function pickPreferredPayment<
  T extends {
    status?: string;
    statusPembayaran?: string;
    sumber?: string;
  }
>(matches: T[]): T | null {
  if (!matches || matches.length === 0) return null;
  const getSt = (r: T) => String(r.status ?? r.statusPembayaran ?? "").trim().toLowerCase();
  const lunas = matches.find((r) => getSt(r) === "lunas");
  if (lunas) return lunas;
  const manual = matches.find((r) => String(r.sumber || "").trim().toLowerCase() === "manual");
  if (manual) return manual;
  const auto = matches.find((r) => String(r.sumber || "").trim().toLowerCase() === "absensi");
  if (auto) return auto;
  return matches[0];
}

function normalizeAttWeekKey(rec: {
  idAnggota?: string;
  tahun?: number;
  bulan?: number;
  pertemuan?: string;
  minggu?: string;
}): string {
  const cleanId = String(rec.idAnggota || "").trim();
  if (!cleanId) return "";
  return buildPaymentKey(cleanId, Number(rec.tahun || 0), Number(rec.bulan || 0), rec);
}

function isHadirStatus(status?: string): boolean {
  return String(status || "").trim().toLowerCase() === "hadir";
}

function isLunasStatus(status?: string): boolean {
  return String(status || "").trim().toLowerCase() === "lunas";
}

/**
 * Pure helper (dipakai bersama oleh Frontend preview konfirmasi & Backend eksekusi DB)
 * untuk menghitung dampak perubahan Absensi terhadap tagihan Pembayaran mingguan.
 */
export function computeAttendancePaymentSyncPlan(
  currentAttendance: AttendanceRecord[],
  currentPayments: PaymentRecord[],
  incomingAttendance: AttendanceRecord[],
  extraOldScopes: AttendanceWeekScope[] = []
): AttendancePaymentSyncSummary {
  const toCreate: AttendancePaymentSyncCreateItem[] = [];
  const toSkip: AttendancePaymentSyncSkipItem[] = [];
  const toDelete: AttendancePaymentSyncDeleteItem[] = [];
  const toWarn: AttendancePaymentSyncWarnItem[] = [];

  if (
    (!Array.isArray(incomingAttendance) || incomingAttendance.length === 0) &&
    extraOldScopes.length === 0
  ) {
    return { toCreate, toSkip, toDelete, toWarn };
  }

  // 1. Simulasikan state absensi pasca-simpan (mencerminkan logika upsert anti-duplikat di attendance.ts)
  let simAtt: AttendanceRecord[] = currentAttendance.map((a) => ({ ...a }));
  const affectedScopes = new Map<
    string,
    { idAnggota: string; tahun: number; bulan: number; mingguNum: number }
  >();

  const registerScope = (
    idAnggota: string,
    tahun: number,
    bulan: number,
    minggu: string | number | { pertemuan?: string; minggu?: string }
  ) => {
    const cleanId = String(idAnggota || "").trim();
    if (!cleanId) return;
    const cleanYear = Number(tahun || new Date().getFullYear());
    const cleanMonth = Number(bulan || 1);
    const mingguNum = getMingguNumber(minggu);
    const key = buildPaymentKey(cleanId, cleanYear, cleanMonth, mingguNum);
    if (!affectedScopes.has(key)) {
      affectedScopes.set(key, {
        idAnggota: cleanId,
        tahun: cleanYear,
        bulan: cleanMonth,
        mingguNum,
      });
    }
  };

  for (const oldSc of extraOldScopes) {
    registerScope(oldSc.idAnggota, oldSc.tahun, oldSc.bulan, oldSc.minggu);
  }

  for (const rawInc of incomingAttendance) {
    const cleanId = String(rawInc.idAnggota || "").trim();
    const bulan = Number(rawInc.bulan || 1);
    const tahun = Number(rawInc.tahun || new Date().getFullYear());
    const mingguNum = getMingguNumber(rawInc);
    const pertLabel = getPertemuanLabel(rawInc);
    const pertFormatted = `Minggu ${mingguNum} | ${pertLabel}`;

    const existingById = simAtt.find((a) => a.id === rawInc.id);
    if (existingById) {
      registerScope(
        existingById.idAnggota,
        Number(existingById.tahun),
        Number(existingById.bulan),
        existingById
      );
    }

    // Bersihkan baris lama dengan id sama atau slot pertemuan yang sama untuk anggota/periode ini
    simAtt = simAtt.filter((a) => {
      if (a.id === rawInc.id) return false;
      const samePeriod =
        Number(a.tahun) === tahun &&
        Number(a.bulan) === bulan &&
        getMingguNumber(a) === mingguNum &&
        isSamePertemuanSlot(
          `Minggu ${getMingguNumber(a)} | ${getPertemuanLabel(a)}`,
          pertFormatted
        );
      const sameMember = cleanId
        ? String(a.idAnggota || "").trim() === cleanId
        : String(a.nama || "").toLowerCase().trim() ===
          String(rawInc.nama || "").toLowerCase().trim();
      return !(samePeriod && sameMember);
    });

    const normalizedRec: AttendanceRecord = {
      ...rawInc,
      bulan,
      tahun,
      minggu: `Minggu ${mingguNum}`,
      pertemuan: pertLabel,
      _hasExplicitMinggu: true,
      idAnggota: cleanId,
    };
    simAtt.push(normalizedRec);
    registerScope(cleanId, tahun, bulan, mingguNum);
  }

  // 2. Evaluasi setiap kunciPembayaran (ID_Anggota + Tahun + Bulan + Minggu)
  for (const [key, scope] of affectedScopes.entries()) {
    const mingguLabel = `Minggu ${scope.mingguNum}`;
    const weekAtt = simAtt.filter((a) => normalizeAttWeekKey(a) === key);
    const hadirRows = weekAtt.filter((a) => isHadirStatus(a.status));
    const matchedPays = findPaymentsByKey(currentPayments, key);
    const preferredPay = pickPreferredPayment(matchedPays);

    if (hadirRows.length > 0) {
      // Minimal ada 1x "Hadir" pada minggu ini
      if (matchedPays.length === 0) {
        const sortedHadir = [...hadirRows].sort((a, b) => {
          const da = String(a.tanggal || "9999-99-99");
          const db = String(b.tanggal || "9999-99-99");
          return da.localeCompare(db);
        });
        const firstHadir = sortedHadir[0];
        toCreate.push({
          id: `PAY-AUTO-${key}`,
          kunciPembayaran: key,
          tanggalMulai: String(firstHadir.tanggal || "").trim() || formatJakartaDate(),
          bulan: scope.bulan,
          tahun: scope.tahun,
          minggu: mingguLabel,
          pertemuan: `${mingguLabel} | Pertemuan ${scope.mingguNum}`,
          idAnggota: scope.idAnggota,
          nama: String(firstHadir.nama || "").trim(),
          kelas: String(firstHadir.kelas || "").trim(),
          nominal: 50000,
          status: "Belum Lunas",
          keterangan: "Otomatis dari Absensi",
          sumber: "absensi",
        });
      } else if (preferredPay) {
        toSkip.push({
          kunciPembayaran: key,
          idAnggota: scope.idAnggota,
          nama: preferredPay.nama || String(hadirRows[0].nama || "").trim(),
          kelas: preferredPay.kelas || String(hadirRows[0].kelas || "").trim(),
          bulan: scope.bulan,
          tahun: scope.tahun,
          minggu: mingguLabel,
          existingStatus: preferredPay.status || "Belum Lunas",
          existingSumber: preferredPay.sumber || "",
        });
      }
    } else {
      // 0x "Hadir" tersisa (full Izin / tidak ada kehadiran di minggu ini)
      if (matchedPays.length === 0) {
        continue;
      }

      const allAutoUnpaid = matchedPays.every(
        (p) =>
          !isLunasStatus(p.status) &&
          String(p.sumber || "").trim().toLowerCase() === "absensi"
      );

      if (allAutoUnpaid) {
        for (const p of matchedPays) {
          toDelete.push({
            id: p.id,
            kunciPembayaran: key,
            idAnggota: scope.idAnggota,
            nama: p.nama,
            kelas: p.kelas,
            bulan: scope.bulan,
            tahun: scope.tahun,
            minggu: mingguLabel,
          });
        }
      } else if (preferredPay) {
        const stLabel = isLunasStatus(preferredPay.status)
          ? "LUNAS"
          : "Input Manual / Data Lama";
        toWarn.push({
          id: preferredPay.id,
          kunciPembayaran: key,
          idAnggota: scope.idAnggota,
          nama: preferredPay.nama,
          kelas: preferredPay.kelas,
          bulan: scope.bulan,
          tahun: scope.tahun,
          minggu: mingguLabel,
          existingStatus: preferredPay.status || "Belum Lunas",
          existingSumber: preferredPay.sumber || "",
          reason: `Absensi ${mingguLabel} menjadi 0 Hadir (full Izin), tetapi pembayaran tercatat ${stLabel} — tidak dihapus otomatis. Mohon cek menu Riwayat / Edit.`,
        });
      }
    }
  }

  return { toCreate, toSkip, toDelete, toWarn };
}
