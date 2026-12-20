"use client";

import React, { useMemo, useState } from "react";
import PaginationBar, { paginateList } from "@/components/PaginationBar";
import { MONTH_NAMES, getMingguLabel, matchMemberRecord } from "@/lib/date";
import { openPrintRekapAttendanceTab } from "@/lib/printReports";
import type { AppSettings, AttendanceRecord, MemberRecord } from "@/lib/types";

interface CoachRekapViewProps {
  settings: AppSettings;
  members: MemberRecord[];
  attendance: AttendanceRecord[];
  onSyncNow: () => Promise<void>;
  onToast: (msg: string) => void;
}

export default function CoachRekapView({
  settings,
  members,
  attendance,
  onSyncNow,
  onToast,
}: CoachRekapViewProps) {
  const curYear = new Date().getFullYear();
  const [memId, setMemId] = useState("ALL");
  const [mingguFilter, setMingguFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sMonth, setSMonth] = useState(1);
  const [eMonth, setEMonth] = useState(12);
  const [year, setYear] = useState(curYear);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [syncing, setSyncing] = useState(false);

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = curYear - 2; y <= curYear + 2; y++) arr.push(y);
    return arr;
  }, [curYear]);

  const minM = Math.min(sMonth, eMonth);
  const maxM = Math.max(sMonth, eMonth);
  const mingguBadgeLabel =
    mingguFilter === "ALL" ? "Semua Minggu" : mingguFilter;
  const periodeLabel = `${MONTH_NAMES[minM - 1]} s/d ${MONTH_NAMES[maxM - 1]} ${year}`;

  const rekapRows = useMemo(() => {
    const targetMembers =
      memId === "ALL" ? members : members.filter((m) => m.id === memId);
    return targetMembers.map((m) => {
      const recs = attendance.filter(
        (a) =>
          matchMemberRecord(a, m) &&
          (mingguFilter === "ALL" || getMingguLabel(a) === mingguFilter) &&
          Number(a.tahun) === year &&
          Number(a.bulan) >= minM &&
          Number(a.bulan) <= maxM
      );
      const hadir = recs.filter((r) => r.status === "Hadir").length;
      const izin = recs.filter((r) => r.status === "Izin").length;
      const total = recs.length;
      const tidakHadir = total - hadir;
      const pct = total > 0 ? Math.round((hadir / total) * 100) : 0;
      return { member: m, hadir, izin, tidakHadir, total, pct };
    });
  }, [members, attendance, memId, mingguFilter, year, minM, maxM]);

  const hadirMembersCount = rekapRows.filter((x) => x.hadir > 0).length;
  const tidakHadirMembersCount = rekapRows.filter(
    (x) => x.hadir === 0 && x.total > 0
  ).length;
  const unrecordedMembersCount = rekapRows.filter((x) => x.total === 0).length;
  const totalHadirRecs = rekapRows.reduce((s, x) => s + x.hadir, 0);
  const totalTidakHadirRecs = rekapRows.reduce((s, x) => s + x.tidakHadir, 0);

  const filteredRows = useMemo(() => {
    if (statusFilter === "Hadir") {
      return rekapRows.filter((x) => x.hadir > 0);
    }
    if (statusFilter === "Tidak Hadir") {
      return rekapRows.filter((x) => x.hadir === 0 && x.total > 0);
    }
    return rekapRows;
  }, [rekapRows, statusFilter]);

  const pg = paginateList(filteredRows, page, pageSize);

  const handlePrint = () => {
    const ok = openPrintRekapAttendanceTab({
      mode: "coach",
      settings,
      members,
      attendance,
      memId,
      mingguFilter,
      statusFilter,
      sMonth: minM,
      sYear: year,
      eMonth: maxM,
      eYear: year,
    });
    if (!ok) {
      onToast(
        "Pop-up tab baru diblokir browser. Mohon izinkan pop-up untuk mencetak laporan."
      );
    }
  };

  return (
    <section id="view-coach-rekap" className="app-view">
      <div className="pay-active-header" id="rekap-active-header">
        <span className="subtab-ico">
          <i className="ri-file-chart-fill" />
        </span>
        <span className="subtab-text">
          <span className="subtab-step">Absensi • Rekap</span>
          <span className="subtab-title">Rekap Absensi &amp; Cetak</span>
        </span>
      </div>

      <div className="card pay-panel-anim">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-file-chart-fill" /> Rekap Absensi Kehadiran Per
            Anggota &amp; Semua Anggota (Bulanan &amp; Tahunan)
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handlePrint}
          >
            <i className="ri-printer-fill" /> Buka Preview &amp; Cetak di Tab
            Baru
          </button>
        </div>

        <div
          className="form-grid"
          style={{
            gridTemplateColumns: "repeat(auto-fit,minmax(125px,1fr))",
            gap: "10px",
            marginBottom: "16px",
          }}
        >
          <div className="form-group">
            <label className="form-label">Filter Nama Anggota</label>
            <select
              className="form-control"
              value={memId}
              onChange={(e) => {
                setMemId(e.target.value);
                setPage(1);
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
              value={mingguFilter}
              onChange={(e) => {
                setMingguFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Minggu</option>
              {["Minggu 1", "Minggu 2", "Minggu 3", "Minggu 4", "Minggu 5"].map(
                (w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                )
              )}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Filter Status</label>
            <select
              className="form-control"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Status</option>
              <option value="Hadir">Hadir</option>
              <option value="Tidak Hadir">Tidak Hadir</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Dari Bulan</label>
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
            <label className="form-label">Sampai Bulan</label>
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
            <label className="form-label">Tahun</label>
            <select
              className="form-control"
              value={year}
              onChange={(e) => {
                setYear(Number(e.target.value));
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
              onClick={async () => {
                setSyncing(true);
                try {
                  await onSyncNow();
                } finally {
                  setSyncing(false);
                }
              }}
            >
              <i className="ri-eye-fill" /> {syncing ? "Memuat..." : "Tampilkan"}
            </button>
          </div>
        </div>

        {/* 2 Kartu Ringkasan HADIR & TIDAK HADIR */}
        <div id="rekap-summary-cards" style={{ marginBottom: "16px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))",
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
                KETERANGAN HADIR
              </div>
              <div
                style={{
                  fontSize: "1.25rem",
                  fontWeight: 800,
                  color: "#047857",
                  marginTop: "4px",
                }}
              >
                {hadirMembersCount} Anggota
              </div>
              <div
                style={{
                  fontSize: "0.84rem",
                  fontWeight: 700,
                  color: "#065f46",
                  marginTop: "2px",
                }}
              >
                Total Tercatat: {totalHadirRecs}x Hadir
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
                KETERANGAN TIDAK HADIR
              </div>
              <div
                style={{
                  fontSize: "1.25rem",
                  fontWeight: 800,
                  color: "#be123c",
                  marginTop: "4px",
                }}
              >
                {tidakHadirMembersCount} Anggota
              </div>
              <div
                style={{
                  fontSize: "0.84rem",
                  fontWeight: 700,
                  color: "#9f1239",
                  marginTop: "2px",
                }}
              >
                Total Tercatat: {totalTidakHadirRecs}x Izin / Tidak Hadir
              </div>
            </div>
          </div>
          {unrecordedMembersCount > 0 && (
            <div
              style={{
                fontSize: "0.75rem",
                color: "var(--slate-500)",
                marginTop: "6px",
              }}
            >
              Catatan: <b>{unrecordedMembersCount} anggota</b> belum memiliki
              data absensi pada filter ini (tidak dihitung sebagai Hadir maupun
              Tidak Hadir).
            </div>
          )}
        </div>

        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Nama Anggota</th>
                <th>Kelas</th>
                <th>Minggu Ke</th>
                <th>Periode Rekap</th>
                <th>Total Hadir</th>
                <th>Total Izin</th>
                <th>Total Pertemuan</th>
                <th>Persentase Hadir</th>
              </tr>
            </thead>
            <tbody>
              {pg.slice.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    style={{ textAlign: "center", color: "var(--slate-400)" }}
                  >
                    {statusFilter === "ALL"
                      ? "Tidak ada data anggota untuk direkap"
                      : `Tidak ada anggota dengan status ${statusFilter} pada filter ini`}
                  </td>
                </tr>
              ) : (
                pg.slice.map((row, idx) => (
                  <tr key={row.member.id}>
                    <td>{pg.startIdx + idx + 1}</td>
                    <td>
                      <b>{row.member.nama}</b>
                    </td>
                    <td>
                      <span className="badge badge-info">
                        {row.member.kelas}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-purple">
                        {mingguBadgeLabel}
                      </span>
                    </td>
                    <td>{periodeLabel}</td>
                    <td>
                      <span className="badge badge-success">
                        {row.hadir}x Hadir
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-warning">
                        {row.izin}x Izin
                      </span>
                    </td>
                    <td>
                      <b>{row.total} Pertemuan</b>
                    </td>
                    <td>
                      <b>{row.pct}%</b>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          total={pg.total}
          page={pg.page}
          pageSize={pg.pageSize}
          isCoach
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
