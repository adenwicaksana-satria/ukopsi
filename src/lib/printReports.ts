"use client";

import {
  DEFAULT_LOGO_PATH,
  MONTH_NAMES,
  escapeHtml,
  formatRupiah,
  getMingguLabel,
  getPertemuanLabel,
  getSlotNumFromLabel,
  matchMemberRecord,
  sortSlotRecordsChrono,
} from "./date";
import type {
  AppSettings,
  AttendanceRecord,
  MemberRecord,
  PaymentRecord,
  SessionUser,
  TransferRecord,
} from "./types";

export interface PrintRekapParams {
  mode: "coach" | "member";
  settings: AppSettings;
  members: MemberRecord[];
  attendance: AttendanceRecord[];
  currentUser?: SessionUser | null;
  memId: string;
  mingguFilter: string;
  statusFilter: string;
  sMonth: number;
  sYear: number;
  eMonth: number;
  eYear: number;
}

export function openPrintRekapAttendanceTab(params: PrintRekapParams): boolean {
  const {
    mode,
    settings: s,
    members,
    attendance,
    currentUser,
    memId,
    mingguFilter,
    statusFilter,
    sMonth,
    sYear,
    eMonth,
    eYear,
  } = params;

  const logo = s.logo_url || DEFAULT_LOGO_PATH;
  const minVal = Math.min(sYear * 12 + sMonth, eYear * 12 + eMonth);
  const maxVal = Math.max(sYear * 12 + sMonth, eYear * 12 + eMonth);
  const mingguStr =
    mingguFilter === "ALL" ? "Semua Minggu (1 - 5)" : mingguFilter;
  const periodeStr = `${MONTH_NAMES[sMonth - 1]} ${sYear} s/d ${MONTH_NAMES[eMonth - 1]} ${eYear} (${mingguStr})`;

  const rawFilteredAtt = attendance.filter((a) => {
    const matchM = memId === "ALL" || matchMemberRecord(a, memId, members);
    const matchMinggu =
      mingguFilter === "ALL" || getMingguLabel(a) === mingguFilter;
    const val = Number(a.tahun) * 12 + Number(a.bulan);
    return matchM && matchMinggu && val >= minVal && val <= maxVal;
  });

  const isCoachMode = mode === "coach";
  let detailRecords = isCoachMode
    ? [...rawFilteredAtt].sort((a, b) => {
        const nDiff = String(a.nama || "").localeCompare(
          String(b.nama || ""),
          "id",
          { sensitivity: "base" }
        );
        if (nDiff !== 0) return nDiff;
        const idDiff = String(a.idAnggota || "").localeCompare(
          String(b.idAnggota || "")
        );
        if (idDiff !== 0) return idDiff;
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
        return String(a.tanggal || "").localeCompare(String(b.tanggal || ""));
      })
    : sortSlotRecordsChrono(rawFilteredAtt, "tanggal");

  const rawMembers =
    memId === "ALL"
      ? members
      : members.filter(
          (m) =>
            m.id === memId ||
            (currentUser &&
              matchMemberRecord({ idAnggota: m.id, nama: m.nama }, currentUser))
        );
  let targetMembers = [...rawMembers].sort((a, b) =>
    String(a.nama || "").localeCompare(String(b.nama || ""), "id", {
      sensitivity: "base",
    })
  );

  if (isCoachMode && statusFilter !== "ALL") {
    targetMembers = targetMembers.filter((m) => {
      const mRecs = rawFilteredAtt.filter((r) => matchMemberRecord(r, m));
      const h = mRecs.filter((r) => r.status === "Hadir").length;
      if (statusFilter === "Hadir") return h > 0;
      if (statusFilter === "Tidak Hadir") return h === 0 && mRecs.length > 0;
      return true;
    });
    detailRecords = detailRecords.filter((r) =>
      targetMembers.some((m) => matchMemberRecord(r, m))
    );
  }

  const statusMetaStr =
    isCoachMode && statusFilter !== "ALL"
      ? " | Status: <b>" + escapeHtml(statusFilter) + "</b>"
      : "";

  const rekapRowsHtml = targetMembers
    .map((m, i) => {
      const mRecs = detailRecords.filter((r) => matchMemberRecord(r, m));
      const h = mRecs.filter((r) => r.status === "Hadir").length;
      const iz = mRecs.filter((r) => r.status === "Izin").length;
      const tot = mRecs.length;
      const pct = tot > 0 ? Math.round((h / tot) * 100) : 0;
      return (
        '<tr class="data-row">' +
        '<td class="tc nowrap">' + (i + 1) + "</td>" +
        "<td><b>" + escapeHtml(m.nama) + "</b></td>" +
        '<td class="tc nowrap">' + escapeHtml(m.kelas) + "</td>" +
        '<td class="tc nowrap" style="color:#15803d;font-weight:700;">' + h + "</td>" +
        '<td class="tc nowrap" style="color:#b91c1c;font-weight:700;">' + iz + "</td>" +
        '<td class="tc nowrap" style="font-weight:700;">' + tot + "</td>" +
        '<td class="tc nowrap" style="font-weight:700;">' + pct + "%</td>" +
        "</tr>"
      );
    })
    .join("");

  const getAttPrintGroupKey = (r: AttendanceRecord) => {
    const mLbl = getMingguLabel(r);
    const ym = r.tahun + "-" + String(r.bulan).padStart(2, "0");
    if (isCoachMode) {
      return (
        String(r.nama || "").toLowerCase().trim() +
        "|" +
        String(r.idAnggota || "").trim() +
        "|" +
        ym +
        "|" +
        mLbl
      );
    }
    return ym + "|" + mLbl;
  };

  const attGroupCounts: Record<string, { total: number; hadir: number; izin: number }> = {};
  detailRecords.forEach((r) => {
    const gk = getAttPrintGroupKey(r);
    if (!attGroupCounts[gk]) attGroupCounts[gk] = { total: 0, hadir: 0, izin: 0 };
    attGroupCounts[gk].total++;
    if (r.status === "Hadir") attGroupCounts[gk].hadir++;
    else attGroupCounts[gk].izin++;
  });

  const detailRowParts: string[] = [];
  let lastAttGroupKey = "";
  detailRecords.forEach((r, i) => {
    const mLbl = getMingguLabel(r);
    const pLbl = getPertemuanLabel(r);
    const blnThn = MONTH_NAMES[(r.bulan || 1) - 1] + " " + r.tahun;
    const gk = getAttPrintGroupKey(r);
    if (gk !== lastAttGroupKey) {
      lastAttGroupKey = gk;
      const cnt = attGroupCounts[gk];
      const grpTitle = isCoachMode
        ? escapeHtml(r.nama || "-") +
          " (" +
          escapeHtml(r.kelas || "-") +
          ") &mdash; " +
          escapeHtml(blnThn) +
          " &bull; " +
          escapeHtml(mLbl)
        : escapeHtml(blnThn) + " &mdash; " + escapeHtml(mLbl);
      detailRowParts.push(
        '<tr class="week-group-row"><td colspan="9">' +
          grpTitle +
          ' <span class="wg-meta">(' +
          cnt.total +
          " Data &bull; Hadir: " +
          cnt.hadir +
          " | Izin: " +
          cnt.izin +
          ")</span></td></tr>"
      );
    }
    const stCellCls =
      r.status === "Hadir" ? "status-cell-hadir" : "status-cell-izin";
    detailRowParts.push(
      '<tr class="data-row">' +
        '<td class="tc nowrap">' + (i + 1) + "</td>" +
        '<td class="tc nowrap">' + escapeHtml(r.tanggal || "-") + "</td>" +
        '<td class="nowrap">' + escapeHtml(blnThn) + "</td>" +
        '<td class="tc nowrap"><b>' + escapeHtml(mLbl) + "</b></td>" +
        '<td class="tc nowrap">' + escapeHtml(pLbl) + "</td>" +
        "<td><b>" + escapeHtml(r.nama || "-") + "</b></td>" +
        '<td class="tc nowrap">' + escapeHtml(r.kelas || "-") + "</td>" +
        '<td class="tc nowrap ' + stCellCls + '">' + escapeHtml(r.status || "-") + "</td>" +
        "<td>" + escapeHtml(r.keterangan || "-") + "</td>" +
        "</tr>"
    );
  });

  const detailRowsHtml = detailRowParts.join("");
  const detailSecTitle = isCoachMode
    ? "B. Rincian Kehadiran Per Nama Murid &amp; Minggu Ke"
    : "B. Rincian Kehadiran Per Minggu &amp; Pertemuan";
  const toolbarNote = isCoachMode
    ? "Data dikelompokkan rapi per Nama Murid &amp; Minggu Ke (Hijau = Hadir, Merah = Izin). Klik <b>Cetak / Print</b> jika sudah sesuai."
    : "Data sudah diurutkan rapi per Bulan &amp; Minggu Ke (Minggu 1 &rarr; 5). Klik <b>Cetak / Print</b> jika sudah sesuai.";

  const win = window.open("", "_blank");
  if (!win) return false;

  const subjectName =
    memId === "ALL" ? "Semua Anggota" : rawMembers[0]?.nama || currentUser?.nama || "";
  const pelatihShort = String(s.cp_pelatih || "Pelatih").split("–")[0].trim();
  const tglCetak = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  win.document.write(
    '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8">' +
      "<title>Cetak Rekap Absensi - " + escapeHtml(s.nama_team) + "</title>" +
      "<style>" +
      "@page { size: auto; margin: 10mm; }" +
      "* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }" +
      "body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #f1f5f9; }" +
      ".preview-toolbar { max-width: 1020px; margin: 0 auto 18px; background: #0a2547; color: #fff; padding: 14px 20px; border-radius: 12px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; box-shadow: 0 6px 20px rgba(0,0,0,0.15); }" +
      ".toolbar-btns { display: flex; gap: 10px; }" +
      ".btn-act { padding: 10px 18px; border-radius: 8px; border: none; font-weight: 700; cursor: pointer; font-size: 14px; }" +
      ".btn-print { background: #10b981; color: #fff; }" +
      ".btn-back { background: #ffffff; color: #0a2547; }" +
      ".sheet { max-width: 1020px; margin: 0 auto; background: #fff; padding: 30px 34px; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.08); }" +
      ".kop { display: flex; align-items: center; gap: 18px; border-bottom: 3px double #0a2547; padding-bottom: 14px; margin-bottom: 18px; }" +
      ".kop img { width: 78px; height: 78px; border-radius: 50%; object-fit: cover; }" +
      ".kop-text h1 { margin: 0; font-size: 21px; color: #0a2547; text-transform: uppercase; }" +
      ".kop-text p { margin: 4px 0 0; font-size: 12.5px; color: #475569; font-weight: 600; }" +
      "h3.sec-title { font-size: 14px; margin: 20px 0 10px; color: #0a2547; text-transform: uppercase; letter-spacing: 0.3px; }" +
      "table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12px; }" +
      "thead { display: table-header-group; } tr { page-break-inside: avoid; break-inside: avoid; }" +
      "th, td { border: 1px solid #cbd5e1; padding: 7px 8px; vertical-align: middle; }" +
      "th { background: #0f3566; color: #ffffff; text-transform: uppercase; font-size: 11px; letter-spacing: 0.3px; text-align: center; }" +
      ".tc { text-align: center; } .nowrap { white-space: nowrap; }" +
      "tr.data-row:nth-child(even) td { background: #f8fafc; }" +
      "tr.week-group-row td { background: #e6f0fd !important; color: #0a2547; font-weight: 800; font-size: 12px; padding: 8px 10px; border-top: 2px solid #93c5fd; border-bottom: 1.5px solid #93c5fd; }" +
      ".wg-meta { font-weight: 600; color: #334155; font-size: 11.5px; margin-left: 6px; }" +
      "td.status-cell-hadir { background: #bbf7d0 !important; color: #14532d !important; font-weight: 800; }" +
      "td.status-cell-izin { background: #fecaca !important; color: #991b1b !important; font-weight: 800; }" +
      "@media print { body { background: #fff; padding: 0; } .preview-toolbar { display: none !important; } .sheet { box-shadow: none; padding: 4px; max-width: 100%; border-radius: 0; } }" +
      "</style></head><body>" +
      '<div class="preview-toolbar">' +
        '<div><b>PREVIEW CETAK REKAP ABSENSI</b><br><small style="color:#cbd5e1;">' + toolbarNote + "</small></div>" +
        '<div class="toolbar-btns">' +
          '<button class="btn-act btn-back" onclick="window.close()">&larr; Kembali ke Web</button>' +
          '<button class="btn-act btn-print" onclick="window.print()">Cetak / Print Sekarang</button>' +
        "</div>" +
      "</div>" +
      '<div class="sheet">' +
        '<div class="kop">' +
          '<img src="' + escapeHtml(logo) + '" alt="Logo Team">' +
          '<div class="kop-text">' +
            "<h1>" + escapeHtml(s.nama_team) + "</h1>" +
            "<p>" + escapeHtml(s.subjudul) + "</p>" +
            "<p>Jadwal: " + escapeHtml(s.jadwal_latihan) + " | CP Pelatih: " + escapeHtml(s.cp_pelatih) + "</p>" +
          "</div>" +
        "</div>" +
        '<div style="margin-bottom:14px;font-size:13px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 14px;">' +
          "<b>LAPORAN REKAPITULASI ABSENSI KEHADIRAN ANGGOTA</b><br>" +
          "Periode: <b>" + escapeHtml(periodeStr) + "</b> | Subjek: <b>" + escapeHtml(subjectName) + "</b>" + statusMetaStr +
        "</div>" +
        '<h3 class="sec-title">A. Ringkasan Kehadiran</h3>' +
        "<table><thead><tr>" +
          '<th style="width:40px;">No</th><th>Nama Anggota</th><th style="width:105px;">Kelas</th><th style="width:80px;">Hadir</th><th style="width:80px;">Izin</th><th style="width:110px;">Total Pertemuan</th><th style="width:90px;">Persentase</th>' +
        "</tr></thead><tbody>" +
          (rekapRowsHtml || '<tr><td colspan="7" class="tc">Tidak ada data</td></tr>') +
        "</tbody></table>" +
        '<h3 class="sec-title">' + detailSecTitle + "</h3>" +
        "<table><thead><tr>" +
          '<th style="width:36px;">No</th><th class="nowrap">Tanggal</th><th class="nowrap">Bulan &amp; Tahun</th><th class="nowrap">Minggu Ke</th><th class="nowrap">Pertemuan</th><th>Nama Anggota</th><th class="nowrap">Kelas</th><th class="nowrap">Status</th><th>Keterangan</th>' +
        "</tr></thead><tbody>" +
          (detailRowsHtml || '<tr><td colspan="9" class="tc">Tidak ada rincian absensi</td></tr>') +
        "</tbody></table>" +
        '<div style="margin-top:30px;display:flex;justify-content:flex-end;">' +
          '<div style="text-align:center;width:230px;font-size:12.5px;">' +
            "<p>Tangerang, " + escapeHtml(tglCetak) + "</p>" +
            '<p style="margin-bottom:54px;">Pelatih ' + escapeHtml(s.nama_team) + "</p>" +
            "<b>( " + escapeHtml(pelatihShort) + " )</b>" +
          "</div>" +
        "</div>" +
      "</div></body></html>"
  );
  win.document.close();
  return true;
}

export interface PrintPaymentParams {
  mode: "coach" | "member";
  settings: AppSettings;
  members: MemberRecord[];
  payments: PaymentRecord[];
  transfers: TransferRecord[];
  currentUser?: SessionUser | null;
  memId: string;
  mingguFilter: string;
  statusFilter: string;
  sMonth: number;
  sYear: number;
  eMonth: number;
  eYear: number;
}

export function openPrintPaymentReportTab(params: PrintPaymentParams): boolean {
  const {
    mode,
    settings: s,
    members,
    payments,
    transfers,
    currentUser,
    memId,
    mingguFilter,
    statusFilter,
    sMonth,
    sYear,
    eMonth,
    eYear,
  } = params;

  const logo = s.logo_url || DEFAULT_LOGO_PATH;
  const minVal = Math.min(sYear * 12 + sMonth, eYear * 12 + eMonth);
  const maxVal = Math.max(sYear * 12 + sMonth, eYear * 12 + eMonth);

  const periodFiltered = payments.filter((p) => {
    const matchMem = memId === "ALL" || matchMemberRecord(p, memId, members);
    const matchMinggu =
      !mingguFilter ||
      mingguFilter === "ALL" ||
      getMingguLabel(p) === mingguFilter;
    const pVal = Number(p.tahun) * 12 + Number(p.bulan);
    return matchMem && matchMinggu && pVal >= minVal && pVal <= maxVal;
  });

  let records = sortSlotRecordsChrono(periodFiltered, "tanggalMulai");
  if (mode === "coach" && statusFilter !== "ALL") {
    records = records.filter((r) =>
      statusFilter === "Lunas" ? r.status === "Lunas" : r.status !== "Lunas"
    );
  }
  const statusMetaStr =
    mode === "coach" && statusFilter !== "ALL"
      ? " | Status: <b>" +
        (statusFilter === "Lunas" ? "Sudah Lunas" : "Belum Lunas") +
        "</b>"
      : "";

  const selectedMemObj =
    memId !== "ALL"
      ? members.find((m) => m.id === memId) ||
        (currentUser && currentUser.role === "anggota"
          ? { nama: currentUser.nama, kelas: currentUser.kelas || "-" }
          : null)
      : null;

  const mingguStr =
    mingguFilter === "ALL" ? "Semua Minggu (1 - 5)" : mingguFilter;
  const periodeStr =
    MONTH_NAMES[sMonth - 1] +
    " " +
    sYear +
    " s/d " +
    MONTH_NAMES[eMonth - 1] +
    " " +
    eYear +
    " (" +
    mingguStr +
    ")";

  const lunasAll = records.filter((r) => r.status === "Lunas");
  const belumAll = records.filter((r) => r.status !== "Lunas");
  const totalPaidAll = lunasAll.reduce((acc, r) => acc + Number(r.nominal || 50000), 0);
  const totalUnpaidAll = belumAll.reduce((acc, r) => acc + Number(r.nominal || 50000), 0);

  const groupedByMonth: Record<string, { label: string; items: PaymentRecord[] }> = {};
  records.forEach((r) => {
    const key = r.tahun + "-" + String(r.bulan).padStart(2, "0");
    if (!groupedByMonth[key]) {
      groupedByMonth[key] = {
        label: MONTH_NAMES[(r.bulan || 1) - 1] + " " + r.tahun,
        items: [],
      };
    }
    groupedByMonth[key].items.push(r);
  });

  const tfProofs = transfers
    .filter((t) => memId === "ALL" || t.idAnggota === memId)
    .slice()
    .sort((a, b) => {
      const yDiff = Number(a.tahun || 0) - Number(b.tahun || 0);
      if (yDiff !== 0) return yDiff;
      const mDiff = Number(a.bulan || 0) - Number(b.bulan || 0);
      if (mDiff !== 0) return mDiff;
      const dDiff = String(a.tanggalUpload || "").localeCompare(
        String(b.tanggalUpload || "")
      );
      if (dDiff !== 0) return dDiff;
      return String(a.nama || "").localeCompare(String(b.nama || ""), "id");
    });

  const pelatihShort = String(s.cp_pelatih || "Pelatih").split("–")[0].trim();
  const tglCetak = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // MODE ANGGOTA (OPSI A): KARTU IURAN RINGKAS PER BULAN (MATRIKS MINGGU 1-5)
  if (mode === "member") {
    const formatShortDate = (isoStr?: string) => {
      const m = String(isoStr || "").trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
      return m ? m[3] + "/" + m[2] : "";
    };
    const monthKeys = Object.keys(groupedByMonth).sort();
    const matrixRowsHtml = monthKeys
      .map((k) => {
        const grp = groupedByMonth[k];
        const mLunas = grp.items.filter((x) => x.status === "Lunas");
        const mBelum = grp.items.filter((x) => x.status !== "Lunas");
        const mPaidNominal = mLunas.reduce((a, b) => a + Number(b.nominal || 50000), 0);
        const mUnpaidNominal = mBelum.reduce((a, b) => a + Number(b.nominal || 50000), 0);

        let weekCells = "";
        for (let w = 1; w <= 5; w++) {
          const wLabel = "Minggu " + w;
          const wItems = grp.items.filter((x) => getMingguLabel(x) === wLabel);
          if (wItems.length === 0) {
            weekCells += '<td class="tc m-empty">&mdash;</td>';
          } else {
            const wLunasCount = wItems.filter((x) => x.status === "Lunas").length;
            const wBelumCount = wItems.length - wLunasCount;
            const datesTxt = wItems
              .map((x) => formatShortDate(x.tanggalMulai))
              .filter(Boolean)
              .join(", ");
            const dateSub = datesTxt
              ? '<div class="m-date">' + escapeHtml(datesTxt) + "</div>"
              : "";
            if (wBelumCount === 0) {
              const lbl = wItems.length > 1 ? "LUNAS (" + wItems.length + ")" : "LUNAS";
              weekCells += '<td class="tc m-cell-lunas"><div class="m-st">' + lbl + "</div>" + dateSub + "</td>";
            } else if (wLunasCount === 0) {
              const lbl = wItems.length > 1 ? "BELUM (" + wItems.length + ")" : "BELUM";
              weekCells += '<td class="tc m-cell-belum"><div class="m-st">' + lbl + "</div>" + dateSub + "</td>";
            } else {
              weekCells += '<td class="tc m-cell-mix"><div class="m-st">' + wLunasCount + " Lunas / " + wBelumCount + " Belum</div>" + dateSub + "</td>";
            }
          }
        }
        const paidStyle = mPaidNominal > 0 ? "color:#047857;font-weight:800;" : "color:#94a3b8;";
        const unpaidStyle = mUnpaidNominal > 0 ? "color:#be123c;font-weight:800;" : "color:#94a3b8;";
        return (
          '<tr class="data-row">' +
          '<td class="nowrap"><b>' + escapeHtml(grp.label) + "</b></td>" +
          weekCells +
          '<td class="tr nowrap" style="' + paidStyle + '">' + formatRupiah(mPaidNominal) + "</td>" +
          '<td class="tr nowrap" style="' + unpaidStyle + '">' + formatRupiah(mUnpaidNominal) + "</td>" +
          "</tr>"
        );
      })
      .join("");

    const memberPeriodeStr =
      MONTH_NAMES[sMonth - 1] + " " + sYear + " s/d " + MONTH_NAMES[eMonth - 1] + " " + eYear;
    const memTfRows = tfProofs
      .map((t) => {
        const imgTag = t.buktiBase64
          ? '<img src="' + escapeHtml(t.buktiBase64) + '" style="height:46px;border-radius:6px;border:1px solid #cbd5e1;">'
          : "-";
        return (
          '<tr class="data-row">' +
          '<td class="tc nowrap">' + escapeHtml(t.tanggalUpload || "-") + "</td>" +
          '<td class="nowrap"><b>' + escapeHtml(MONTH_NAMES[(t.bulan || 1) - 1] + " " + t.tahun) + "</b></td>" +
          '<td class="tc nowrap">' + escapeHtml(t.metode || "-") + "</td>" +
          '<td class="tr nowrap" style="font-weight:700;">' + formatRupiah(t.nominal) + "</td>" +
          '<td class="tc nowrap">' + escapeHtml(t.statusVerifikasi || "-") + "</td>" +
          '<td class="tc">' + imgTag + "</td>" +
          "</tr>"
        );
      })
      .join("");

    const memTfSectionHtml =
      tfProofs.length > 0
        ? '<h3 class="sec-title">B. Riwayat Bukti Transfer</h3><table><thead><tr>' +
          '<th class="nowrap">Tanggal Upload</th><th class="nowrap">Periode (Bulan &amp; Tahun)</th><th class="nowrap">Metode</th><th class="nowrap">Nominal</th><th class="nowrap">Status Verifikasi</th><th class="nowrap">Bukti TF</th>' +
          "</tr></thead><tbody>" + memTfRows + "</tbody></table>"
        : "";

    const memTotalFooterHtml =
      monthKeys.length > 0
        ? '<tr class="total-row">' +
          '<td colspan="6">TOTAL KESELURUHAN (' + records.length + " Minggu &bull; Lunas: " + lunasAll.length + " Minggu | Belum Lunas: " + belumAll.length + " Minggu)</td>" +
          '<td class="tr nowrap" style="color:#065f46;">' + formatRupiah(totalPaidAll) + "</td>" +
          '<td class="tr nowrap" style="color:#9f1239;">' + formatRupiah(totalUnpaidAll) + "</td>" +
          "</tr>"
        : "";

    const winMem = window.open("", "_blank");
    if (!winMem) return false;

    winMem.document.write(
      '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8">' +
        "<title>Kartu Pembayaran Iuran - " + escapeHtml(selectedMemObj?.nama || "Anggota") + " - " + escapeHtml(s.nama_team) + "</title>" +
        "<style>" +
        "@page { size: A4 portrait; margin: 10mm; }" +
        "* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }" +
        'body { font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; padding: 20px; background: #f1f5f9; }' +
        ".preview-toolbar { max-width: 920px; margin: 0 auto 14px; background: #0a2547; color: #fff; padding: 12px 18px; border-radius: 12px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; box-shadow: 0 6px 20px rgba(0,0,0,0.14); }" +
        ".toolbar-btns { display: flex; gap: 10px; } .btn-act { padding: 9px 16px; border-radius: 8px; border: none; font-weight: 700; cursor: pointer; font-size: 13.5px; }" +
        ".btn-print { background: #10b981; color: #fff; } .btn-back { background: #ffffff; color: #0a2547; }" +
        ".sheet { max-width: 920px; margin: 0 auto; background: #fff; padding: 24px 28px; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.08); }" +
        ".kop { display: flex; align-items: center; gap: 14px; border-bottom: 3px double #0a2547; padding-bottom: 11px; margin-bottom: 14px; }" +
        ".kop img { width: 64px; height: 64px; border-radius: 50%; object-fit: cover; }" +
        ".kop-text h1 { margin: 0; font-size: 19px; color: #0a2547; text-transform: uppercase; letter-spacing: 0.3px; }" +
        ".kop-text p { margin: 3px 0 0; font-size: 11.5px; color: #475569; font-weight: 600; }" +
        ".doc-badge { margin-left: auto; background: #eff6ff; border: 1.5px solid #93c5fd; color: #0f3566; padding: 6px 12px; border-radius: 8px; font-size: 11px; font-weight: 800; text-transform: uppercase; text-align: center; }" +
        ".meta-box { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 14px; margin-bottom: 12px; font-size: 12.2px; line-height: 1.55; }" +
        ".grand-box { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }" +
        ".g-card { padding: 11px 14px; border-radius: 10px; border: 1.5px solid #cbd5e1; }" +
        ".g-card.lunas { background: #ecfdf5; border-color: #86efac; } .g-card.belum { background: #fff1f2; border-color: #fda4af; }" +
        ".g-lbl { font-size: 11px; font-weight: 800; letter-spacing: 0.3px; text-transform: uppercase; } .g-val { font-size: 18px; font-weight: 900; margin: 3px 0 1px; } .g-sub { font-size: 11.8px; font-weight: 700; }" +
        "h3.sec-title { font-size: 13px; margin: 14px 0 8px; color: #0a2547; text-transform: uppercase; letter-spacing: 0.3px; }" +
        "table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 11.5px; } thead { display: table-header-group; } tr { page-break-inside: avoid; break-inside: avoid; }" +
        "th, td { border: 1px solid #cbd5e1; padding: 6px 7px; vertical-align: middle; } th { background: #0f3566; color: #ffffff; text-transform: uppercase; font-size: 10.3px; letter-spacing: 0.25px; text-align: center; }" +
        ".tc { text-align: center; } .tr { text-align: right; } .nowrap { white-space: nowrap; }" +
        "td.m-empty { color: #cbd5e1; font-weight: 700; background: #ffffff; }" +
        "td.m-cell-lunas { background: #dcfce7 !important; color: #14532d !important; } td.m-cell-belum { background: #fee2e2 !important; color: #991b1b !important; } td.m-cell-mix { background: #fef3c7 !important; color: #78350f !important; }" +
        ".m-st { font-weight: 800; font-size: 10.5px; letter-spacing: 0.2px; } .m-date { font-size: 9.6px; font-weight: 600; opacity: 0.85; margin-top: 1px; }" +
        "tr.total-row td { background: #eff6ff !important; color: #0a2547; font-weight: 800; font-size: 11.8px; border-top: 2px solid #60a5fa; padding: 8px 8px; }" +
        ".legend-bar { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; font-size: 11px; color: #475569; margin: 4px 0 14px; }" +
        ".lg-item { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; } .lg-box { display: inline-block; width: 12px; height: 12px; border-radius: 3px; border: 1px solid #cbd5e1; }" +
        ".lg-lunas { background: #dcfce7; border-color: #86efac; } .lg-belum { background: #fee2e2; border-color: #fca5a5; }" +
        ".sign-row { margin-top: 20px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 11.8px; page-break-inside: avoid; }" +
        "@media print { body { background: #fff; padding: 0; } .preview-toolbar { display: none !important; } .sheet { box-shadow: none; padding: 2px; max-width: 100%; border-radius: 0; } }" +
        "</style></head><body>" +
        '<div class="preview-toolbar">' +
          '<div><b>PREVIEW CETAK KARTU PEMBAYARAN IURAN ANGGOTA</b><br><small style="color:#cbd5e1;">Format ringkas 1 baris per bulan (Minggu 1 &ndash; 5) agar mudah dibaca orang tua &amp; murid.</small></div>' +
          '<div class="toolbar-btns">' +
            '<button class="btn-act btn-back" onclick="window.close()">&larr; Kembali ke Web</button>' +
            '<button class="btn-act btn-print" onclick="window.print()">Print / Cetak Sekarang</button>' +
          "</div>" +
        "</div>" +
        '<div class="sheet">' +
          '<div class="kop">' +
            '<img src="' + escapeHtml(logo) + '" alt="Logo Team">' +
            '<div class="kop-text"><h1>' + escapeHtml(s.nama_team) + "</h1><p>" + escapeHtml(s.subjudul) + "</p><p>Rekening Iuran: BCA " + escapeHtml(s.rek_bca) + " | DANA " + escapeHtml(s.no_dana) + "</p></div>" +
            '<div class="doc-badge">Kartu Iuran<br>Latihan</div>' +
          "</div>" +
          '<div class="meta-box">' +
            "<div><div><b>Nama Murid / Anggota:</b> " + escapeHtml(selectedMemObj?.nama || currentUser?.nama || "-") + "</div><div><b>Kelas:</b> " + escapeHtml(selectedMemObj?.kelas || currentUser?.kelas || "-") + "</div></div>" +
            "<div><div><b>Periode Laporan:</b> " + escapeHtml(memberPeriodeStr) + "</div><div><b>Tarif Iuran:</b> Rp 50.000 / Minggu (Datang 1x tetap dihitung penuh)</div></div>" +
          "</div>" +
          '<div class="grand-box">' +
            '<div class="g-card lunas"><div class="g-lbl" style="color:#065f46;">Sudah Dibayar (Lunas)</div><div class="g-val" style="color:#047857;">' + formatRupiah(totalPaidAll) + '</div><div class="g-sub" style="color:#065f46;">' + lunasAll.length + " Minggu Lunas</div></div>" +
            '<div class="g-card belum"><div class="g-lbl" style="color:#9f1239;">Belum Dibayar (Tunggakan)</div><div class="g-val" style="color:#be123c;">' + formatRupiah(totalUnpaidAll) + '</div><div class="g-sub" style="color:#9f1239;">' + belumAll.length + " Minggu Belum Lunas</div></div>" +
          "</div>" +
          '<h3 class="sec-title">A. Status Pembayaran Iuran Per Bulan (Minggu 1 &ndash; Minggu 5)</h3>' +
          '<table><thead><tr><th style="width:128px;">Bulan &amp; Tahun</th><th>Minggu 1</th><th>Minggu 2</th><th>Minggu 3</th><th>Minggu 4</th><th>Minggu 5</th><th class="nowrap" style="width:105px;">Sudah Dibayar</th><th class="nowrap" style="width:105px;">Belum Dibayar</th></tr></thead><tbody>' +
          (matrixRowsHtml || '<tr><td colspan="8" class="tc">Belum ada data pembayaran pada periode ini</td></tr>') +
          memTotalFooterHtml +
          "</tbody></table>" +
          '<div class="legend-bar">' +
            '<span class="lg-item"><span class="lg-box lg-lunas"></span> LUNAS = Sudah dibayar</span>' +
            '<span class="lg-item"><span class="lg-box lg-belum"></span> BELUM = Belum dibayar (Rp 50.000/minggu)</span>' +
            '<span class="lg-item"><b>(&mdash;)</b> = Tidak ada tagihan minggu tersebut</span>' +
            '<span class="lg-item">Angka kecil = Tanggal (Tgl/Bln)</span>' +
          "</div>" +
          memTfSectionHtml +
          '<div class="sign-row">' +
            '<div style="color:#475569;line-height:1.5;"><i>Dicetak melalui Sistem Informasi ' + escapeHtml(s.nama_team) + "</i><br><span>Konfirmasi pembayaran / CP Pelatih: <b>" + escapeHtml(s.cp_pelatih) + "</b></span></div>" +
            '<div style="text-align:center;width:210px;"><p style="margin:0;">Tangerang, ' + escapeHtml(tglCetak) + '</p><p style="margin:4px 0 46px;">Pelatih / Bendahara ' + escapeHtml(s.nama_team) + "</p><b>( " + escapeHtml(pelatihShort) + " )</b></div>" +
          "</div>" +
        "</div></body></html>"
    );
    winMem.document.close();
    return true;
  }

  // MODE PELATIH: RINCIAN PER BULAN & PER MINGGU KE (10 KOLOM + LAMPIRAN BUKTI TF)
  const monthlyBreakdownHtml = Object.keys(groupedByMonth)
    .sort()
    .map((k) => {
      const grp = groupedByMonth[k];
      const mLunas = grp.items.filter((x) => x.status === "Lunas");
      const mBelum = grp.items.filter((x) => x.status !== "Lunas");
      const mPaidNominal = mLunas.reduce((a, b) => a + Number(b.nominal || 50000), 0);
      const mUnpaidNominal = mBelum.reduce((a, b) => a + Number(b.nominal || 50000), 0);
      return (
        '<div style="border:1px solid #cbd5e1;border-radius:10px;padding:12px 16px;margin-bottom:12px;background:#f8fafc;">' +
        '<div style="font-weight:800;font-size:13.5px;color:#0a2547;margin-bottom:6px;">Bulan: ' + escapeHtml(grp.label) + "</div>" +
        '<div style="display:flex;flex-wrap:wrap;gap:16px;font-size:12.5px;">' +
        '<div>&bull; <b>Keterangan Lunas:</b> <span style="color:#047857;font-weight:bold;">' + mLunas.length + " Pertemuan</span></div>" +
        '<div>&bull; <b>Keterangan Belum Lunas:</b> <span style="color:#be123c;font-weight:bold;">' + mBelum.length + " Pertemuan</span></div>" +
        '<div>&bull; <b>Total Yang Sudah Dibayar:</b> <span style="color:#047857;font-weight:bold;">' + formatRupiah(mPaidNominal) + "</span></div>" +
        '<div>&bull; <b>Total Yang Belum Dibayar:</b> <span style="color:#be123c;font-weight:bold;">' + formatRupiah(mUnpaidNominal) + "</span></div>" +
        "</div></div>"
      );
    })
    .join("");

  const weekGroupStats: Record<string, { total: number; lunas: number; belum: number }> = {};
  records.forEach((r) => {
    const mLbl = getMingguLabel(r);
    const gk = r.tahun + "-" + String(r.bulan).padStart(2, "0") + "-" + mLbl;
    if (!weekGroupStats[gk]) weekGroupStats[gk] = { total: 0, lunas: 0, belum: 0 };
    weekGroupStats[gk].total++;
    if (r.status === "Lunas") weekGroupStats[gk].lunas++;
    else weekGroupStats[gk].belum++;
  });

  const rowParts: string[] = [];
  let lastWeekKey = "";
  records.forEach((r, i) => {
    const mLbl = getMingguLabel(r);
    const pLbl = getPertemuanLabel(r);
    const blnThn = MONTH_NAMES[(r.bulan || 1) - 1] + " " + r.tahun;
    const gk = r.tahun + "-" + String(r.bulan).padStart(2, "0") + "-" + mLbl;
    if (gk !== lastWeekKey) {
      lastWeekKey = gk;
      const st = weekGroupStats[gk];
      rowParts.push(
        '<tr class="week-group-row"><td colspan="10">' +
          escapeHtml(blnThn) +
          " &mdash; " +
          escapeHtml(mLbl) +
          ' <span class="wg-meta">(' +
          st.total +
          " Data &bull; Lunas: " +
          st.lunas +
          " | Belum Lunas: " +
          st.belum +
          ")</span></td></tr>"
      );
    }
    const stCls = r.status === "Lunas" ? "st-pill st-lunas" : "st-pill st-belum";
    rowParts.push(
      '<tr class="data-row">' +
        '<td class="tc nowrap">' + (i + 1) + "</td>" +
        '<td class="tc nowrap">' + escapeHtml(r.tanggalMulai || "-") + "</td>" +
        '<td class="nowrap">' + escapeHtml(blnThn) + "</td>" +
        '<td class="tc nowrap"><b>' + escapeHtml(mLbl) + "</b></td>" +
        '<td class="tc nowrap"><b>' + escapeHtml(pLbl) + "</b></td>" +
        "<td><b>" + escapeHtml(r.nama || "-") + "</b></td>" +
        '<td class="tc nowrap">' + escapeHtml(r.kelas || "-") + "</td>" +
        '<td class="tr nowrap" style="font-weight:700;">' + formatRupiah(r.nominal) + "</td>" +
        '<td class="tc nowrap"><span class="' + stCls + '">' + escapeHtml(String(r.status || "Belum Lunas").toUpperCase()) + "</span></td>" +
        "<td>" + escapeHtml(r.keterangan || "-") + "</td>" +
        "</tr>"
    );
  });

  const tfHtml =
    tfProofs.length > 0
      ? '<h3 class="sec-title">C. Lampiran Bukti Pembayaran / Transfer Anggota</h3><table><thead><tr>' +
        '<th class="nowrap">Tanggal Upload</th><th>Nama Anggota</th><th class="nowrap">Periode (Bulan &amp; Tahun)</th><th class="nowrap">Metode</th><th class="nowrap">Nominal</th><th class="nowrap">Status</th><th class="nowrap">Bukti TF</th>' +
        "</tr></thead><tbody>" +
        tfProofs
          .map((t) => {
            const imgTag = t.buktiBase64
              ? '<img src="' + escapeHtml(t.buktiBase64) + '" style="height:52px;border-radius:6px;border:1px solid #cbd5e1;">'
              : "-";
            return (
              '<tr class="data-row">' +
              '<td class="tc nowrap">' + escapeHtml(t.tanggalUpload || "-") + "</td>" +
              "<td><b>" + escapeHtml(t.nama || "-") + '</b> <span style="color:#475569;">(' + escapeHtml(t.kelas || "-") + ")</span></td>" +
              '<td class="nowrap"><b>' + escapeHtml(MONTH_NAMES[(t.bulan || 1) - 1] + " " + t.tahun) + "</b></td>" +
              '<td class="tc nowrap">' + escapeHtml(t.metode || "-") + "</td>" +
              '<td class="tr nowrap" style="font-weight:700;">' + formatRupiah(t.nominal) + "</td>" +
              '<td class="tc nowrap">' + escapeHtml(t.statusVerifikasi || "-") + "</td>" +
              '<td class="tc">' + imgTag + "</td>" +
              "</tr>"
            );
          })
          .join("") +
        "</tbody></table>"
      : "";

  const win = window.open("", "_blank");
  if (!win) return false;

  win.document.write(
    '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8">' +
      "<title>Cetak Rincian &amp; Bukti Pembayaran - " + escapeHtml(s.nama_team) + "</title>" +
      "<style>" +
      "@page { size: auto; margin: 10mm; }" +
      "* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }" +
      "body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #f1f5f9; }" +
      ".preview-toolbar { max-width: 1060px; margin: 0 auto 18px; background: #0a2547; color: #fff; padding: 14px 20px; border-radius: 12px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; box-shadow: 0 6px 20px rgba(0,0,0,0.15); }" +
      ".toolbar-btns { display: flex; gap: 10px; } .btn-act { padding: 10px 18px; border-radius: 8px; border: none; font-weight: 700; cursor: pointer; font-size: 14px; }" +
      ".btn-print { background: #10b981; color: #fff; } .btn-back { background: #ffffff; color: #0a2547; }" +
      ".sheet { max-width: 1060px; margin: 0 auto; background: #fff; padding: 30px 34px; border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.08); }" +
      ".kop { display: flex; align-items: center; gap: 18px; border-bottom: 3px double #0a2547; padding-bottom: 14px; margin-bottom: 18px; }" +
      ".kop img { width: 78px; height: 78px; border-radius: 50%; object-fit: cover; }" +
      ".kop-text h1 { margin: 0; font-size: 21px; color: #0a2547; text-transform: uppercase; }" +
      ".kop-text p { margin: 4px 0 0; font-size: 12.5px; color: #475569; font-weight: 600; }" +
      ".meta-box { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px 16px; margin-bottom: 16px; font-size: 13px; }" +
      ".grand-box { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 18px; }" +
      ".g-card { padding: 13px 16px; border-radius: 10px; border: 1.5px solid #cbd5e1; }" +
      ".g-card.lunas { background: #ecfdf5; border-color: #a7f3d0; } .g-card.belum { background: #fff1f2; border-color: #fecdd3; }" +
      "h3.sec-title { font-size: 14px; margin: 20px 0 10px; color: #0a2547; text-transform: uppercase; letter-spacing: 0.3px; }" +
      "table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12px; } thead { display: table-header-group; } tr { page-break-inside: avoid; break-inside: avoid; }" +
      "th, td { border: 1px solid #cbd5e1; padding: 7px 8px; vertical-align: middle; } th { background: #0f3566; color: #ffffff; text-transform: uppercase; font-size: 10.8px; letter-spacing: 0.3px; text-align: center; }" +
      ".tc { text-align: center; } .tr { text-align: right; } .nowrap { white-space: nowrap; }" +
      "tr.data-row:nth-child(even) td { background: #f8fafc; }" +
      "tr.week-group-row td { background: #e6f0fd !important; color: #0a2547; font-weight: 800; font-size: 12px; padding: 8px 10px; border-top: 2px solid #93c5fd; border-bottom: 1.5px solid #93c5fd; }" +
      ".wg-meta { font-weight: 600; color: #334155; font-size: 11.5px; margin-left: 6px; }" +
      ".st-pill { display: inline-block; padding: 2px 8px; border-radius: 99px; font-size: 10.5px; font-weight: 800; letter-spacing: 0.2px; }" +
      ".st-lunas { background: #d1fae5; color: #065f46; } .st-belum { background: #ffe4e6; color: #be123c; }" +
      "@media print { body { background: #fff; padding: 0; } .preview-toolbar { display: none !important; } .sheet { box-shadow: none; padding: 4px; max-width: 100%; border-radius: 0; } }" +
      "</style></head><body>" +
      '<div class="preview-toolbar">' +
        '<div><b>PREVIEW CETAK PEMBAYARAN &amp; BUKTI PEMBAYARAN</b><br><small style="color:#cbd5e1;">Data sudah diurutkan rapi per Bulan &amp; Minggu Ke (Minggu 1 &rarr; 5). Klik <b>Print</b> untuk mencetak atau <b>Kembali ke Web</b>.</small></div>' +
        '<div class="toolbar-btns">' +
          '<button class="btn-act btn-back" onclick="window.close()">&larr; Kembali ke Web</button>' +
          '<button class="btn-act btn-print" onclick="window.print()">Print / Cetak Sekarang</button>' +
        "</div>" +
      "</div>" +
      '<div class="sheet">' +
        '<div class="kop"><img src="' + escapeHtml(logo) + '" alt="Logo Team"><div class="kop-text"><h1>' + escapeHtml(s.nama_team) + "</h1><p>" + escapeHtml(s.subjudul) + "</p><p>Iuran Latihan: Rp 50.000 / Minggu | BCA: " + escapeHtml(s.rek_bca) + " | DANA: " + escapeHtml(s.no_dana) + "</p></div></div>" +
        '<div class="meta-box">' +
          "<div><div><b>Nama Anggota:</b> " + escapeHtml(selectedMemObj ? selectedMemObj.nama : "Semua Anggota") + '</div><div style="margin-top:4px;"><b>Kelas:</b> ' + escapeHtml(selectedMemObj ? selectedMemObj.kelas : "Semua Kelas") + "</div></div>" +
          "<div><div><b>Periode Bulan &amp; Tahun:</b> " + escapeHtml(periodeStr) + statusMetaStr + '</div><div style="margin-top:4px;"><b>Ketentuan:</b> Rp 50.000 / Minggu (Datang 1x tetap dihitung penuh)</div></div>' +
        "</div>" +
        '<div class="grand-box">' +
          '<div class="g-card lunas"><div style="font-size:12px;font-weight:bold;color:#065f46;">REKAP KETERANGAN LUNAS</div><div style="font-size:18px;font-weight:800;color:#047857;margin:4px 0;">Lunas: ' + lunasAll.length + ' Pertemuan</div><div style="font-size:13.5px;font-weight:bold;color:#065f46;">Total Yang Sudah Dibayar: ' + formatRupiah(totalPaidAll) + "</div></div>" +
          '<div class="g-card belum"><div style="font-size:12px;font-weight:bold;color:#9f1239;">REKAP KETERANGAN BELUM LUNAS</div><div style="font-size:18px;font-weight:800;color:#be123c;margin:4px 0;">Belum Lunas: ' + belumAll.length + ' Pertemuan</div><div style="font-size:13.5px;font-weight:bold;color:#9f1239;">Total Yang Belum Dibayar: ' + formatRupiah(totalUnpaidAll) + "</div></div>" +
        "</div>" +
        '<h3 class="sec-title">A. Ringkasan Pembayaran Per Bulan</h3>' +
        (monthlyBreakdownHtml || '<p style="font-size:13px;color:#64748b;">Tidak ada data per bulan pada periode ini.</p>') +
        '<h3 class="sec-title">B. Tabel Rincian Pembayaran Latihan (Terurut Per Minggu Ke)</h3>' +
        '<table><thead><tr><th style="width:34px;">No</th><th class="nowrap">Tanggal Mulai</th><th class="nowrap">Bulan &amp; Tahun</th><th class="nowrap">Minggu Ke</th><th class="nowrap">Pertemuan</th><th>Nama Anggota</th><th class="nowrap">Kelas</th><th class="nowrap">Nominal</th><th class="nowrap">Status</th><th>Rincian / Keterangan</th></tr></thead><tbody>' +
        (rowParts.join("") || '<tr><td colspan="10" class="tc">Tidak ada data rincian pembayaran</td></tr>') +
        "</tbody></table>" +
        tfHtml +
        '<div style="margin-top:30px;display:flex;justify-content:space-between;align-items:flex-end;font-size:12.5px;">' +
          '<div style="color:#475569;"><i>Dicetak otomatis melalui Sistem Informasi ' + escapeHtml(s.nama_team) + "</i></div>" +
          '<div style="text-align:center;width:230px;"><p>Tangerang, ' + escapeHtml(tglCetak) + '</p><p style="margin-bottom:54px;">Pelatih / Bendahara ' + escapeHtml(s.nama_team) + "</p><b>( " + escapeHtml(pelatihShort) + " )</b></div>" +
        "</div>" +
      "</div></body></html>"
  );
  win.document.close();
  return true;
}
