import { put, del } from "@vercel/blob";

export function isBlobUrl(url?: string | null): boolean {
  if (!url) return false;
  return /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//i.test(url);
}

export async function uploadImageToBlob(
  fileBuffer: Buffer | Blob | File,
  folder: "logo" | "members" | "transfers",
  filename: string,
  contentType = "image/jpeg"
): Promise<string> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error(
      "BLOB_READ_WRITE_TOKEN belum terpasang. Pastikan Vercel Blob store sudah terhubung."
    );
  }
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
  const blobPath = `ukopsi/${folder}/${Date.now()}-${safeName}`;
  const res = await put(blobPath, fileBuffer, {
    access: "public",
    contentType,
    addRandomSuffix: true,
  });
  return res.url;
}

export async function uploadDataUrlIfNeeded(
  value: string,
  folder: "logo" | "members" | "transfers",
  prefix: string
): Promise<string> {
  const raw = String(value || "").trim();
  if (!raw) return "";
  // Jika sudah URL publik / path lokal, langsung kembalikan
  if (/^https?:\/\//i.test(raw) || raw.startsWith("/")) {
    return raw;
  }
  // Jika base64 data URL & Vercel Blob aktif, unggah ke Vercel Blob
  const match = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match && process.env.BLOB_READ_WRITE_TOKEN) {
    const contentType = match[1];
    const ext = contentType.includes("png")
      ? "png"
      : contentType.includes("webp")
        ? "webp"
        : "jpg";
    const buf = Buffer.from(match[2], "base64");
    return await uploadImageToBlob(buf, folder, `${prefix}.${ext}`, contentType);
  }
  // Fallback kompatibel bila BLOB_READ_WRITE_TOKEN belum diatur di dev lokal
  return raw;
}

export async function deleteBlobQuietly(url?: string | null): Promise<void> {
  if (!url || !isBlobUrl(url) || !process.env.BLOB_READ_WRITE_TOKEN) return;
  try {
    await del(url);
  } catch {
    // Abaikan kegagalan hapus blob lama agar operasi DB tetap sukses
  }
}
