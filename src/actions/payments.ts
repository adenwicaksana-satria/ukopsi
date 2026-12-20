"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { pembayaran } from "@/db/schema";
import { getSessionCookie } from "@/lib/auth";
import { getPertemuanLabel } from "@/lib/date";
import {
  buildPaymentKey,
  findPaymentsByKey,
  getMingguNumber,
  pickPreferredPayment,
} from "@/lib/paymentSync";
import { bumpDataRevision, readPaymentsList } from "./bootstrap";
import type { PaymentRecord } from "@/lib/types";

export async function savePaymentBatch(records: PaymentRecord[]) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak. Hanya Pelatih/Admin." };
  }
  if (!Array.isArray(records) || records.length === 0) {
    return { ok: true, payments: await readPaymentsList() };
  }

  const nowStr = new Date().toISOString();

  for (const rec of records) {
    const id = String(
      rec.id || "PAY-" + Math.floor(100000 + Math.random() * 900000)
    ).trim();
    const bulan = Number(rec.bulan || 1);
    const tahun = Number(rec.tahun || new Date().getFullYear());
    const mingguNum = getMingguNumber(rec.minggu || rec.pertemuan);
    const pertLabel = getPertemuanLabel(rec.pertemuan || `Pertemuan ${mingguNum}`);
    const pertFormatted = `Minggu ${mingguNum} | ${pertLabel}`;
    const idAnggota = String(rec.idAnggota || "").trim();
    const nama = String(rec.nama || "").trim();
    const kelas = String(rec.kelas || "").trim();
    const nominal = Number(rec.nominal || 50000);
    const statusPembayaran = String(rec.status || "Lunas").trim();
    const tanggalMulai = String(rec.tanggalMulai || "").trim();
    const updatedAt = rec.updatedAt || nowStr;

    // Kunci unik 4 komponen (TANPA nomor Pertemuan): ID_Anggota_Tahun_Bulan_Minggu
    const kunciPembayaran = buildPaymentKey(idAnggota, tahun, bulan, mingguNum);

    const existingById = await db
      .select()
      .from(pembayaran)
      .where(eq(pembayaran.id, id));

    const samePeriodRows = await db
      .select()
      .from(pembayaran)
      .where(and(eq(pembayaran.bulan, bulan), eq(pembayaran.tahun, tahun)));

    const keyMatches = findPaymentsByKey(samePeriodRows, kunciPembayaran);
    const preferredMatch = pickPreferredPayment(keyMatches);

    if (existingById.length > 0) {
      // Update langsung baris target (mis. dari modal Edit Riwayat Pembayaran).
      // Pertahankan keterangan lama bila tidak diubah; tandai sumber = "manual" agar terlindungi dari hapus otomatis absensi.
      const keterangan =
        rec.keterangan !== undefined
          ? String(rec.keterangan)
          : existingById[0].keterangan;

      await db
        .update(pembayaran)
        .set({
          tanggalMulai,
          bulan,
          tahun,
          pertemuan: pertFormatted,
          idAnggota,
          nama,
          kelas,
          nominal,
          statusPembayaran,
          keterangan,
          kunciPembayaran,
          sumber: "manual",
          updatedAt,
        })
        .where(eq(pembayaran.id, id));
    } else if (preferredMatch) {
      // Upsert berdasarkan kunciPembayaran (minggu yang sama -> perbarui 1 baris yang sama, JANGAN tambah baris ke-2).
      // Tidak menghapus baris lama lain jika terdapat duplikat historis pra-revisi.
      const keterangan =
        rec.keterangan !== undefined
          ? String(rec.keterangan)
          : preferredMatch.keterangan;

      await db
        .update(pembayaran)
        .set({
          tanggalMulai,
          bulan,
          tahun,
          pertemuan: preferredMatch.pertemuan || pertFormatted,
          idAnggota,
          nama,
          kelas,
          nominal,
          statusPembayaran,
          keterangan,
          kunciPembayaran,
          sumber: "manual",
          updatedAt,
        })
        .where(eq(pembayaran.id, preferredMatch.id));
    } else {
      await db
        .insert(pembayaran)
        .values({
          id,
          tanggalMulai,
          bulan,
          tahun,
          pertemuan: pertFormatted,
          idAnggota,
          nama,
          kelas,
          nominal,
          statusPembayaran,
          keterangan: String(rec.keterangan || ""),
          kunciPembayaran,
          sumber: "manual",
          updatedAt,
        })
        .onConflictDoNothing({ target: pembayaran.id });
    }
  }

  await bumpDataRevision();
  revalidatePath("/");

  return {
    ok: true,
    payments: await readPaymentsList(),
    message: "Data pembayaran berhasil disimpan",
  };
}

export async function deletePaymentData(id: string) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak." };
  }

  await db.delete(pembayaran).where(eq(pembayaran.id, String(id || "").trim()));
  await bumpDataRevision();
  revalidatePath("/");

  return {
    ok: true,
    payments: await readPaymentsList(),
    message: "Data pembayaran berhasil dihapus",
  };
}
