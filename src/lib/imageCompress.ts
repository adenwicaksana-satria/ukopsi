"use client";

/**
 * Kompresi gambar otomatis di browser agar selalu aman (< 1.5 MB)
 * dari batas payload 4.5 MB Vercel Hobby sekaligus tetap tajam saat dibuka.
 */
export function compressImageFileToBlob(
  file: File,
  maxDimension = 1280,
  maxBytes = 1200 * 1024
): Promise<{ blob: Blob; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar"));
    reader.onload = (evt) => {
      const dataUrl = String(evt.target?.result || "");
      const img = new Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid"));
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxDimension) {
          h = Math.round((h * maxDimension) / w);
          w = maxDimension;
        } else if (h >= w && h > maxDimension) {
          w = Math.round((w * maxDimension) / h);
          h = maxDimension;
        }
        canvas.width = Math.max(1, w);
        canvas.height = Math.max(1, h);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas tidak didukung browser"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const tryEncode = (quality: number) => {
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error("Gagal mengompres gambar"));
                return;
              }
              if (blob.size > maxBytes && quality > 0.4) {
                tryEncode(Math.max(0.38, quality - 0.12));
                return;
              }
              const previewUrl = URL.createObjectURL(blob);
              resolve({ blob, previewUrl });
            },
            "image/jpeg",
            quality
          );
        };
        tryEncode(0.82);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadCompressedImage(
  file: File,
  folder: "logo" | "members" | "transfers"
): Promise<{ url: string; previewUrl: string }> {
  const maxDim = folder === "transfers" ? 1280 : 600;
  const { blob, previewUrl } = await compressImageFileToBlob(file, maxDim);
  const fd = new FormData();
  fd.append("file", blob, file.name.replace(/\.[^.]+$/, "") + ".jpg");
  fd.append("folder", folder);

  const res = await fetch("/api/upload", {
    method: "POST",
    body: fd,
  });
  const json = await res.json();
  if (!res.ok || !json.ok || !json.url) {
    throw new Error(json.error || "Gagal mengunggah foto ke Vercel Blob");
  }
  return { url: json.url as string, previewUrl };
}
