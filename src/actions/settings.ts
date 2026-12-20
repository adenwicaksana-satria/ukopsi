"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { pengaturan } from "@/db/schema";
import { getSessionCookie } from "@/lib/auth";
import { deleteBlobQuietly, uploadDataUrlIfNeeded } from "@/lib/blob";
import { bumpDataRevision, readSettingsMap } from "./bootstrap";
import type { AppSettings } from "@/lib/types";

export async function saveAppSettings(settingsObj: Partial<AppSettings>) {
  const session = await getSessionCookie();
  if (!session || session.role !== "pelatih") {
    return { ok: false, error: "Akses ditolak. Hanya Pelatih/Admin." };
  }

  const current = await readSettingsMap();
  const nextLogo = settingsObj.logo_url
    ? await uploadDataUrlIfNeeded(settingsObj.logo_url, "logo", "team-logo")
    : current.logo_url;

  if (current.logo_url && current.logo_url !== nextLogo) {
    await deleteBlobQuietly(current.logo_url);
  }

  const updated: AppSettings = {
    ...current,
    ...settingsObj,
    logo_url: nextLogo,
    updated_at: String(settingsObj.updated_at || Date.now()),
  };

  const now = new Date();
  for (const key of Object.keys(updated)) {
    const val = updated[key] !== undefined && updated[key] !== null ? String(updated[key]) : "";
    await db
      .insert(pengaturan)
      .values({ key, value: val, updatedAt: now })
      .onConflictDoUpdate({
        target: pengaturan.key,
        set: { value: val, updatedAt: now },
      });
  }

  await bumpDataRevision();
  revalidatePath("/");

  return {
    ok: true,
    settings: updated,
    message: "Pengaturan Tim berhasil disimpan",
  };
}
