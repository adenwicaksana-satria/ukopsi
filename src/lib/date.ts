export const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export const DEFAULT_LOGO_PATH = "/logo_ukopsi.jpg";

export function formatJakartaDate(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value || "2026";
  const m = parts.find((p) => p.type === "month")?.value || "01";
  const d = parts.find((p) => p.type === "day")?.value || "01";
  return `${y}-${m}-${d}`;
}

export function formatJakartaDateTime(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value || "2026";
  const m = parts.find((p) => p.type === "month")?.value || "01";
  const d = parts.find((p) => p.type === "day")?.value || "01";
  const hh = parts.find((p) => p.type === "hour")?.value || "00";
  const mm = parts.find((p) => p.type === "minute")?.value || "00";
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export function formatDateStr(val: unknown): string {
  if (!val) return "";
  if (val instanceof Date) {
    return formatJakartaDate(val);
  }
  return String(val).trim();
}

export function formatRupiah(num: number | string | undefined | null): string {
  return "Rp " + Number(num || 0).toLocaleString("id-ID");
}

export function formatSlotPertemuanStr(
  pertemuanVal?: string,
  mingguVal?: string
): string {
  const p = String(pertemuanVal || "Pertemuan 1").trim();
  if (p.includes("|")) return p;
  if (mingguVal && String(mingguVal).trim()) {
    return String(mingguVal).trim() + " | " + p;
  }
  return p;
}

export function isSamePertemuanSlot(rowPert?: string, recPert?: string): boolean {
  const a = String(rowPert || "").trim();
  const b = String(recPert || "").trim();
  if (a === b) return true;
  if (!a.includes("|") && b.includes("|")) {
    const bPertOnly = b.split("|")[1] ? b.split("|")[1].trim() : b;
    return a === bPertOnly;
  }
  if (a.includes("|") && !b.includes("|")) {
    const aPertOnly = a.split("|")[1] ? a.split("|")[1].trim() : a;
    return aPertOnly === b;
  }
  return false;
}

export function normalizeSlotFields<
  T extends { pertemuan?: string; minggu?: string; _hasExplicitMinggu?: boolean }
>(rec: T): T {
  const rawPert = String(rec.pertemuan || "").trim();
  const rawMinggu = String(rec.minggu || "").trim();

  if (rawPert.includes("|")) {
    const parts = rawPert.split("|").map((s) => s.trim());
    const mNum = parts[0] ? parts[0].match(/[1-5]/) : null;
    rec.minggu = mNum ? "Minggu " + mNum[0] : "Minggu 1";
    rec.pertemuan = parts[1] || "Pertemuan 1";
    rec._hasExplicitMinggu = true;
    return rec;
  }

  if (rawMinggu && /[1-5]/.test(rawMinggu)) {
    const m = rawMinggu.match(/[1-5]/);
    rec.minggu = "Minggu " + (m ? m[0] : "1");
    rec._hasExplicitMinggu = true;
  } else {
    const numMatch = rawPert.match(/[1-5]/);
    rec.minggu = numMatch ? "Minggu " + numMatch[0] : "Minggu 1";
    if (rec._hasExplicitMinggu === undefined) rec._hasExplicitMinggu = false;
  }

  if (!rawPert) {
    rec.pertemuan = "Pertemuan 1";
  }
  return rec;
}

export function getMingguLabel(
  rec: string | { pertemuan?: string; minggu?: string } | null | undefined
): string {
  if (!rec) return "Minggu 1";
  if (typeof rec === "string") {
    const m = rec.match(/[1-5]/);
    return m ? "Minggu " + m[0] : "Minggu 1";
  }
  const rawPert = String(rec.pertemuan || "").trim();
  if (rawPert.includes("|")) {
    const mNum = rawPert.split("|")[0].match(/[1-5]/);
    return mNum ? "Minggu " + mNum[0] : "Minggu 1";
  }
  const rawMinggu = String(rec.minggu || "").trim();
  if (rawMinggu && /[1-5]/.test(rawMinggu)) {
    const m = rawMinggu.match(/[1-5]/);
    return "Minggu " + (m ? m[0] : "1");
  }
  const numMatch = rawPert.match(/[1-5]/);
  return numMatch ? "Minggu " + numMatch[0] : "Minggu 1";
}

export function getPertemuanLabel(
  rec: string | { pertemuan?: string } | null | undefined
): string {
  if (!rec) return "Pertemuan 1";
  if (typeof rec === "string") {
    if (rec.includes("|")) return rec.split("|")[1].trim() || "Pertemuan 1";
    return rec;
  }
  const rawPert = String(rec.pertemuan || "").trim();
  if (rawPert.includes("|")) {
    return rawPert.split("|")[1].trim() || "Pertemuan 1";
  }
  return rawPert || "Pertemuan 1";
}

export function getSlotNumFromLabel(label?: string): number {
  const m = String(label || "").match(/[1-9]\d*/);
  return m ? Number(m[0]) : 99;
}

export function sortSlotRecordsChrono<
  T extends {
    tahun?: number;
    bulan?: number;
    pertemuan?: string;
    minggu?: string;
    nama?: string;
    tanggal?: string;
    tanggalMulai?: string;
  }
>(records: T[], dateField: "tanggal" | "tanggalMulai"): T[] {
  return [...(records || [])].sort((a, b) => {
    const yDiff = Number(a.tahun || 0) - Number(b.tahun || 0);
    if (yDiff !== 0) return yDiff;
    const mDiff = Number(a.bulan || 0) - Number(b.bulan || 0);
    if (mDiff !== 0) return mDiff;
    const wDiff =
      getSlotNumFromLabel(getMingguLabel(a)) -
      getSlotNumFromLabel(getMingguLabel(b));
    if (wDiff !== 0) return wDiff;
    const pDiff =
      getSlotNumFromLabel(getPertemuanLabel(a)) -
      getSlotNumFromLabel(getPertemuanLabel(b));
    if (pDiff !== 0) return pDiff;
    const dA = String(a[dateField] || "");
    const dB = String(b[dateField] || "");
    if (dA !== dB) return dA.localeCompare(dB);
    return String(a.nama || "").localeCompare(String(b.nama || ""), "id", {
      sensitivity: "base",
    });
  });
}

export function isTransferVerifiedStatus(status?: string): boolean {
  const s = String(status || "").toLowerCase();
  return (
    s.includes("diterima") ||
    s.includes("disetujui") ||
    s.includes("terverifikasi") ||
    s.includes("lunas")
  );
}

export function matchMemberRecord(
  rec: { idAnggota?: string; nama?: string } | null | undefined,
  memOrId: string | { id?: string; nama?: string } | null | undefined,
  members?: Array<{ id: string; nama: string }>
): boolean {
  if (!rec || !memOrId) return false;
  if (memOrId === "ALL") return true;
  let targetId = "";
  let targetName = "";
  if (typeof memOrId === "object") {
    targetId = String(memOrId.id || "").trim();
    targetName = String(memOrId.nama || "").toLowerCase().trim();
  } else {
    targetId = String(memOrId || "").trim();
    const found = (members || []).find(
      (m) => String(m.id).trim() === targetId
    );
    if (found) targetName = String(found.nama || "").toLowerCase().trim();
  }
  const recId = String(rec.idAnggota || "").trim();
  const recName = String(rec.nama || "").toLowerCase().trim();
  if (targetId && recId && recId === targetId) return true;
  if (targetName && recName && recName === targetName) return true;
  return false;
}

export function escapeHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
