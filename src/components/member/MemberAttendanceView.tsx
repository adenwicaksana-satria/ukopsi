"use client";

import React, { useMemo, useState } from "react";
import PaginationBar, { paginateList } from "@/components/PaginationBar";
import {
  MONTH_NAMES,
  getMingguLabel,
  getPertemuanLabel,
  matchMemberRecord,
} from "@/lib/date";
import { openPrintRekapAttendanceTab } from "@/lib/printReports";
import type {
  AppSettings,
  AttendanceRecord,
  MemberRecord,
  SessionUser,
} from "@/lib/types";
import type { MemberReportPreset } from "./MemberDashboardView";

interface MemberAttendanceViewProps {
  settings: AppSettings;
  currentUser: SessionUser;
  members: MemberRecord[];
  attendance: AttendanceRecord[];
  onSyncNow: () => Promise<void>;
  onOpenReportPreset: (preset: Omit<MemberReportPreset, "ts">) => void;
  onToast: (msg: string) => void;
}

export default function MemberAttendanceView({
  settings,
  currentUser,
  members,
  attendance,
  onSyncNow,
  onOpenReportPreset,
  onToast,
}: MemberAttendanceViewProps) {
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

  const allMyAtt = useMemo(
    () => attendance.filter((a) => matchMemberRecord(a, currentUser)),
    [attendance, currentUser]
  );

  const list = useMemo(() => {
    const minVal = Math.min(sYear * 12 + sMonth, eYear * 12 + eMonth);
    const maxVal = Math.max(sYear * 12 + sMonth, eYear * 12 + eMonth);
    return allMyAtt.filter((a) => {
      const val = Number(a.tahun) * 12 + Number(a.bulan);
      return val >= minVal && val <= maxVal;
    });
  }, [allMyAtt, sMonth, sYear, eMonth, eYear]);

  const pg = paginateList(list, page, pageSize);

  const autoExpandAndShow = async (resetAll: boolean) => {
    if (resetAll) {
      setSMonth(1);
      setEMonth(12);
      setSYear(curYear - 1);
      setEYear(curYear + 1);
    }
    if (allMyAtt.length > 0) {
      let minV = (resetAll ? curYear - 1 : sYear) * 12 + (resetAll ? 1 : sMonth);
      let maxV = (resetAll ? curYear + 1 : eYear) * 12 + (resetAll ? 12 : eMonth);
      let nextSY = resetAll ? curYear - 1 : sYear;
      let nextSM = resetAll ? 1 : sMonth;
      let nextEY = resetAll ? curYear + 1 : eYear;
      let nextEM = resetAll ? 12 : eMonth;
      allMyAtt.forEach((a) => {
        const y = Number(a.tahun || curYear);
        const m = Number(a.bulan || 1);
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
    const ok = openPrintRekapAttendanceTab({
      mode: "member",
      settings,
      members,
      attendance,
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
    <section id="view-member-attendance" className="app-view">
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-calendar-todo-fill" /> Lihat Absensi &amp; Cetak
            Rekap Absensi Saya
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-warning btn-sm"
              onClick={() =>
                onOpenReportPreset({
                  kategori: "Data Latihan / Absensi Tidak Sesuai",
                })
              }
            >
              <i className="ri-feedback-fill" /> Lapor Data Latihan Tidak Sesuai
              ke Admin
            </button>
            <button
              type="button"
              className="btn btn-success btn-sm"
              disabled={syncing}
              onClick={() => autoExpandAndShow(true)}
            >
              <i className="ri-refresh-line" /> Tampilkan Semua Absensi
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handlePrint}
            >
              <i className="ri-printer-fill" /> Buka Preview &amp; Cetak Absensi
              di Tab Baru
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
        {allMyAtt.length > list.length && (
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
                <b>{list.length}</b> dari total <b>{allMyAtt.length}</b> data
                absensi Anda (ada {allMyAtt.length - list.length} data di
                bulan/tahun lain).
              </span>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => autoExpandAndShow(true)}
              >
                <i className="ri-eye-fill" /> Tampilkan Semua ({allMyAtt.length}{" "}
                Data)
              </button>
            </div>
          </div>
        )}

        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Tanggal</th>
                <th>Bulan &amp; Tahun</th>
                <th>Minggu Ke</th>
                <th>Pertemuan</th>
                <th>Status Kehadiran</th>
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
                    Belum ada data absensi pada periode ini. Silakan klik tombol{" "}
                    <b>Tampilkan</b> di atas, atau klik{" "}
                    <b>Lapor Data Latihan Tidak Sesuai ke Admin</b> jika data
                    Anda belum masuk.
                  </td>
                </tr>
              ) : (
                pg.slice.map((a, i) => {
                  const mLabel = getMingguLabel(a);
                  const pLabel = getPertemuanLabel(a);
                  return (
                    <tr key={a.id}>
                      <td>{pg.startIdx + i + 1}</td>
                      <td>
                        <b>{a.tanggal}</b>
                      </td>
                      <td>
                        {MONTH_NAMES[(a.bulan || 1) - 1]} {a.tahun}
                      </td>
                      <td>
                        <span className="badge badge-purple">{mLabel}</span>
                      </td>
                      <td>
                        <span className="badge badge-info">{pLabel}</span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            a.status === "Hadir"
                              ? "badge-success"
                              : "badge-warning"
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td>{a.keterangan || "-"}</td>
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
                              kategori: "Data Latihan / Absensi Tidak Sesuai",
                              bulan: Number(a.bulan || 1),
                              tahun: Number(a.tahun || curYear),
                              minggu: mLabel,
                              pertemuan: pLabel,
                              keterangan: `Pada ${mLabel} - ${pLabel} (${a.tanggal}) status tercatat "${a.status}", seharusnya: `,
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
