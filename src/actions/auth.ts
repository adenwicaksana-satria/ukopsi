"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { akunAdmin, anggota, lupaPassword } from "@/db/schema";
import { ensureBaseSeed } from "@/db/seed";
import {
  clearSessionCookie,
  getSessionCookie,
  setSessionCookie,
} from "@/lib/auth";
import { formatJakartaDate, formatJakartaDateTime } from "@/lib/date";
import {
  bumpDataRevision,
  getBootstrapData,
  readResetRequestsList,
} from "./bootstrap";
import type { SessionUser } from "@/lib/types";

export async function loginAction(input: {
  role: "pelatih" | "anggota";
  username: string;
  password: string;
}) {
  await ensureBaseSeed();
  const u = String(input.username || "").trim();
  const p = String(input.password || "").trim();
  if (!u || !p) {
    return { ok: false, status: "EMPTY", message: "Username dan Password wajib diisi." };
  }

  if (input.role === "pelatih") {
    const admins = await db.select().from(akunAdmin);
    const found = admins.find(
      (a) => a.username.toLowerCase().trim() === u.toLowerCase() && a.password === p
    );
    if (!found) {
      return {
        ok: false,
        status: "INVALID",
        message: "Username atau Password Pelatih / Admin tidak sesuai.",
      };
    }

    await setSessionCookie({
      role: "pelatih",
      id: found.id,
      username: found.username,
      nama: found.namaPelatih || "Pelatih",
      iat: Date.now(),
    });
    const boot = await getBootstrapData(true, true);
    const user: SessionUser = {
      role: "pelatih",
      id: found.id,
      username: found.username,
      nama: found.namaPelatih || "Pelatih",
    };
    return { ok: true, status: "OK", user, bootstrap: boot };
  }

  const members = await db.select().from(anggota);
  const foundMem = members.find(
    (m) => m.username.toLowerCase().trim() === u.toLowerCase() && m.password === p
  );
  if (!foundMem) {
    return {
      ok: false,
      status: "NOT_FOUND",
      message: "Username atau Password Anggota salah.",
    };
  }
  if (foundMem.status === "Menunggu ACC Admin") {
    return {
      ok: false,
      status: "PENDING_ACC",
      member: {
        nama: foundMem.nama,
        kelas: foundMem.kelas,
        username: foundMem.username,
        status: foundMem.status,
      },
      message: "Akun Anda masih Menunggu ACC Admin.",
    };
  }
  if (foundMem.status === "Tidak Aktif") {
    return {
      ok: false,
      status: "INACTIVE",
      message: "Akun Anda saat ini berstatus Tidak Aktif. Silakan hubungi Admin / Pelatih.",
    };
  }

  await setSessionCookie({
    role: "anggota",
    id: foundMem.id,
    username: foundMem.username,
    nama: foundMem.nama,
    iat: Date.now(),
  });
  const boot = await getBootstrapData(true, true);
  const user: SessionUser = {
    role: "anggota",
    id: foundMem.id,
    nama: foundMem.nama,
    kelas: foundMem.kelas,
    jenisKelamin: foundMem.jenisKelamin,
    noTelp: foundMem.noTelp,
    status: foundMem.status,
    username: foundMem.username,
    password: foundMem.password,
    foto: foundMem.foto,
    tanggalDaftar: foundMem.tanggalDaftar,
  };
  return { ok: true, status: "OK", user, bootstrap: boot };
}

export async function logoutAction() {
  await clearSessionCookie();
  return { ok: true };
}

export async function registerMemberAction(draft: {
  nama: string;
  noTelp: string;
  kelas: string;
  username: string;
  password: string;
}) {
  await ensureBaseSeed();
  const nama = String(draft.nama || "").trim();
  const noTelp = String(draft.noTelp || "").trim();
  const kelas = String(draft.kelas || "SD").trim();
  const username = String(draft.username || "").trim();
  const password = String(draft.password || "").trim();

  if (!nama || !noTelp || !username || !password) {
    return { ok: false, error: "Mohon lengkapi seluruh kolom registrasi." };
  }

  const [allMembers, allAdmins] = await Promise.all([
    db.select({ username: anggota.username }).from(anggota),
    db.select({ username: akunAdmin.username }).from(akunAdmin),
  ]);

  const lowUser = username.toLowerCase();
  if (
    allMembers.some((m) => m.username.toLowerCase().trim() === lowUser) ||
    allAdmins.some((a) => a.username.toLowerCase().trim() === lowUser)
  ) {
    return {
      ok: false,
      error: `Username "${username}" sudah dipakai akun lain. Silakan pilih username lain.`,
    };
  }

  const id = "ANG-" + String(Date.now()).slice(-5);
  const nowIso = new Date().toISOString();
  const tanggalDaftar = formatJakartaDate();

  await db.insert(anggota).values({
    id,
    nama,
    kelas,
    jenisKelamin: "Laki-laki",
    noTelp,
    status: "Menunggu ACC Admin",
    username,
    password,
    foto: "",
    tanggalDaftar,
    updatedAt: nowIso,
  });

  await bumpDataRevision();
  revalidatePath("/");
  return {
    ok: true,
    member: {
      id,
      nama,
      kelas,
      jenisKelamin: "Laki-laki",
      noTelp,
      status: "Menunggu ACC Admin",
      username,
      password,
      foto: "",
      tanggalDaftar,
      updatedAt: nowIso,
    },
  };
}

export async function updateAdminAccount(payload: {
  username: string;
  password: string;
  nama: string;
}) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak. Hanya Pelatih/Admin." };
  }

  const username = String(payload.username || "").trim();
  const password = String(payload.password || "").trim();
  const nama = String(payload.nama || "Pelatih Aden Satria").trim();
  if (!username || !password) {
    return { ok: false, error: "Username dan password admin tidak boleh kosong." };
  }

  const existing = await db.select().from(akunAdmin);
  const targetId = existing[0]?.id || "admin-1";
  const nowIso = new Date().toISOString();

  await db
    .insert(akunAdmin)
    .values({
      id: targetId,
      username,
      password,
      namaPelatih: nama,
      role: "pelatih",
      updatedAt: nowIso,
    })
    .onConflictDoUpdate({
      target: akunAdmin.id,
      set: { username, password, namaPelatih: nama, updatedAt: nowIso },
    });

  await setSessionCookie({
    role: "pelatih",
    id: targetId,
    username,
    nama,
    iat: Date.now(),
  });
  await bumpDataRevision();
  revalidatePath("/");
  return { ok: true, message: "Username & Password Admin berhasil diperbarui" };
}

export async function submitForgotPasswordRequest(payload: {
  id?: string;
  waktu?: string;
  namaAnggota: string;
  noTelp: string;
  keterangan?: string;
}) {
  const id =
    String(payload.id || "").trim() ||
    "REQ-" + Math.floor(10000 + Math.random() * 90000);
  const waktu = String(payload.waktu || "").trim() || formatJakartaDateTime();
  const namaAnggota = String(payload.namaAnggota || "").trim();
  const noTelp = String(payload.noTelp || "").trim();
  const keterangan =
    String(payload.keterangan || "").trim() || "Lupa Username / Password";

  if (!namaAnggota || !noTelp) {
    return { ok: false, error: "Nama anggota dan nomor WhatsApp wajib diisi." };
  }

  await db
    .insert(lupaPassword)
    .values({
      id,
      waktu,
      namaAnggota,
      noTelp,
      keterangan,
      status: "Menunggu Admin",
    })
    .onConflictDoNothing();

  await bumpDataRevision();
  revalidatePath("/");
  return {
    ok: true,
    id,
    message: "Permintaan terkirim ke Admin/Pelatih",
  };
}

export async function resolveForgotPasswordRequest(id: string, status: string) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak." };
  }

  const targetId = String(id || "").trim();
  if (status === "HAPUS") {
    await db.delete(lupaPassword).where(eq(lupaPassword.id, targetId));
  } else {
    await db
      .update(lupaPassword)
      .set({ status: status || "Sudah Direset Admin" })
      .where(eq(lupaPassword.id, targetId));
  }

  await bumpDataRevision();
  revalidatePath("/");
  return {
    ok: true,
    resetRequests: await readResetRequestsList(),
  };
}
