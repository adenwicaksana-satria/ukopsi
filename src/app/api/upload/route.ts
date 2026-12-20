import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "@/lib/auth";
import { uploadImageToBlob } from "@/lib/blob";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionCookie();
    if (!session) {
      return NextResponse.json(
        { ok: false, error: "Harus login terlebih dahulu untuk upload foto." },
        { status: 401 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") || "transfers");
    const folder: "logo" | "members" | "transfers" =
      folderRaw === "logo"
        ? "logo"
        : folderRaw === "members"
          ? "members"
          : "transfers";

    if (folder === "logo" && session.role !== "pelatih") {
      return NextResponse.json(
        { ok: false, error: "Hanya Pelatih yang dapat mengganti logo tim." },
        { status: 403 }
      );
    }

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { ok: false, error: "File gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    if (file.size > 4 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: "Ukuran foto terlalu besar (maksimal 4 MB)." },
        { status: 413 }
      );
    }

    const contentType = file.type || "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return NextResponse.json(
        { ok: false, error: "Hanya file gambar (JPG/PNG/WebP) yang diizinkan." },
        { status: 400 }
      );
    }

    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const filename =
      "name" in file && typeof file.name === "string" && file.name
        ? file.name
        : `${folder}.jpg`;

    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const url = await uploadImageToBlob(buffer, folder, filename, contentType);
      return NextResponse.json({ ok: true, url });
    }

    // Fallback aman bila diuji lokal tanpa BLOB_READ_WRITE_TOKEN
    const dataUrl = `data:${contentType};base64,${buffer.toString("base64")}`;
    return NextResponse.json({ ok: true, url: dataUrl });
  } catch (err) {
    console.error("Upload API error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Gagal upload gambar" },
      { status: 500 }
    );
  }
}
