"use client";

import React, { useMemo, useState } from "react";
import PaginationBar, { paginateList } from "@/components/PaginationBar";
import {
  MONTH_NAMES,
  formatRupiah,
  getMingguLabel,
  getPertemuanLabel,
  matchMemberRecord,
} from "@/lib/date";
import { openPrintPaymentReportTab } from "@/lib/printReports";
import type {
  AppSettings,
  MemberRecord,
  PaymentRecord,
  SessionUser,
  TransferRecord,
} from "@/lib/types";
import type { MemberReportPreset } from "./MemberDashboardView";

interface MemberPaymentsViewProps {
  settings: AppSettings;
  currentUser: SessionUser;
  members: MemberRecord[];
  payments: PaymentRecord[];
  transfers: TransferRecord[];
  onSyncNow: () => Promise<void>;
  onOpenReportPreset: (preset: Omit<MemberReportPreset, "ts">) => void;
  onToast: (msg: string) => void;
}

export default function MemberPaymentsView({
  settings,
  currentUser,
  members,
  payments,
  transfers,
  onSyncNow,
  onOpenReportPreset,
  onToast,
}: MemberPaymentsViewProps) {
  const curYear = new Date().getFullYear();
  const [sMonth, setSMonth] = useState(1);
  const [sYear, setSYear] = useState(curYear);
  const [eMonth, setEMonth] = useState(12);
  const [eYear, setEYear] = useState(curYear);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [syncing, setSyncing] = useState(false);

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = curYear - 2; y <= curYear + 2; y++) arr.push(y);
    return arr;
  }, [curYear]);

  const allMyPay = useMemo(
    () => payments.filter((p) => matchMemberRecord(p, currentUser)),
    [payments, currentUser]
  );

  const list = useMemo(() => {
    const minVal = Math.min(sYear * 12 + sMonth, eYear * 12 + eMonth);
    const maxVal = Math.max(sYear * 12 + sMonth, eYear * 12 + eMonth);
    return allMyPay.filter((p) => {
      const val = Number(p.tahun) * 12 + Number(p.bulan);
      return val >= minVal && val <= maxVal;
    });
  }, [allMyPay, sMonth, sYear, eMonth, eYear]);

  const lunas = list.filter((p) => p.status === "Lunas");
  const belum = list.filter((p) => p.status !== "Lunas");
  const sumLunas = lunas.reduce((s, p) => s + Number(p.nominal || 50000), 0);
  const sumBelum = belum.reduce((s, p) => s + Number(p.nominal || 50000), 0);

  const pg = paginateList(list, page, pageSize);

  const autoExpandAndShow = async (resetAll: boolean) => {
    if (resetAll) {
      setSMonth(1);
      setEMonth(12);
      setSYear(curYear - 1);
      setEYear(curYear + 1);
    }
    if (allMyPay.length > 0) {
      let minV = (resetAll ? curYear - 1 : sYear) * 12 + (resetAll ? 1 : sMonth);
      let maxV = (resetAll ? curYear + 1 : eYear) * 12 + (resetAll ? 12 : eMonth);
      let nextSY = resetAll ? curYear - 1 : sYear;
      let nextSM = resetAll ? 1 : sMonth;
      let nextEY = resetAll ? curYear + 1 : eYear;
      let nextEM = resetAll ? 12 : eMonth;
      allMyPay.forEach((p) => {
        const y = Number(p.tahun || curYear);
        const m = Number(p.bulan || 1);
        const v = y * 12 + m;
        if (v < minV) {
          minV = v;
          nextSY = y;
          nextSM = m;
        }
        if (v > maxV) {
          maxV = v;
          nextEY = y;
          nextEM = m;
        }
      });
      setSYear(nextSY);
      setSMonth(nextSM);
      setEYear(nextEY);
      setEMonth(nextEM);
    }
    setPage(1);
    setSyncing(true);
    try {
      await onSyncNow();
    } finally {
      setSyncing(false);
    }
  };

  const handlePrint = () => {
    const ok = openPrintPaymentReportTab({
      mode: "member",
      settings,
      members,
      payments,
      transfers,
      currentUser,
      memId: currentUser.id || "ALL",
      mingguFilter: "ALL",
      statusFilter: "ALL",
      sMonth,
      sYear,
      eMonth,
      eYear,
    });
    if (!ok) {
      onToast(
        "Pop-up tab baru diblokir browser. Mohon izinkan pop-up untuk mencetak laporan."
      );
    }
  };

  return (
    <section id="view-member-payments" className="app-view">
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-wallet-3-fill" /> Cek Status Pembayaran &amp; Cetak
            Rincian Pembayaran Saya
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-warning btn-sm"
              onClick={() =>
                onOpenReportPreset({
                  kategori: "Data Pembayaran Tidak Sesuai",
                })
              }
            >
              <i className="ri-feedback-fill" /> Lapor Pembayaran Tidak Sesuai
              ke Admin
            </button>
            <button
              type="button"
              className="btn btn-success btn-sm"
              disabled={syncing}
              onClick={() => autoExpandAndShow(true)}
            >
              <i className="ri-refresh-line" /> Tampilkan Semua Pembayaran
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handlePrint}
            >
              <i className="ri-printer-fill" /> Preview &amp; Cetak Bukti
              Pembayaran di Tab Baru
            </button>
          </div>
        </div>

        <div className="form-grid" style={{ marginBottom: "16px" }}>
          <div className="form-group">
            <label className="form-label">Bulan Mulai</label>
            <select
              className="form-control"
              value={sMonth}
              onChange={(e) => {
                setSMonth(Number(e.target.value));
                setPage(1);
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
              value={sYear}
              onChange={(e) => {
                setSYear(Number(e.target.value));
                setPage(1);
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
              value={eMonth}
              onChange={(e) => {
                setEMonth(Number(e.target.value));
                setPage(1);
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
              value={eYear}
              onChange={(e) => {
                setEYear(Number(e.target.value));
                setPage(1);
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
              onClick={() => autoExpandAndShow(false)}
            >
              <i className="ri-eye-fill" />{" "}
              {syncing ? "Menampilkan..." : "Tampilkan"}
            </button>
          </div>
        </div>

        {/* Info bar jika ada data di luar filter */}
        {allMyPay.length > list.length && (
          <div style={{ marginBottom: "12px" }}>
            <div
              style={{
                width: "100%",
                background: "var(--amber-50)",
                border: "1.5px solid #fcd34d",
                color: "#78350f",
                padding: "10px 14px",
                borderRadius: "10px",
                fontSize: "0.82rem",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <span>
                <i className="ri-information-fill" /> Menampilkan{" "}
                <b>{list.length}</b> dari total <b>{allMyPay.length}</b> data
                pembayaran Anda (ada {allMyPay.length - list.length} data di
                bulan/tahun lain).
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => autoExpandAndShow(true)}
              >
                <i className="ri-eye-fill" /> Tampilkan Semua ({allMyPay.length}{" "}
                Data)
              </button>
            </div>
          </div>
        )}

        {/* 2 Kartu Summary Lunas & Belum Lunas */}
        <div style={{ marginBottom: "16px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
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
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  color: "#065f46",
                }}
              >
                STATUS LUNAS
              </div>
              <div
                style={{
                  fontSize: "1.2rem",
                  fontWeight: 800,
                  color: "#047857",
                  marginTop: "4px",
                }}
              >
                Lunas: {lunas.length} Pertemuan
              </div>
              <div
                style={{
                  fontSize: "0.84rem",
                  fontWeight: 700,
                  color: "#065f46",
                  marginTop: "2px",
                }}
              >
                Total Sudah Dibayar: {formatRupiah(sumLunas)}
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
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  color: "#9f1239",
                }}
              >
                STATUS BELUM LUNAS
              </div>
              <div
                style={{
                  fontSize: "1.2rem",
                  fontWeight: 800,
                  color: "#be123c",
                  marginTop: "4px",
                }}
              >
                Belum Lunas: {belum.length} Pertemuan
              </div>
              <div
                style={{
                  fontSize: "0.84rem",
                  fontWeight: 700,
                  color: "#9f1239",
                  marginTop: "2px",
                }}
              >
                Total Belum Dibayar: {formatRupiah(sumBelum)}
              </div>
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Tanggal Mulai</th>
                <th>Bulan &amp; Tahun</th>
                <th>Minggu Ke</th>
                <th>Pertemuan</th>
                <th>Nominal</th>
                <th>Status Pembayaran</th>
                <th>Keterangan</th>
                <th>Lapor Jika Tidak Sesuai</th>
              </tr>
            </thead>
            <tbody>
              {pg.slice.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={{ textAlign: "center", color: "var(--slate-400)" }}
                  >
                    Belum ada data pembayaran pada periode ini. Silakan klik
                    tombol <b>Tampilkan</b> di atas, atau klik{" "}
                    <b>Lapor Pembayaran Tidak Sesuai ke Admin</b> jika
                    pembayaran Anda belum masuk.
                  </td>
                </tr>
              ) : (
                pg.slice.map((p) => {
                  const mLabel = getMingguLabel(p);
                  const pLabel = getPertemuanLabel(p);
                  return (
                    <tr key={p.id}>
                      <td>
                        <b>{p.tanggalMulai}</b>
                      </td>
                      <td>
                        {MONTH_NAMES[(p.bulan || 1) - 1]} {p.tahun}
                      </td>
                      <td>
                        <span className="badge badge-purple">{mLabel}</span>
                      </td>
                      <td>
                        <span className="badge badge-info">{pLabel}</span>
                      </td>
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
                          {p.status}
                        </span>
                      </td>
                      <td>{p.keterangan || "-"}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{
                            borderColor: "#fcd34d",
                            background: "#fffbeb",
                            color: "#92400e",
                          }}
                          onClick={() =>
                            onOpenReportPreset({
                              kategori: "Data Pembayaran Tidak Sesuai",
                              bulan: Number(p.bulan || 1),
                              tahun: Number(p.tahun || curYear),
                              minggu: mLabel,
                              pertemuan: pLabel,
                              keterangan: `Pembayaran ${mLabel} - ${pLabel} (${p.tanggalMulai}) tercatat "${p.status}", seharusnya: `,
                            })
                          }
                        >
                          <i className="ri-feedback-fill" /> Laporkan ke Admin
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          total={pg.total}
          page={pg.page}
          pageSize={pg.pageSize}
          isCoach={false}
          onPageChange={setPage}
          onPageSizeChange={(sz) => {
            setPageSize(sz);
            setPage(1);
          }}
        />
      </div>
    </section>
  );
}
