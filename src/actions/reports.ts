"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { laporanKetidaksesuaian } from "@/db/schema";
import { getSessionCookie } from "@/lib/auth";
import { formatJakartaDateTime } from "@/lib/date";
import { bumpDataRevision, readDataReportsList } from "./bootstrap";
import type { DataReportRecord } from "@/lib/types";

export async function submitMemberDiscrepancyReport(
  payload: Partial<DataReportRecord>
) {
  const session = await getSessionCookie();
  if (!session) {
    return { ok: false, error: "Harus login terlebih dahulu." };
  }

  const now = new Date();
  const id = String(
    payload.id || "LAP-" + Math.floor(100000 + Math.random() * 900000)
  ).trim();

  await db.insert(laporanKetidaksesuaian).values({
    id,
    waktu: String(payload.waktu || "").trim() || formatJakartaDateTime(now),
    idAnggota: String(payload.idAnggota || session.id || "").trim(),
    namaAnggota: String(payload.namaAnggota || session.nama || "").trim(),
    kelas: String(payload.kelas || "").trim(),
    noTelp: String(payload.noTelp || "-").trim(),
    kategori: String(payload.kategori || "Data Pembayaran Tidak Sesuai").trim(),
    bulan: Number(payload.bulan || now.getMonth() + 1),
    tahun: Number(payload.tahun || now.getFullYear()),
    pertemuan: String(payload.pertemuan || "Pertemuan 1").trim(),
    keterangan: String(payload.keterangan || "").trim(),
    status: String(payload.status || "Menunggu Dicek Admin").trim(),
    updatedAt: now.toISOString(),
  });

  await bumpDataRevision();
  revalidatePath("/");

  const all = await readDataReportsList();
  return {
    ok: true,
    id,
    dataReports:
      session.role === "pelatih"
        ? all
        : all.filter((r) => r.idAnggota === session.id),
    message: "Laporan ketidaksesuaian berhasil dikirim ke Admin",
  };
}

export async function resolveMemberDiscrepancyReport(
  id: string,
  status: string
) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak." };
  }

  const targetId = String(id || "").trim();
  if (status === "HAPUS") {
    await db
      .delete(laporanKetidaksesuaian)
      .where(eq(laporanKetidaksesuaian.id, targetId));
  } else {
    await db
      .update(laporanKetidaksesuaian)
      .set({
        status: status || "Sudah Diperbaiki Admin",
        updatedAt: new Date().toISOString(),
      })
      .where(eq(laporanKetidaksesuaian.id, targetId));
  }

  await bumpDataRevision();
  revalidatePath("/");

  return {
    ok: true,
    dataReports: await readDataReportsList(),
  };
}
