"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { pembayaran } from "@/db/schema";
import { getSessionCookie } from "@/lib/auth";
import { formatSlotPertemuanStr, isSamePertemuanSlot } from "@/lib/date";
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
    const pertFormatted = formatSlotPertemuanStr(rec.pertemuan, rec.minggu);
    const idAnggota = String(rec.idAnggota || "").trim();
    const nama = String(rec.nama || "").trim();
    const kelas = String(rec.kelas || "").trim();
    const nominal = Number(rec.nominal || 50000);
    const statusPembayaran = String(rec.status || "Lunas").trim();
    const tanggalMulai = String(rec.tanggalMulai || "").trim();
    const updatedAt = rec.updatedAt || nowStr;

    const existingById = await db
      .select()
      .from(pembayaran)
      .where(eq(pembayaran.id, id));

    const samePeriodRows = await db
      .select()
      .from(pembayaran)
      .where(and(eq(pembayaran.bulan, bulan), eq(pembayaran.tahun, tahun)));

    const conflictRows = samePeriodRows.filter(
      (r) =>
        isSamePertemuanSlot(r.pertemuan, pertFormatted) &&
        ((idAnggota && r.idAnggota.trim() === idAnggota) ||
          (nama && r.nama.toLowerCase().trim() === nama.toLowerCase()))
    );

    if (existingById.length > 0) {
      // Pertahankan keterangan lama bila tidak diubah (modal Edit Pembayaran tanpa input keterangan)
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
          updatedAt,
        })
        .where(eq(pembayaran.id, id));

      for (const c of conflictRows) {
        if (c.id !== id) {
          await db.delete(pembayaran).where(eq(pembayaran.id, c.id));
        }
      }
    } else if (conflictRows.length > 0) {
      const keepId = conflictRows[0].id;
      const keterangan =
        rec.keterangan !== undefined
          ? String(rec.keterangan)
          : conflictRows[0].keterangan;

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
          updatedAt,
        })
        .where(eq(pembayaran.id, keepId));

      for (let i = 1; i < conflictRows.length; i++) {
        await db.delete(pembayaran).where(eq(pembayaran.id, conflictRows[i].id));
      }
    } else {
      await db.insert(pembayaran).values({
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
        updatedAt,
      });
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
