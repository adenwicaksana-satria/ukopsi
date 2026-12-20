import dotenv from "dotenv";
import { db } from "./index";
import { pengaturan, akunAdmin, appMeta } from "./schema";

dotenv.config({ path: ".env.local" });
dotenv.config();

export async function ensureBaseSeed() {
  const existingSettings = await db.select().from(pengaturan);
  if (existingSettings.length === 0) {
    await db
      .insert(pengaturan)
      .values([
        { key: "nama_team", value: "UKOPSI PANONGAN" },
        {
          key: "subjudul",
          value: "UNIT KEGIATAN OLAHRAGA PENCAK SILAT - KABUPATEN TANGERANG",
        },
        {
          key: "jadwal_latihan",
          value: "Minggu Sore (15:30 - 17:30 WIB) & Kamis Malam (19:30 - 21:30 WIB)",
        },
        { key: "biaya_mingguan", value: "50000" },
        { key: "cp_pelatih", value: "ADEN – 085216439758" },
        { key: "rek_bca", value: "ADEN SATRIA (764-228-8850)" },
        { key: "no_dana", value: "085216439758" },
        { key: "logo_url", value: "/logo_ukopsi.jpg" },
      ])
      .onConflictDoNothing();
  }

  const existingAdmins = await db.select().from(akunAdmin);
  if (existingAdmins.length === 0) {
    await db
      .insert(akunAdmin)
      .values({
        id: "admin-1",
        username: process.env.DEFAULT_ADMIN_USERNAME || "admin",
        password: process.env.DEFAULT_ADMIN_PASSWORD || "admin123",
        namaPelatih: "Pelatih Aden Satria",
        role: "pelatih",
        updatedAt: new Date().toISOString(),
      })
      .onConflictDoNothing();
  }

  await db
    .insert(appMeta)
    .values({ key: "data_rev", value: "REV-" + Date.now() })
    .onConflictDoNothing();
}

if (require.main === module) {
  ensureBaseSeed()
    .then(() => {
      console.log("Seed dasar UKOPSI PANONGAN selesai (safe/non-destruktif).");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Gagal seed:", err);
      process.exit(1);
    });
}
