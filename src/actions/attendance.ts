"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { absensi } from "@/db/schema";
import { getSessionCookie } from "@/lib/auth";
import { formatSlotPertemuanStr, isSamePertemuanSlot } from "@/lib/date";
import { bumpDataRevision, readAttendanceList } from "./bootstrap";
import type { AttendanceRecord } from "@/lib/types";

export async function saveAttendanceBatch(records: AttendanceRecord[]) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak. Hanya Pelatih/Admin." };
  }
  if (!Array.isArray(records) || records.length === 0) {
    return { ok: true, attendance: await readAttendanceList() };
  }

  const nowStr = new Date().toISOString();

  // Baca seluruh baris pada periode terkait lalu terapkan logika anti-duplikat (prioritas ID + bersihkan bentrokan slot)
  for (const rec of records) {
    const id = String(
      rec.id || "ABS-" + Math.floor(100000 + Math.random() * 900000)
    ).trim();
    const bulan = Number(rec.bulan || 1);
    const tahun = Number(rec.tahun || new Date().getFullYear());
    const pertFormatted = formatSlotPertemuanStr(rec.pertemuan, rec.minggu);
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

    const samePeriodRows = await db
      .select()
      .from(absensi)
      .where(and(eq(absensi.bulan, bulan), eq(absensi.tahun, tahun)));

    const conflictRows = samePeriodRows.filter(
      (r) =>
        isSamePertemuanSlot(r.pertemuan, pertFormatted) &&
        ((idAnggota && r.idAnggota.trim() === idAnggota) ||
          (nama && r.nama.toLowerCase().trim() === nama.toLowerCase()))
    );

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
  }

  await bumpDataRevision();
  revalidatePath("/");

  return {
    ok: true,
    attendance: await readAttendanceList(),
    message: "Data absensi berhasil disimpan",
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
