import dotenv from "dotenv";
import fs from "fs";
import path from "path";

dotenv.config({ path: ".env.local" });
dotenv.config();
import { db } from "../src/db";
import { uploadDataUrlIfNeeded } from "../src/lib/blob";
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
} from "../src/db/schema";

/**
 * Parser CSV standar RFC-4180 (mendukung sel multi-baris, tanda kutip, & base64 panjang)
 */
function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const clean = content.replace(/^\uFEFF/, "");

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell);
        cell = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

function findCsvFile(dir: string, keywords: string[]): string | null {
  if (!fs.existsSync(dir)) return null;
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".csv"));
  for (const kw of keywords) {
    const lowKw = kw.toLowerCase();
    const match = files.find((f) => f.toLowerCase().includes(lowKw));
    if (match) return path.join(dir, match);
  }
  return null;
}

function parseIntSafe(val: string | undefined, fallback: number): number {
  const cleaned = String(val || "").replace(/[^\d-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && cleaned !== "" ? n : fallback;
}

function normalizeIdPhone(val: string | undefined): string {
  const s = String(val || "").trim();
  if (/^8\d{8,12}$/.test(s)) return "0" + s;
  return s;
}

async function migrateImageSafe(
  raw: string,
  folder: "logo" | "members" | "transfers",
  prefix: string
): Promise<string> {
  if (!raw || !raw.startsWith("data:image/")) return raw;
  try {
    return await uploadDataUrlIfNeeded(raw, folder, prefix);
  } catch (err) {
    console.warn(`⚠️ Fallback base64 untuk ${prefix}:`, err instanceof Error ? err.message : err);
    return raw;
  }
}

async function runImport() {
  const csvDir = path.join(process.cwd(), "data-csv");
  if (!fs.existsSync(csvDir)) {
    console.log("Folder data-csv/ tidak ditemukan. Buat folder data-csv/ lalu taruh file .csv dari Google Sheets.");
    return;
  }

  // 1. Pengaturan
  const fSet = findCsvFile(csvDir, ["pengaturan"]);
  if (fSet) {
    const rows = parseCsv(fs.readFileSync(fSet, "utf8")).slice(1);
    let count = 0;
    for (const r of rows) {
      const key = String(r[0] || "").trim();
      if (!key) continue;
      let value = String(r[1] ?? "");
      if (key === "no_dana") value = normalizeIdPhone(value);
      if (key === "logo_url" && value.startsWith("data:image/")) {
        value = await migrateImageSafe(value, "logo", "team-logo");
      }
      await db
        .insert(pengaturan)
        .values({ key, value })
        .onConflictDoUpdate({
          target: pengaturan.key,
          set: { value, updatedAt: new Date() },
        });
      count++;
    }
    console.log(`✅ Pengaturan: ${count} baris diimpor dari ${path.basename(fSet)}`);
  }

  // 2. Akun_Admin
  const fAdm = findCsvFile(csvDir, ["akun_admin", "akun admin", "admin"]);
  if (fAdm) {
    const rows = parseCsv(fs.readFileSync(fAdm, "utf8")).slice(1);
    let count = 0;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const username = String(r[0] || "").trim();
      if (!username) continue;
      const id = `admin-${i + 1}`;
      await db
        .insert(akunAdmin)
        .values({
          id,
          username,
          password: String(r[1] || "admin123").trim(),
          namaPelatih: String(r[2] || "Pelatih").trim(),
          role: "pelatih",
          updatedAt: String(r[4] || new Date().toISOString()),
        })
        .onConflictDoUpdate({
          target: akunAdmin.id,
          set: {
            username,
            password: String(r[1] || "admin123").trim(),
            namaPelatih: String(r[2] || "Pelatih").trim(),
            updatedAt: String(r[4] || new Date().toISOString()),
          },
        });
      count++;
    }
    console.log(`✅ Akun_Admin: ${count} baris diimpor dari ${path.basename(fAdm)}`);
  }

  // 3. Anggota
  const fMem = findCsvFile(csvDir, ["anggota"]);
  if (fMem) {
    const rows = parseCsv(fs.readFileSync(fMem, "utf8")).slice(1);
    let count = 0;
    for (const r of rows) {
      const id = String(r[0] || "").trim();
      const nama = String(r[1] || "").trim();
      if (!id && !nama) continue;
      const finalId = id || `ANG-${10000 + count}`;
      const fotoVal = await migrateImageSafe(String(r[8] || ""), "members", finalId);
      const record = {
        id: finalId,
        nama,
        kelas: String(r[2] || "SMP").trim(),
        jenisKelamin: String(r[3] || "Laki-laki").trim(),
        noTelp: normalizeIdPhone(r[4]),
        status: String(r[5] || "Aktif").trim(),
        username: String(r[6] || "").trim(),
        password: String(r[7] || "123456").trim(),
        foto: fotoVal,
        tanggalDaftar: String(r[9] || "").trim(),
        updatedAt: new Date().toISOString(),
      };
      await db
        .insert(anggota)
        .values(record)
        .onConflictDoUpdate({ target: anggota.id, set: record });
      count++;
    }
    console.log(`✅ Anggota: ${count} baris diimpor dari ${path.basename(fMem)}`);
  }

  // 4. Absensi
  const fAtt = findCsvFile(csvDir, ["absensi"]);
  if (fAtt) {
    const rows = parseCsv(fs.readFileSync(fAtt, "utf8")).slice(1);
    let count = 0;
    for (const r of rows) {
      const id = String(r[0] || "").trim();
      if (!id && !r[5] && !r[6]) continue;
      const finalId = id || `ABS-${100000 + count}`;
      const record = {
        id: finalId,
        tanggal: String(r[1] || "").trim(),
        bulan: parseIntSafe(r[2], 1),
        tahun: parseIntSafe(r[3], new Date().getFullYear()),
        pertemuan: String(r[4] || "Pertemuan 1").trim(),
        idAnggota: String(r[5] || "").trim(),
        nama: String(r[6] || "").trim(),
        kelas: String(r[7] || "").trim(),
        statusKehadiran: String(r[8] || "Hadir").trim(),
        keterangan: String(r[9] || ""),
        updatedAt: String(r[10] || new Date().toISOString()),
      };
      await db
        .insert(absensi)
        .values(record)
        .onConflictDoUpdate({ target: absensi.id, set: record });
      count++;
    }
    console.log(`✅ Absensi: ${count} baris diimpor dari ${path.basename(fAtt)}`);
  }

  // 5. Pembayaran
  const fPay = findCsvFile(csvDir, ["pembayaran"]);
  if (fPay) {
    const rows = parseCsv(fs.readFileSync(fPay, "utf8")).slice(1);
    let count = 0;
    for (const r of rows) {
      const id = String(r[0] || "").trim();
      if (!id && !r[5] && !r[6]) continue;
      const finalId = id || `PAY-${100000 + count}`;
      const record = {
        id: finalId,
        tanggalMulai: String(r[1] || "").trim(),
        bulan: parseIntSafe(r[2], 1),
        tahun: parseIntSafe(r[3], new Date().getFullYear()),
        pertemuan: String(r[4] || "Pertemuan 1").trim(),
        idAnggota: String(r[5] || "").trim(),
        nama: String(r[6] || "").trim(),
        kelas: String(r[7] || "").trim(),
        nominal: parseIntSafe(r[8], 50000),
        statusPembayaran: String(r[9] || "Belum Lunas").trim(),
        keterangan: String(r[10] || ""),
        updatedAt: String(r[11] || new Date().toISOString()),
      };
      await db
        .insert(pembayaran)
        .values(record)
        .onConflictDoUpdate({ target: pembayaran.id, set: record });
      count++;
    }
    console.log(`✅ Pembayaran: ${count} baris diimpor dari ${path.basename(fPay)}`);
  }

  // 6. Bukti_TF
  const fTf = findCsvFile(csvDir, ["bukti_tf", "bukti tf", "transfer"]);
  if (fTf) {
    const rows = parseCsv(fs.readFileSync(fTf, "utf8")).slice(1);
    let count = 0;
    for (const r of rows) {
      const id = String(r[0] || "").trim();
      if (!id && !r[2] && !r[3]) continue;
      const finalId = id || `TF-${100000 + count}`;
      const buktiUrlVal = await migrateImageSafe(String(r[11] || ""), "transfers", finalId);
      const record = {
        id: finalId,
        tanggalUpload: String(r[1] || "").trim(),
        idAnggota: String(r[2] || "").trim(),
        nama: String(r[3] || "").trim(),
        kelas: String(r[4] || "").trim(),
        bulan: parseIntSafe(r[5], 1),
        tahun: parseIntSafe(r[6], new Date().getFullYear()),
        pertemuan: String(r[7] || "-").trim(),
        nominal: parseIntSafe(r[8], 50000),
        metode: String(r[9] || "BCA").trim(),
        catatan: String(r[10] || ""),
        buktiUrl: buktiUrlVal,
        statusVerifikasi: String(r[12] || "Menunggu Konfirmasi").trim(),
      };
      await db
        .insert(buktiTf)
        .values(record)
        .onConflictDoUpdate({ target: buktiTf.id, set: record });
      count++;
    }
    console.log(`✅ Bukti_TF: ${count} baris diimpor dari ${path.basename(fTf)}`);
  }

  // 7. Lupa_Password
  const fReset = findCsvFile(csvDir, ["lupa_password", "lupa password", "reset"]);
  if (fReset) {
    const rows = parseCsv(fs.readFileSync(fReset, "utf8")).slice(1);
    let count = 0;
    for (const r of rows) {
      const id = String(r[0] || "").trim();
      if (!id && !r[2]) continue;
      const finalId = id || `REQ-${10000 + count}`;
      const record = {
        id: finalId,
        waktu: String(r[1] || "").trim(),
        namaAnggota: String(r[2] || "").trim(),
        noTelp: String(r[3] || "").trim(),
        keterangan: String(r[4] || ""),
        status: String(r[5] || "Menunggu Admin").trim(),
      };
      await db
        .insert(lupaPassword)
        .values(record)
        .onConflictDoUpdate({ target: lupaPassword.id, set: record });
      count++;
    }
    console.log(`✅ Lupa_Password: ${count} baris diimpor dari ${path.basename(fReset)}`);
  }

  // 8. Laporan_Ketidaksesuaian
  const fRep = findCsvFile(csvDir, ["laporan_ketidaksesuaian", "laporan"]);
  if (fRep) {
    const rows = parseCsv(fs.readFileSync(fRep, "utf8")).slice(1);
    let count = 0;
    for (const r of rows) {
      const id = String(r[0] || "").trim();
      if (!id && !r[3]) continue;
      const finalId = id || `LAP-${100000 + count}`;
      const record = {
        id: finalId,
        waktu: String(r[1] || "").trim(),
        idAnggota: String(r[2] || "").trim(),
        namaAnggota: String(r[3] || "").trim(),
        kelas: String(r[4] || "").trim(),
        noTelp: String(r[5] || "").trim(),
        kategori: String(r[6] || "Data Pembayaran Tidak Sesuai").trim(),
        bulan: parseIntSafe(r[7], 1),
        tahun: parseIntSafe(r[8], new Date().getFullYear()),
        pertemuan: String(r[9] || "Pertemuan 1").trim(),
        keterangan: String(r[10] || ""),
        status: String(r[11] || "Menunggu Dicek Admin").trim(),
        updatedAt: String(r[12] || new Date().toISOString()),
      };
      await db
        .insert(laporanKetidaksesuaian)
        .values(record)
        .onConflictDoUpdate({ target: laporanKetidaksesuaian.id, set: record });
      count++;
    }
    console.log(`✅ Laporan_Ketidaksesuaian: ${count} baris diimpor dari ${path.basename(fRep)}`);
  }

  // Perbarui revisi data
  const rev = "REV-" + Date.now();
  await db
    .insert(appMeta)
    .values({ key: "data_rev", value: rev })
    .onConflictDoUpdate({
      target: appMeta.key,
      set: { value: rev, updatedAt: new Date() },
    });

  console.log("🎉 Proses import CSV ke Neon PostgreSQL selesai!");
}

runImport()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Error import CSV:", err);
    process.exit(1);
  });
