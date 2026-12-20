"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { buktiTf } from "@/db/schema";
import { getSessionCookie } from "@/lib/auth";
import { deleteBlobQuietly, uploadDataUrlIfNeeded } from "@/lib/blob";
import { formatJakartaDate } from "@/lib/date";
import {
  bumpDataRevision,
  readPaymentsList,
  readTransfersList,
} from "./bootstrap";
import type { TransferRecord } from "@/lib/types";

export async function submitTransferProof(payload: Partial<TransferRecord>) {
  const session = await getSessionCookie();
  if (!session) {
    return { ok: false, error: "Harus login terlebih dahulu." };
  }

  const id = String(
    payload.id || "TF-" + Math.floor(100000 + Math.random() * 900000)
  ).trim();
  const buktiUrl = await uploadDataUrlIfNeeded(
    String(payload.buktiBase64 || ""),
    "transfers",
    id
  );

  const now = new Date();
  await db.insert(buktiTf).values({
    id,
    tanggalUpload: String(payload.tanggalUpload || "").trim() || formatJakartaDate(now),
    idAnggota: String(payload.idAnggota || session.id || "").trim(),
    nama: String(payload.nama || session.nama || "").trim(),
    kelas: String(payload.kelas || "").trim(),
    bulan: Number(payload.bulan || now.getMonth() + 1),
    tahun: Number(payload.tahun || now.getFullYear()),
    pertemuan: String(payload.pertemuan || "-").trim(),
    nominal: Number(payload.nominal || 50000),
    metode: String(payload.metode || "BCA").trim(),
    catatan: String(payload.catatan || "").trim(),
    buktiUrl,
    statusVerifikasi: String(payload.statusVerifikasi || "Menunggu Konfirmasi").trim(),
  });

  await bumpDataRevision();
  revalidatePath("/");

  const transfers = await readTransfersList(false);
  return {
    ok: true,
    id,
    buktiUrl,
    transfers:
      session.role === "pelatih"
        ? transfers
        : transfers.filter((t) => t.idAnggota === session.id),
    message: "Bukti transfer berhasil dikirim ke halaman Admin/Pelatih",
  };
}

/**
 * Verifikasi Bukti TF Opsi A (Manual):
 * HANYA memperbarui status_verifikasi di bukti_tf — TIDAK otomatis mencatat Lunas di tabel pembayaran.
 */
export async function verifyTransferProof(id: string, statusVerifikasi?: string) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak." };
  }

  const targetId = String(id || "").trim();
  const nextStatus =
    String(statusVerifikasi || "").trim() || "Bukti Diterima (Dicek Pelatih)";

  await db
    .update(buktiTf)
    .set({ statusVerifikasi: nextStatus })
    .where(eq(buktiTf.id, targetId));

  await bumpDataRevision();
  revalidatePath("/");

  const [transfers, payments] = await Promise.all([
    readTransfersList(false),
    readPaymentsList(),
  ]);

  return {
    ok: true,
    transfers,
    payments,
    message:
      "Status bukti transfer diperbarui. Pembayaran tidak otomatis dicatat Lunas — silakan input/perbaiki di menu Input Pembayaran.",
  };
}

export async function deleteTransferProof(id: string) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak." };
  }

  const targetId = String(id || "").trim();
  const existing = await db
    .select({ buktiUrl: buktiTf.buktiUrl })
    .from(buktiTf)
    .where(eq(buktiTf.id, targetId));
  if (existing[0]?.buktiUrl) {
    await deleteBlobQuietly(existing[0].buktiUrl);
  }

  await db.delete(buktiTf).where(eq(buktiTf.id, targetId));
  await bumpDataRevision();
  revalidatePath("/");

  return {
    ok: true,
    transfers: await readTransfersList(false),
    message: "Bukti transfer berhasil dihapus",
  };
}

export async function getTransferProofImage(tfId: string) {
  const session = await getSessionCookie();
  if (!session) {
    return { ok: false, id: tfId, buktiBase64: "" };
  }
  const targetId = String(tfId || "").trim();
  if (!targetId) return { ok: false, id: "", buktiBase64: "" };

  const rows = await db
    .select({ id: buktiTf.id, idAnggota: buktiTf.idAnggota, buktiUrl: buktiTf.buktiUrl })
    .from(buktiTf)
    .where(eq(buktiTf.id, targetId));
  const row = rows[0];
  if (!row) return { ok: false, id: targetId, buktiBase64: "" };
  if (session.role === "anggota" && row.idAnggota !== session.id) {
    return { ok: false, id: targetId, buktiBase64: "" };
  }
  return { ok: true, id: targetId, buktiBase64: row.buktiUrl || "" };
}

export async function getTransferImagesBatch(ids: string[]) {
  const session = await getSessionCookie();
  if (!session) {
    return { ok: false, images: {} as Record<string, string> };
  }
  const cleanIds = (Array.isArray(ids) ? ids : [])
    .map((x) => String(x || "").trim())
    .filter(Boolean);
  if (cleanIds.length === 0) {
    return { ok: true, images: {} as Record<string, string> };
  }

  const rows = await db
    .select({ id: buktiTf.id, idAnggota: buktiTf.idAnggota, buktiUrl: buktiTf.buktiUrl })
    .from(buktiTf)
    .where(inArray(buktiTf.id, cleanIds));

  const images: Record<string, string> = {};
  for (const r of rows) {
    if (session.role === "anggota" && r.idAnggota !== session.id) continue;
    images[r.id] = r.buktiUrl || "";
  }
  return { ok: true, images };
}
