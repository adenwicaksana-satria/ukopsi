"use client";

import React, { useEffect, useMemo, useState } from "react";
import PaginationBar, { paginateList } from "@/components/PaginationBar";
import {
  MONTH_NAMES,
  escapeHtml,
  formatJakartaDate,
  formatRupiah,
  getMingguLabel,
  getPertemuanLabel,
  isTransferVerifiedStatus,
  matchMemberRecord,
  sortSlotRecordsChrono,
} from "@/lib/date";
import {
  buildPaymentKey,
  findPaymentsByKey,
  getMingguNumber,
  pickPreferredPayment,
} from "@/lib/paymentSync";
import { openPrintPaymentReportTab } from "@/lib/printReports";
import type {
  AppSettings,
  MemberRecord,
  PaymentRecord,
  TransferRecord,
} from "@/lib/types";

export interface CoachPaymentPrefill {
  tab?: "input" | "history" | "check" | "tf";
  tanggalMulai?: string;
  memberId?: string;
  bulan?: number;
  tahun?: number;
  minggu?: string;
  status?: string;
  keterangan?: string;
  ts: number;
}

interface CoachPaymentsViewProps {
  activeTab: "input" | "history" | "check" | "tf";
  settings: AppSettings;
  members: MemberRecord[];
  payments: PaymentRecord[];
  transfers: TransferRecord[];
  prefill?: CoachPaymentPrefill | null;
  isSaving?: boolean;
  onSwitchTab: (tab: "input" | "history" | "check" | "tf") => void;
  onSyncNow: () => Promise<void>;
  onPreviewSavePayment: (
    rec: PaymentRecord,
    existingMatch: PaymentRecord | null,
    onSuccess?: () => void
  ) => void;
  onOpenEditPayModal: (rec: PaymentRecord) => void;
  onPreviewDeletePayment: (payId: string) => void;
  onVerifyTransfer: (tf: TransferRecord, statusText: string) => void;
  onDeleteTransfer: (tf: TransferRecord) => void;
  onLoadTransferImage: (tfId: string) => Promise<string | null>;
  onToast: (msg: string) => void;
}

const TAB_META = {
  input: {
    icon: "ri-edit-box-fill",
    step: "Pembayaran • Input",
    title: "Input Pembayaran",
  },
  history: {
    icon: "ri-history-fill",
    step: "Pembayaran • Riwayat",
    title: "Riwayat & Edit",
  },
  check: {
    icon: "ri-search-eye-fill",
    step: "Pembayaran • Cek Status",
    title: "Cek Status & Cetak",
  },
  tf: {
    icon: "ri-image-2-fill",
    step: "Pembayaran • Verifikasi",
    title: "Verifikasi Bukti Transfer",
  },
} as const;

export default function CoachPaymentsView({
  activeTab,
  settings,
  members,
  payments,
  transfers,
  prefill,
  isSaving = false,
  onSwitchTab,
  onSyncNow,
  onPreviewSavePayment,
  onOpenEditPayModal,
  onPreviewDeletePayment,
  onVerifyTransfer,
  onDeleteTransfer,
  onLoadTransferImage,
  onToast,
}: CoachPaymentsViewProps) {
  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = curYear - 2; y <= curYear + 2; y++) arr.push(y);
    return arr;
  }, [curYear]);

  // Panel 1: Input state
  const [inDate, setInDate] = useState(() => formatJakartaDate());
  const [inMonth, setInMonth] = useState(curMonth);
  const [inYear, setInYear] = useState(curYear);
  const [inMemberId, setInMemberId] = useState(() => members[0]?.id || "");
  const [inMinggu, setInMinggu] = useState("Minggu 1");
  const [inStatus, setInStatus] = useState("Lunas");
  const [inNote, setInNote] = useState("");

  useEffect(() => {
    if (!inMemberId && members.length > 0) {
      setInMemberId(members[0].id);
    }
  }, [inMemberId, members]);

  // Panel 2: Riwayat / Edit state
  const [histMember, setHistMember] = useState("ALL");
  const [histMinggu, setHistMinggu] = useState("ALL");
  const [histStatus, setHistStatus] = useState("ALL");
  const [histMonth, setHistMonth] = useState("ALL");
  const [histYear, setHistYear] = useState("ALL");
  const [histPage, setHistPage] = useState(1);
  const [histPageSize, setHistPageSize] = useState(5);

  // Panel 3: Cek Status state
  const [chkMember, setChkMember] = useState("ALL");
  const [chkMinggu, setChkMinggu] = useState("ALL");
  const [chkStatus, setChkStatus] = useState("ALL");
  const [chkStartMonth, setChkStartMonth] = useState(1);
  const [chkStartYear, setChkStartYear] = useState(curYear);
  const [chkEndMonth, setChkEndMonth] = useState(12);
  const [chkEndYear, setChkEndYear] = useState(curYear);
  const [chkPage, setChkPage] = useState(1);
  const [chkPageSize, setChkPageSize] = useState(5);

  // Panel 4: Verifikasi Bukti TF state
  const [tfMember, setTfMember] = useState("ALL");
  const [tfPage, setTfPage] = useState(1);
  const [tfPageSize, setTfPageSize] = useState(5);
  const [syncing, setSyncing] = useState(false);

  // Apply external prefill (from report or "Input Bayar" button)
  useEffect(() => {
    if (!prefill) return;
    if (prefill.tanggalMulai && /^\d{4}-\d{2}-\d{2}$/.test(prefill.tanggalMulai)) {
      setInDate(prefill.tanggalMulai);
    }
    if (prefill.bulan) setInMonth(prefill.bulan);
    if (prefill.tahun) setInYear(prefill.tahun);
    if (prefill.memberId) {
      setInMemberId(prefill.memberId);
      setChkMember(prefill.memberId);
    }
    if (prefill.minggu && prefill.minggu !== "Semua Minggu") {
      setInMinggu(prefill.minggu);
    }
    if (prefill.status) setInStatus(prefill.status);
    if (prefill.keterangan !== undefined) setInNote(prefill.keterangan);
  }, [prefill]);

  const pendingTfCount = transfers.filter(
    (t) => t.statusVerifikasi === "Menunggu Konfirmasi"
  ).length;

  // Cek apakah kunci unik 4 komponen (ID_Anggota_Tahun_Bulan_Minggu, TANPA Pertemuan) sudah ada
  const existingForSelectedWeek = useMemo(() => {
    if (!inMemberId) return null;
    const key = buildPaymentKey(inMemberId, inYear, inMonth, inMinggu);
    const matches = findPaymentsByKey(payments, key);
    return pickPreferredPayment(matches);
  }, [payments, inMemberId, inYear, inMonth, inMinggu]);

  const handleSubmitInput = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;
    const m = members.find((x) => x.id === inMemberId);
    if (!m) {
      onToast("Pilih anggota terlebih dahulu!");
      return;
    }
    const mingguNum = getMingguNumber(inMinggu);
    const key = buildPaymentKey(m.id, inYear, inMonth, mingguNum);
    const existing = existingForSelectedWeek;
    const pertemuan = existing
      ? getPertemuanLabel(existing)
      : "Pertemuan " + mingguNum;
    const rec: PaymentRecord = {
      id:
        existing?.id ||
        "PAY-" + Math.floor(100000 + Math.random() * 900000),
      tanggalMulai: inDate,
      bulan: inMonth,
      tahun: inYear,
      minggu: `Minggu ${mingguNum}`,
      pertemuan,
      _hasExplicitMinggu: true,
      idAnggota: m.id,
      nama: m.nama,
      kelas: m.kelas,
      nominal: 50000,
      status: inStatus,
      keterangan:
        inNote.trim() ||
        (inStatus === "Lunas"
          ? "Iuran Latihan Mingguan"
          : "Tagihan Latihan Mingguan"),
      kunciPembayaran: key,
      sumber: "manual",
      updatedAt: new Date().toISOString(),
    };

    onPreviewSavePayment(rec, existing, () => {
      // Ensure Check filter covers saved month/year & kosongkan catatan hanya jika simpan berhasil
      if (chkStartYear > inYear) setChkStartYear(inYear);
      if (chkEndYear < inYear) setChkEndYear(inYear);
      if (chkStartMonth > inMonth) setChkStartMonth(inMonth);
      if (chkEndMonth < inMonth) setChkEndMonth(inMonth);
      setInNote("");
    });
  };

  // Panel 2: Riwayat / Edit list
  const histFiltered = useMemo(() => {
    return [...payments].reverse().filter((p) => {
      const matchMem =
        histMember === "ALL" || matchMemberRecord(p, histMember, members);
      const matchMinggu =
        histMinggu === "ALL" || getMingguLabel(p) === histMinggu;
      const matchStatus =
        histStatus === "ALL" ||
        (histStatus === "Lunas" ? p.status === "Lunas" : p.status !== "Lunas");
      const matchMonth =
        histMonth === "ALL" || Number(p.bulan) === Number(histMonth);
      const matchYear =
        histYear === "ALL" || Number(p.tahun) === Number(histYear);
      return matchMem && matchMinggu && matchStatus && matchMonth && matchYear;
    });
  }, [
    payments,
    histMember,
    histMinggu,
    histStatus,
    histMonth,
    histYear,
    members,
  ]);
  const histPg = paginateList(histFiltered, histPage, histPageSize);

  // Panel 3: Cek Status list (cards computed from baseList BEFORE status filter)
  const { chkBaseList, chkLunasList, chkBelumList, chkFilteredList } =
    useMemo(() => {
      const startVal = chkStartYear * 12 + chkStartMonth;
      const endVal = chkEndYear * 12 + chkEndMonth;
      const minVal = Math.min(startVal, endVal);
      const maxVal = Math.max(startVal, endVal);

      const base = sortSlotRecordsChrono(
        payments.filter((p) => {
          const matchMem =
            chkMember === "ALL" || matchMemberRecord(p, chkMember, members);
          const matchMinggu =
            chkMinggu === "ALL" || getMingguLabel(p) === chkMinggu;
          const pVal = Number(p.tahun) * 12 + Number(p.bulan);
          return matchMem && matchMinggu && pVal >= minVal && pVal <= maxVal;
        }),
        "tanggalMulai"
      );

      const lunas = base.filter((p) => p.status === "Lunas");
      const belum = base.filter((p) => p.status !== "Lunas");
      const filtered =
        chkStatus === "Lunas"
          ? lunas
          : chkStatus === "Belum Lunas"
          ? belum
          : base;

      return {
        chkBaseList: base,
        chkLunasList: lunas,
        chkBelumList: belum,
        chkFilteredList: filtered,
      };
    }, [
      payments,
      chkMember,
      chkMinggu,
      chkStatus,
      chkStartMonth,
      chkStartYear,
      chkEndMonth,
      chkEndYear,
      members,
    ]);

  const chkTotalPaid = chkLunasList.reduce(
    (s, p) => s + Number(p.nominal || 50000),
    0
  );
  const chkTotalUnpaid = chkBelumList.reduce(
    (s, p) => s + Number(p.nominal || 50000),
    0
  );
  const chkPg = paginateList(chkFilteredList, chkPage, chkPageSize);

  // Panel 4: Transfers list
  const tfFiltered = useMemo(() => {
    return transfers.filter(
      (t) => tfMember === "ALL" || matchMemberRecord(t, tfMember, members)
    );
  }, [transfers, tfMember, members]);
  const tfPg = paginateList(tfFiltered, tfPage, tfPageSize);

  const openTransferImagePreview = async (t: TransferRecord) => {
    let src = t.buktiBase64 || "";
    if (!src && t.hasBukti) {
      onToast("Mengambil foto bukti transfer dari server...");
      src = (await onLoadTransferImage(t.id)) || "";
    }
    if (!src) {
      onToast("Foto bukti transfer tidak ditemukan.");
      return;
    }
    const w = window.open("", "_blank");
    if (!w) {
      onToast("Pop-up tab baru diblokir browser.");
      return;
    }
    w.document.write(
      `<html><head><title>Bukti Transfer - ${escapeHtml(t.nama)}</title></head>
      <body style="margin:0;background:#0f172a;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;color:#fff;font-family:sans-serif;padding:16px;">
        <div style="margin-bottom:14px;text-align:center;">
          <h3>Bukti Transfer: ${escapeHtml(t.nama)} (${escapeHtml(MONTH_NAMES[(t.bulan || 1) - 1])} ${t.tahun})</h3>
          <button onclick="window.close()" style="padding:8px 16px;border-radius:8px;border:none;background:#ef4444;color:#fff;font-weight:bold;cursor:pointer;">Tutup Tab</button>
        </div>
        <img src="${escapeHtml(src)}" style="max-width:92%;max-height:82vh;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,0.5);">
      </body></html>`
    );
    w.document.close();
  };

  const handleInputBayarFromTransfer = (t: TransferRecord) => {
    const matchedMem = members.find((m) => matchMemberRecord(t, m));
    const targetId = matchedMem ? matchedMem.id : t.idAnggota;
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(t.tanggalUpload || ""))) {
      setInDate(t.tanggalUpload);
    }
    if (t.bulan) setInMonth(Number(t.bulan));
    if (t.tahun) setInYear(Number(t.tahun));
    if (targetId && members.some((m) => m.id === targetId)) {
      setInMemberId(targetId);
    }
    setInStatus("Lunas");
    const baseNote = "Transfer " + (t.metode || "BCA");
    setInNote(t.catatan ? `${baseNote} - ${t.catatan}` : baseNote);
    onSwitchTab("input");
    window.scrollTo({ top: 0, behavior: "smooth" });
    onToast(
      `Form Input Pembayaran diisi untuk ${t.nama} — cek data & pilih Minggu Ke lalu simpan.`
    );
  };

  const handlePrintPayments = () => {
    const ok = openPrintPaymentReportTab({
      mode: "coach",
      settings,
      members,
      payments,
      transfers,
      memId: chkMember,
      mingguFilter: chkMinggu,
      statusFilter: chkStatus,
      sMonth: chkStartMonth,
      sYear: chkStartYear,
      eMonth: chkEndMonth,
      eYear: chkEndYear,
    });
    if (!ok) {
      onToast(
        "Pop-up tab baru diblokir browser. Mohon izinkan pop-up untuk mencetak laporan."
      );
    }
  };

  const meta = TAB_META[activeTab];
  void chkBaseList;

  return (
    <section id="view-coach-payments" className="app-view">
      {/* Info Aturan Pembayaran 50.000/minggu */}
      <div className="pay-rule-banner">
        <span className="pay-rule-ico">
          <i className="ri-information-fill" />
        </span>
        <div
          style={{
            fontSize: "0.84rem",
            color: "#78350f",
            fontWeight: 700,
            lineHeight: 1.5,
          }}
        >
          Aturan Pembayaran UKOPSI PANONGAN:{" "}
          <b>Rp 50.000 / Minggu (Bukan Per Pertemuan)</b>. Walaupun anak datang
          latihan hanya 1x dalam 1 minggu, tetap dihitung pembayaran latihan
          penuh Rp 50.000.
        </div>
      </div>

      {/* Header Biru Aktif Tunggal */}
      <div className="pay-active-header" id="pay-active-header">
        <span className="subtab-ico">
          <i className={meta.icon} />
        </span>
        <span className="subtab-text">
          <span className="subtab-step">{meta.step}</span>
          <span className="subtab-title">{meta.title}</span>
        </span>
        {activeTab === "tf" && pendingTfCount > 0 && (
          <span className="badge badge-danger" id="subtab-tf-badge">
            {pendingTfCount}
          </span>
        )}
      </div>

      {/* SUB-PANEL 1: INPUT PEMBAYARAN */}
      {activeTab === "input" && (
        <div id="pay-panel-input" className="card pay-panel-anim">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-money-dollar-box-fill" /> Input Pembayaran
              Latihan Mingguan (Rp 50.000 / Minggu)
            </div>
          </div>

          <form onSubmit={handleSubmitInput}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Tanggal Mulai Latihan *</label>
                <input
                  type="date"
                  className="form-control"
                  value={inDate}
                  onChange={(e) => {
                    const v = e.target.value;
                    setInDate(v);
                    const parts = v.split("-");
                    if (parts.length === 3) {
                      setInYear(Number(parts[0]));
                      setInMonth(Number(parts[1]));
                    }
                  }}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Bulan *</label>
                <select
                  className="form-control"
                  value={inMonth}
                  onChange={(e) => setInMonth(Number(e.target.value))}
                >
                  {MONTH_NAMES.map((mn, i) => (
                    <option key={mn} value={i + 1}>
                      {mn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Tahun *</label>
                <select
                  className="form-control"
                  value={inYear}
                  onChange={(e) => setInYear(Number(e.target.value))}
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Pilih Nama Anggota *</label>
                <select
                  className="form-control"
                  value={inMemberId}
                  onChange={(e) => setInMemberId(e.target.value)}
                  required
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama} ({m.kelas})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group" style={{ marginTop: "8px" }}>
              <label className="form-label">
                Pilih Minggu Ke Berapa (1 - 5) *
              </label>
              <div className="choice-group">
                {[
                  "Minggu 1",
                  "Minggu 2",
                  "Minggu 3",
                  "Minggu 4",
                  "Minggu 5",
                ].map((w, idx) => (
                  <button
                    key={w}
                    type="button"
                    className={`choice-btn ${inMinggu === w ? "active" : ""}`}
                    onClick={() => setInMinggu(w)}
                  >
                    <i className="ri-checkbox-circle-fill check-ind" /> Minggu
                    Ke {idx + 1} (Rp 50.000)
                  </button>
                ))}
              </div>
            </div>

            {/* Indikator info bila minggu terpilih sudah memiliki tagihan/pembayaran */}
            {existingForSelectedWeek && (
              <div
                style={{
                  marginTop: "10px",
                  padding: "10px 14px",
                  borderRadius: "10px",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  lineHeight: 1.5,
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "8px",
                  ...(existingForSelectedWeek.status === "Lunas"
                    ? {
                        background: "var(--emerald-50)",
                        border: "1.5px solid #a7f3d0",
                        color: "#065f46",
                      }
                    : {
                        background: "var(--amber-50)",
                        border: "1.5px solid #fcd34d",
                        color: "#78350f",
                      }),
                }}
              >
                <i
                  className={
                    existingForSelectedWeek.status === "Lunas"
                      ? "ri-checkbox-circle-fill"
                      : "ri-information-fill"
                  }
                  style={{ fontSize: "1rem", marginTop: "2px", flexShrink: 0 }}
                />
                <span>
                  {existingForSelectedWeek.status === "Lunas"
                    ? `Pembayaran minggu ini sudah tercatat: LUNAS — ${
                        existingForSelectedWeek.keterangan ||
                        "Iuran Latihan Mingguan"
                      }. Mengirim form ini akan memperbarui data yang sudah ada.`
                    : `Tagihan minggu ini sudah ada: BELUM LUNAS (${
                        existingForSelectedWeek.sumber === "absensi"
                          ? "Otomatis dari Absensi"
                          : existingForSelectedWeek.keterangan ||
                            "Input Sebelumnya"
                      }). Mengirim form ini akan memperbarui data tersebut, bukan menambah data baru.`}
                </span>
              </div>
            )}

            <div className="grid-equal" style={{ marginTop: "12px" }}>
              <div className="form-group">
                <label className="form-label">
                  Status Pembayaran (Klik Tombol) *
                </label>
                <div className="choice-group">
                  <button
                    type="button"
                    className={`choice-btn choice-success ${inStatus === "Lunas" ? "active" : ""}`}
                    onClick={() => setInStatus("Lunas")}
                  >
                    <i className="ri-checkbox-circle-fill check-ind" /> LUNAS
                    (Rp 50.000)
                  </button>
                  <button
                    type="button"
                    className={`choice-btn choice-danger ${inStatus === "Belum Lunas" ? "active" : ""}`}
                    onClick={() => setInStatus("Belum Lunas")}
                  >
                    <i className="ri-close-circle-fill check-ind" /> BELUM LUNAS
                    (Rp 50.000)
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Keterangan / Metode Bayar
                </label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Contoh: Tunai / BCA / DANA"
                  value={inNote}
                  onChange={(e) => setInNote(e.target.value)}
                />
              </div>
            </div>

            <div style={{ marginTop: "14px" }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSaving}
              >
                <i className="ri-send-plane-fill" />{" "}
                {isSaving ? "Menyimpan..." : "Kirim Data Pembayaran"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUB-PANEL 2: RIWAYAT & EDIT PEMBAYARAN */}
      {activeTab === "history" && (
        <div id="pay-panel-history" className="card pay-panel-anim">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-history-line" /> Riwayat &amp; Edit Pembayaran
            </div>
          </div>

          <div
            className="form-grid"
            style={{
              gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))",
              gap: "12px",
              marginBottom: "16px",
            }}
          >
            <div className="form-group">
              <label className="form-label">Filter Nama Anggota</label>
              <select
                className="form-control"
                value={histMember}
                onChange={(e) => {
                  setHistMember(e.target.value);
                  setHistPage(1);
                }}
              >
                <option value="ALL">Semua Anggota</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama} ({m.kelas})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Filter Minggu Ke</label>
              <select
                className="form-control"
                value={histMinggu}
                onChange={(e) => {
                  setHistMinggu(e.target.value);
                  setHistPage(1);
                }}
              >
                <option value="ALL">Semua Minggu</option>
                {[
                  "Minggu 1",
                  "Minggu 2",
                  "Minggu 3",
                  "Minggu 4",
                  "Minggu 5",
                ].map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Filter Status</label>
              <select
                className="form-control"
                value={histStatus}
                onChange={(e) => {
                  setHistStatus(e.target.value);
                  setHistPage(1);
                }}
              >
                <option value="ALL">Semua Status</option>
                <option value="Lunas">Lunas</option>
                <option value="Belum Lunas">Belum Lunas</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Filter Bulan</label>
              <select
                className="form-control"
                value={histMonth}
                onChange={(e) => {
                  setHistMonth(e.target.value);
                  setHistPage(1);
                }}
              >
                <option value="ALL">Semua Bulan</option>
                {MONTH_NAMES.map((mn, i) => (
                  <option key={mn} value={String(i + 1)}>
                    {mn}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Filter Tahun</label>
              <select
                className="form-control"
                value={histYear}
                onChange={(e) => {
                  setHistYear(e.target.value);
                  setHistPage(1);
                }}
              >
                <option value="ALL">Semua Tahun</option>
                {years.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div
              className="form-group"
              style={{ display: "flex", alignItems: "flex-end" }}
            >
              <button
                type="button"
                className="btn btn-primary"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  height: "42px",
                  fontWeight: 800,
                }}
                disabled={syncing}
                onClick={async () => {
                  setSyncing(true);
                  try {
                    await onSyncNow();
                  } finally {
                    setSyncing(false);
                  }
                }}
              >
                <i className="ri-eye-fill" />{" "}
                {syncing ? "Memuat..." : "Tampilkan"}
              </button>
            </div>
          </div>

          <div className="table-responsive long-list-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal Mulai</th>
                  <th>Bulan / Tahun</th>
                  <th>Minggu Ke</th>
                  <th>Pertemuan</th>
                  <th>Nama Anggota</th>
                  <th>Kelas</th>
                  <th>Nominal</th>
                  <th>Status</th>
                  <th>Aksi (Edit / Hapus)</th>
                </tr>
              </thead>
              <tbody>
                {histPg.slice.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      style={{ textAlign: "center", color: "var(--slate-400)" }}
                    >
                      {histStatus === "ALL"
                        ? "Tidak ada riwayat pembayaran yang sesuai filter"
                        : `Tidak ada riwayat pembayaran dengan status ${histStatus} yang sesuai filter`}
                    </td>
                  </tr>
                ) : (
                  histPg.slice.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <b>{p.tanggalMulai || "-"}</b>
                      </td>
                      <td>
                        {MONTH_NAMES[(Number(p.bulan) || 1) - 1]} {p.tahun}
                      </td>
                      <td>
                        <span className="badge badge-purple">
                          {getMingguLabel(p)}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-info">
                          {getPertemuanLabel(p)}
                        </span>
                      </td>
                      <td>
                        <b>{p.nama}</b>
                      </td>
                      <td>{p.kelas}</td>
                      <td>
                        <b>{formatRupiah(p.nominal)}</b>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            p.status === "Lunas"
                              ? "badge-success"
                              : "badge-danger"
                          }`}
                        >
                          {p.status || "Belum Lunas"}
                        </span>
                      </td>
                      <td>
                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            flexWrap: "wrap",
                          }}
                        >
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onOpenEditPayModal(p)}
                          >
                            <i className="ri-edit-2-fill" /> Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => onPreviewDeletePayment(p.id)}
                          >
                            <i className="ri-delete-bin-line" /> Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            total={histPg.total}
            page={histPg.page}
            pageSize={histPg.pageSize}
            isCoach
            onPageChange={setHistPage}
            onPageSizeChange={(sz) => {
              setHistPageSize(sz);
              setHistPage(1);
            }}
          />
        </div>
      )}

      {/* SUB-PANEL 3: CEK STATUS PEMBAYARAN & CETAK */}
      {activeTab === "check" && (
        <div id="pay-panel-check" className="card pay-panel-anim">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-printer-cloud-fill" /> Cek Status Pembayaran
              &amp; Cetak Rincian Pembayaran di Tab Baru
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handlePrintPayments}
            >
              <i className="ri-printer-fill" /> Buka Preview &amp; Cetak
              Pembayaran di Tab Baru
            </button>
          </div>

          <div
            className="form-grid"
            style={{
              gridTemplateColumns: "repeat(auto-fit,minmax(112px,1fr))",
              gap: "8px",
              marginBottom: "16px",
            }}
          >
            <div className="form-group">
              <label className="form-label">Filter Nama Anggota</label>
              <select
                className="form-control"
                value={chkMember}
                onChange={(e) => {
                  setChkMember(e.target.value);
                  setChkPage(1);
                }}
              >
                <option value="ALL">Semua Anggota</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama} ({m.kelas})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Filter Minggu Ke</label>
              <select
                className="form-control"
                value={chkMinggu}
                onChange={(e) => {
                  setChkMinggu(e.target.value);
                  setChkPage(1);
                }}
              >
                <option value="ALL">Semua Minggu</option>
                {[
                  "Minggu 1",
                  "Minggu 2",
                  "Minggu 3",
                  "Minggu 4",
                  "Minggu 5",
                ].map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Filter Status</label>
              <select
                className="form-control"
                value={chkStatus}
                onChange={(e) => {
                  setChkStatus(e.target.value);
                  setChkPage(1);
                }}
              >
                <option value="ALL">Semua Status</option>
                <option value="Lunas">Sudah Lunas</option>
                <option value="Belum Lunas">Belum Lunas</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Bulan Mulai</label>
              <select
                className="form-control"
                value={chkStartMonth}
                onChange={(e) => {
                  setChkStartMonth(Number(e.target.value));
                  setChkPage(1);
                }}
              >
                {MONTH_NAMES.map((mn, i) => (
                  <option key={mn} value={i + 1}>
                    {mn}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Tahun Mulai</label>
              <select
                className="form-control"
                value={chkStartYear}
                onChange={(e) => {
                  setChkStartYear(Number(e.target.value));
                  setChkPage(1);
                }}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Bulan Akhir</label>
              <select
                className="form-control"
                value={chkEndMonth}
                onChange={(e) => {
                  setChkEndMonth(Number(e.target.value));
                  setChkPage(1);
                }}
              >
                {MONTH_NAMES.map((mn, i) => (
                  <option key={mn} value={i + 1}>
                    {mn}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Tahun Akhir</label>
              <select
                className="form-control"
                value={chkEndYear}
                onChange={(e) => {
                  setChkEndYear(Number(e.target.value));
                  setChkPage(1);
                }}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div
              className="form-group"
              style={{ display: "flex", alignItems: "flex-end" }}
            >
              <button
                type="button"
                className="btn btn-primary"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  height: "42px",
                  fontWeight: 800,
                }}
                disabled={syncing}
                onClick={async () => {
                  setSyncing(true);
                  try {
                    await onSyncNow();
                  } finally {
                    setSyncing(false);
                  }
                }}
              >
                <i className="ri-eye-fill" />{" "}
                {syncing ? "Memuat..." : "Tampilkan"}
              </button>
            </div>
          </div>

          {/* 2 Kartu Ringkasan Lunas & Belum Lunas */}
          <div id="pay-check-summary-cards" style={{ marginBottom: "16px" }}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
                gap: "12px",
              }}
            >
              <div
                style={{
                  background: "var(--emerald-50)",
                  border: "1.5px solid var(--emerald-100)",
                  padding: "14px",
                  borderRadius: "12px",
                }}
              >
                <div
                  style={{
                    fontSize: "0.76rem",
                    color: "#065f46",
                    fontWeight: 700,
                  }}
                >
                  KETERANGAN LUNAS
                </div>
                <div
                  style={{
                    fontSize: "1.25rem",
                    fontWeight: 800,
                    color: "#047857",
                    marginTop: "4px",
                  }}
                >
                  {chkLunasList.length} Minggu
                </div>
                <div
                  style={{
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    color: "#065f46",
                    marginTop: "2px",
                  }}
                >
                  Total Sudah Dibayar: {formatRupiah(chkTotalPaid)}
                </div>
              </div>
              <div
                style={{
                  background: "var(--rose-50)",
                  border: "1.5px solid var(--rose-100)",
                  padding: "14px",
                  borderRadius: "12px",
                }}
              >
                <div
                  style={{
                    fontSize: "0.76rem",
                    color: "#9f1239",
                    fontWeight: 700,
                  }}
                >
                  KETERANGAN BELUM LUNAS
                </div>
                <div
                  style={{
                    fontSize: "1.25rem",
                    fontWeight: 800,
                    color: "#be123c",
                    marginTop: "4px",
                  }}
                >
                  {chkBelumList.length} Minggu
                </div>
                <div
                  style={{
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    color: "#9f1239",
                    marginTop: "2px",
                  }}
                >
                  Total Belum Dibayar: {formatRupiah(chkTotalUnpaid)}
                </div>
              </div>
            </div>
          </div>

          <div className="table-responsive long-list-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal Mulai</th>
                  <th>Bulan &amp; Tahun</th>
                  <th>Minggu Ke</th>
                  <th>Nama Anggota</th>
                  <th>Kelas</th>
                  <th>Status</th>
                  <th>Nominal</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {chkPg.slice.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{ textAlign: "center", color: "var(--slate-400)" }}
                    >
                      {chkStatus === "Lunas"
                        ? "Tidak ada data pembayaran dengan status Sudah Lunas pada filter ini"
                        : chkStatus === "Belum Lunas"
                        ? "Tidak ada data pembayaran dengan status Belum Lunas pada filter ini"
                        : "Tidak ada data pembayaran pada rentang bulan & tahun tersebut"}
                    </td>
                  </tr>
                ) : (
                  chkPg.slice.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <b>{p.tanggalMulai}</b>
                      </td>
                      <td>
                        {MONTH_NAMES[(p.bulan || 1) - 1]} {p.tahun}
                      </td>
                      <td>
                        <span className="badge badge-purple">
                          {getMingguLabel(p)}
                        </span>
                      </td>
                      <td>
                        <b>{p.nama}</b>
                      </td>
                      <td>{p.kelas}</td>
                      <td>
                        <span
                          className={`badge ${
                            p.status === "Lunas"
                              ? "badge-success"
                              : "badge-danger"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td>
                        <b>{formatRupiah(p.nominal)}</b>
                      </td>
                      <td>{p.keterangan || "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            total={chkPg.total}
            page={chkPg.page}
            pageSize={chkPg.pageSize}
            isCoach
            onPageChange={setChkPage}
            onPageSizeChange={(sz) => {
              setChkPageSize(sz);
              setChkPage(1);
            }}
          />
        </div>
      )}

      {/* SUB-PANEL 4: VERIFIKASI BUKTI TRANSFER */}
      {activeTab === "tf" && (
        <div id="pay-panel-tf" className="card pay-panel-anim">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-secure-payment-fill" /> Bukti Transfer Pembayaran
              dari Halaman Anggota
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                try {
                  await onSyncNow();
                } finally {
                  setSyncing(false);
                }
              }}
            >
              <i className="ri-refresh-line" /> Segarkan / Cek Kiriman Bukti TF
              Baru
            </button>
          </div>

          <div
            className="form-grid"
            style={{
              gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))",
              gap: "12px",
              marginBottom: "16px",
            }}
          >
            <div className="form-group">
              <label className="form-label">Filter Nama Anggota</label>
              <select
                className="form-control"
                value={tfMember}
                onChange={(e) => {
                  setTfMember(e.target.value);
                  setTfPage(1);
                }}
              >
                <option value="ALL">Semua Anggota</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama} ({m.kelas})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-responsive long-list-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal Upload</th>
                  <th>Nama Anggota</th>
                  <th>Periode (Bulan &amp; Tahun)</th>
                  <th>Metode &amp; Nominal</th>
                  <th>Catatan</th>
                  <th>Foto Bukti TF</th>
                  <th>Status Verifikasi</th>
                  <th>Aksi Pelatih</th>
                </tr>
              </thead>
              <tbody>
                {tfPg.slice.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{ textAlign: "center", color: "var(--slate-400)" }}
                    >
                      Belum ada kiriman bukti transfer sesuai filter
                    </td>
                  </tr>
                ) : (
                  tfPg.slice.map((t) => {
                    const isVerified = isTransferVerifiedStatus(
                      t.statusVerifikasi
                    );
                    return (
                      <tr key={t.id}>
                        <td>
                          <b>{t.tanggalUpload}</b>
                        </td>
                        <td>
                          <b>{t.nama}</b>
                          <br />
                          <small style={{ color: "var(--slate-500)" }}>
                            {t.kelas}
                          </small>
                        </td>
                        <td>
                          <b>
                            {MONTH_NAMES[(t.bulan || 1) - 1]} {t.tahun}
                          </b>
                        </td>
                        <td>
                          <b>{formatRupiah(t.nominal)}</b>
                          <br />
                          <small>{t.metode}</small>
                        </td>
                        <td>{t.catatan || "-"}</td>
                        <td>
                          {t.buktiBase64 ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={t.buktiBase64}
                              loading="lazy"
                              alt="Bukti TF"
                              style={{
                                width: "58px",
                                height: "58px",
                                objectFit: "cover",
                                borderRadius: "8px",
                                cursor: "pointer",
                                border: "1px solid var(--slate-300)",
                              }}
                              onClick={() => openTransferImagePreview(t)}
                            />
                          ) : t.hasBukti ? (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => openTransferImagePreview(t)}
                            >
                              <i className="ri-image-line" /> Muat Foto
                            </button>
                          ) : (
                            <span style={{ color: "var(--slate-400)" }}>
                              Tidak ada foto
                            </span>
                          )}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              isVerified ? "badge-success" : "badge-warning"
                            }`}
                          >
                            {t.statusVerifikasi}
                          </span>
                        </td>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              gap: "6px",
                              flexWrap: "wrap",
                            }}
                          >
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() =>
                                onVerifyTransfer(
                                  t,
                                  "Bukti Diterima (Dicek Pelatih)"
                                )
                              }
                            >
                              <i className="ri-check-line" /> ACC Bukti
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleInputBayarFromTransfer(t)}
                            >
                              <i className="ri-edit-box-fill" /> Input Bayar
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => onDeleteTransfer(t)}
                            >
                              <i className="ri-delete-bin-line" /> Hapus
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            total={tfPg.total}
            page={tfPg.page}
            pageSize={tfPg.pageSize}
            isCoach
            onPageChange={setTfPage}
            onPageSizeChange={(sz) => {
              setTfPageSize(sz);
              setTfPage(1);
            }}
          />
        </div>
      )}
    </section>
  );
}
