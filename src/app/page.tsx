import { getBootstrapData } from "@/actions/bootstrap";
import UkopsiApp from "@/components/UkopsiApp";
import { DEFAULT_LOGO_PATH } from "@/lib/date";
import type { BootstrapPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

const FALLBACK_BOOTSTRAP: BootstrapPayload = {
  ok: true,
  serverTs: 0,
  serverRev: "",
  sessionUser: null,
  settings: {
    nama_team: "UKOPSI PANONGAN",
    subjudul: "UNIT KEGIATAN OLAHRAGA PENCAK SILAT - KABUPATEN TANGERANG",
    jadwal_latihan:
      "Minggu Sore (15:30 - 17:30 WIB) & Kamis Malam (19:30 - 21:30 WIB)",
    biaya_mingguan: "50000",
    cp_pelatih: "ADEN – 085216439758",
    rek_bca: "ADEN SATRIA (764-228-8850)",
    no_dana: "085216439758",
    logo_url: DEFAULT_LOGO_PATH,
  },
  admins: [],
  members: [],
  attendance: [],
  payments: [],
  transfers: [],
  resetRequests: [],
  dataReports: [],
};

export default async function HomePage() {
  let initialBootstrap: BootstrapPayload = FALLBACK_BOOTSTRAP;
  try {
    initialBootstrap = await getBootstrapData(false, true);
  } catch (err) {
    console.error("Initial bootstrap load failed:", err);
  }
  return <UkopsiApp initialBootstrap={initialBootstrap} />;
}
