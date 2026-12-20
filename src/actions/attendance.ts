"use server";

import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { absensi, pembayaran } from "@/db/schema";
import { getSessionCookie } from "@/lib/auth";
import {
  getMingguLabel,
  getPertemuanLabel,
  isSamePertemuanSlot,
} from "@/lib/date";
import {
  computeAttendancePaymentSyncPlan,
  findPaymentsByKey,
  getMingguNumber,
} from "@/lib/paymentSync";
import {
  bumpDataRevision,
  readAttendanceList,
  readPaymentsList,
} from "./bootstrap";
import type {
  AttendancePaymentSyncSummary,
  AttendanceRecord,
  AttendanceWeekScope,
} from "@/lib/types";

export async function saveAttendanceBatch(records: AttendanceRecord[]) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak. Hanya Pelatih/Admin." };
  }
  if (!Array.isArray(records) || records.length === 0) {
    const [attendance, payments] = await Promise.all([
      readAttendanceList(),
      readPaymentsList(),
    ]);
    return { ok: true, attendance, payments };
  }

  const nowStr = new Date().toISOString();
  const affectedScopes: AttendanceWeekScope[] = [];

  // 1. Simpan seluruh perubahan absensi (prioritas ID + anti-duplikat slot pertemuan per anggota)
  for (const rec of records) {
    const id = String(
      rec.id || "ABS-" + Math.floor(100000 + Math.random() * 900000)
    ).trim();
    const bulan = Number(rec.bulan || 1);
    const tahun = Number(rec.tahun || new Date().getFullYear());
    const mingguNum = getMingguNumber(rec);
    const pertLabel = getPertemuanLabel(rec);
    const pertFormatted = `Minggu ${mingguNum} | ${pertLabel}`;
    const idAnggota = String(rec.idAnggota || "").trim();
    const nama = String(rec.nama || "").trim();
    const kelas = String(rec.kelas || "").trim();
    const statusKehadiran = String(rec.status || "Hadir").trim();
    const keterangan = String(rec.keterangan || "");
    const tanggal = String(rec.tanggal || "").trim();
    const updatedAt = rec.updatedAt || nowStr;

    const existingById = await db
      .select()
      .from(absensi)
      .where(eq(absensi.id, id));

    if (existingById.length > 0) {
      affectedScopes.push({
        idAnggota: existingById[0].idAnggota,
        tahun: existingById[0].tahun,
        bulan: existingById[0].bulan,
        minggu: getMingguLabel(existingById[0]),
      });
    }

    const samePeriodRows = await db
      .select()
      .from(absensi)
      .where(and(eq(absensi.bulan, bulan), eq(absensi.tahun, tahun)));

    const conflictRows = samePeriodRows.filter(
      (r) =>
        isSamePertemuanSlot(
          `Minggu ${getMingguNumber(r)} | ${getPertemuanLabel(r)}`,
          pertFormatted
        ) &&
        getMingguNumber(r) === mingguNum &&
        (idAnggota
          ? r.idAnggota.trim() === idAnggota
          : nama && r.nama.toLowerCase().trim() === nama.toLowerCase())
    );

    for (const c of conflictRows) {
      affectedScopes.push({
        idAnggota: c.idAnggota,
        tahun: c.tahun,
        bulan: c.bulan,
        minggu: getMingguLabel(c),
      });
    }

    if (existingById.length > 0) {
      await db
        .update(absensi)
        .set({
          tanggal,
          bulan,
          tahun,
          pertemuan: pertFormatted,
          idAnggota,
          nama,
          kelas,
          statusKehadiran,
          keterangan,
          updatedAt,
        })
        .where(eq(absensi.id, id));

      for (const c of conflictRows) {
        if (c.id !== id) {
          await db.delete(absensi).where(eq(absensi.id, c.id));
        }
      }
    } else if (conflictRows.length > 0) {
      const keepId = conflictRows[0].id;
      await db
        .update(absensi)
        .set({
          tanggal,
          bulan,
          tahun,
          pertemuan: pertFormatted,
          idAnggota,
          nama,
          kelas,
          statusKehadiran,
          keterangan,
          updatedAt,
        })
        .where(eq(absensi.id, keepId));

      for (let i = 1; i < conflictRows.length; i++) {
        await db.delete(absensi).where(eq(absensi.id, conflictRows[i].id));
      }
    } else {
      await db.insert(absensi).values({
        id,
        tanggal,
        bulan,
        tahun,
        pertemuan: pertFormatted,
        idAnggota,
        nama,
        kelas,
        statusKehadiran,
        keterangan,
        updatedAt,
      });
    }

    affectedScopes.push({
      idAnggota,
      tahun,
      bulan,
      minggu: mingguNum,
    });
  }

  // 2. Hitung ulang & sinkronisasi otomatis ke tabel pembayaran dari state DB terkini
  const [freshAtt, freshPay] = await Promise.all([
    readAttendanceList(),
    readPaymentsList(),
  ]);

  const syncSummary: AttendancePaymentSyncSummary =
    computeAttendancePaymentSyncPlan(freshAtt, freshPay, [], affectedScopes);

  // 2a. Buat tagihan baru (Rp 50.000 - Belum Lunas) hanya jika kunciPembayaran belum ada sama sekali
  for (const item of syncSummary.toCreate) {
    const periodRows = await db
      .select()
      .from(pembayaran)
      .where(
        and(eq(pembayaran.tahun, item.tahun), eq(pembayaran.bulan, item.bulan))
      );
    const alreadyExists = findPaymentsByKey(periodRows, item.kunciPembayaran);
    if (alreadyExists.length > 0) continue;

    await db
      .insert(pembayaran)
      .values({
        id: item.id,
        tanggalMulai: item.tanggalMulai,
        bulan: item.bulan,
        tahun: item.tahun,
        pertemuan: item.pertemuan,
        idAnggota: item.idAnggota,
        nama: item.nama,
        kelas: item.kelas,
        nominal: item.nominal,
        statusPembayaran: item.status,
        keterangan: item.keterangan,
        kunciPembayaran: item.kunciPembayaran,
        sumber: item.sumber,
        updatedAt: nowStr,
      })
      .onConflictDoNothing({ target: pembayaran.id });
  }

  // 2b. Hapus otomatis tagihan HANYA jika status != Lunas DAN sumber == "absensi"
  for (const delItem of syncSummary.toDelete) {
    await db
      .delete(pembayaran)
      .where(
        and(
          eq(pembayaran.id, delItem.id),
          eq(pembayaran.sumber, "absensi"),
          ne(pembayaran.statusPembayaran, "Lunas")
        )
      );
  }

  await bumpDataRevision();
  revalidatePath("/");

  const [finalAtt, finalPay] = await Promise.all([
    readAttendanceList(),
    readPaymentsList(),
  ]);

  return {
    ok: true,
    attendance: finalAtt,
    payments: finalPay,
    syncSummary,
    message: "Data absensi & sinkronisasi pembayaran berhasil disimpan",
  };
}

export async function deleteAttendanceData(id: string) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak." };
  }

  await db.delete(absensi).where(eq(absensi.id, String(id || "").trim()));
  await bumpDataRevision();
  revalidatePath("/");

  return {
    ok: true,
    attendance: await readAttendanceList(),
    message: "Data absensi berhasil dihapus",
  };
}
