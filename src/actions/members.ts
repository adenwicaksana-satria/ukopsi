"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { anggota, absensi, pembayaran, buktiTf } from "@/db/schema";
import { getSessionCookie, setSessionCookie } from "@/lib/auth";
import { deleteBlobQuietly, uploadDataUrlIfNeeded } from "@/lib/blob";
import { formatJakartaDate } from "@/lib/date";
import {
  bumpDataRevision,
  readAttendanceList,
  readMembersList,
  readPaymentsList,
} from "./bootstrap";
import type { MemberRecord } from "@/lib/types";

export async function saveMemberData(payload: Partial<MemberRecord>) {
  const session = await getSessionCookie();
  if (!session) {
    return { ok: false, error: "Sesi berakhir. Silakan login kembali." };
  }

  const nowIso = new Date().toISOString();

  // Mode Anggota mengedit akun sendiri (hanya noTelp, username, password, foto)
  if (session.role === "anggota") {
    const existingRows = await db
      .select()
      .from(anggota)
      .where(eq(anggota.id, session.id));
    const current = existingRows[0];
    if (!current) {
      return { ok: false, error: "Data anggota tidak ditemukan." };
    }

    let nextFoto = current.foto || "";
    if (payload.foto !== undefined && payload.foto !== current.foto) {
      nextFoto = await uploadDataUrlIfNeeded(
        String(payload.foto || ""),
        "members",
        current.id
      );
      if (current.foto && current.foto !== nextFoto) {
        await deleteBlobQuietly(current.foto);
      }
    }

    const nextUsername = String(payload.username || current.username).trim();
    const nextPassword = String(payload.password || current.password).trim();
    const nextTelp = String(payload.noTelp ?? current.noTelp).trim();

    await db
      .update(anggota)
      .set({
        noTelp: nextTelp,
        username: nextUsername,
        password: nextPassword,
        foto: nextFoto,
        updatedAt: nowIso,
      })
      .where(eq(anggota.id, current.id));

    await setSessionCookie({
      role: "anggota",
      id: current.id,
      username: nextUsername,
      nama: current.nama,
      iat: Date.now(),
    });
    await bumpDataRevision();
    revalidatePath("/");

    const updatedMember: MemberRecord = {
      id: current.id,
      nama: current.nama,
      kelas: current.kelas,
      jenisKelamin: current.jenisKelamin,
      noTelp: nextTelp,
      status: current.status,
      username: nextUsername,
      password: nextPassword,
      foto: nextFoto,
      tanggalDaftar: current.tanggalDaftar,
      updatedAt: nowIso,
    };

    return {
      ok: true,
      id: current.id,
      members: [updatedMember],
      message: "Akun & Foto Profil berhasil diperbarui",
    };
  }

  // Mode Pelatih / Admin
  const id = String(
    payload.id || "ANG-" + String(Date.now()).slice(-5)
  ).trim();
  const nama = String(payload.nama || "").trim();
  const kelas = String(payload.kelas || "SMP").trim();
  if (!nama) {
    return { ok: false, error: "Nama lengkap anggota wajib diisi." };
  }

  const existingRows = await db.select().from(anggota).where(eq(anggota.id, id));
  const oldFoto = existingRows[0]?.foto || "";
  const nextFoto = await uploadDataUrlIfNeeded(
    String(payload.foto ?? oldFoto),
    "members",
    id
  );
  if (oldFoto && oldFoto !== nextFoto) {
    await deleteBlobQuietly(oldFoto);
  }

  const record = {
    id,
    nama,
    kelas,
    jenisKelamin: String(payload.jenisKelamin || "Laki-laki").trim(),
    noTelp: String(payload.noTelp || "").trim(),
    status: String(payload.status || "Aktif").trim(),
    username:
      String(payload.username || "").trim() ||
      nama.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) ||
      "user",
    password: String(payload.password || "123456").trim(),
    foto: nextFoto,
    tanggalDaftar:
      String(payload.tanggalDaftar || "").trim() ||
      existingRows[0]?.tanggalDaftar ||
      formatJakartaDate(),
    updatedAt: nowIso,
  };

  await db
    .insert(anggota)
    .values(record)
    .onConflictDoUpdate({ target: anggota.id, set: record });

  // Sinkronkan nama & kelas terbaru anggota ke riwayat Absensi, Pembayaran, & Bukti TF (parity Code.js:L449-464)
  await Promise.all([
    db.update(absensi).set({ nama, kelas }).where(eq(absensi.idAnggota, id)),
    db
      .update(pembayaran)
      .set({ nama, kelas })
      .where(eq(pembayaran.idAnggota, id)),
    db.update(buktiTf).set({ nama, kelas }).where(eq(buktiTf.idAnggota, id)),
  ]);

  await bumpDataRevision();
  revalidatePath("/");

  const [members, attendance, payments] = await Promise.all([
    readMembersList(),
    readAttendanceList(),
    readPaymentsList(),
  ]);

  return {
    ok: true,
    id,
    members,
    attendance,
    payments,
    message: "Data anggota berhasil disimpan",
  };
}

export async function approveMemberRegistration(id: string) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak." };
  }

  const targetId = String(id || "").trim();
  await db
    .update(anggota)
    .set({ status: "Aktif", updatedAt: new Date().toISOString() })
    .where(eq(anggota.id, targetId));

  await bumpDataRevision();
  revalidatePath("/");

  return {
    ok: true,
    members: await readMembersList(),
    message: "Akun anggota berhasil di-ACC (Aktif)",
  };
}

export async function deleteMemberData(id: string) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak." };
  }

  const targetId = String(id || "").trim();
  const existing = await db
    .select({ foto: anggota.foto })
    .from(anggota)
    .where(eq(anggota.id, targetId));
  if (existing[0]?.foto) {
    await deleteBlobQuietly(existing[0].foto);
  }

  await db.delete(anggota).where(eq(anggota.id, targetId));
  await bumpDataRevision();
  revalidatePath("/");

  return {
    ok: true,
    members: await readMembersList(),
    message: "Data anggota berhasil dihapus",
  };
}
