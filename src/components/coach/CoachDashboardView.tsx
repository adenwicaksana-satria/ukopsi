"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Chart from "chart.js/auto";
import {
  DEFAULT_LOGO_PATH,
  MONTH_NAMES,
  formatRupiah,
  getMingguLabel,
  getPertemuanLabel,
  matchMemberRecord,
} from "@/lib/date";
import type {
  AppSettings,
  AttendanceRecord,
  DataReportRecord,
  MemberRecord,
  PaymentRecord,
  ResetRequestRecord,
  TransferRecord,
} from "@/lib/types";

interface CoachDashboardViewProps {
  settings: AppSettings;
  members: MemberRecord[];
  attendance: AttendanceRecord[];
  payments: PaymentRecord[];
  transfers: TransferRecord[];
  resetRequests: ResetRequestRecord[];
  dataReports: DataReportRecord[];
  onNavigateView: (view: string) => void;
  onOpenPaymentVerify: () => void;
}

function parseAttMonthYear(a: AttendanceRecord): { bulan: number; tahun: number } {
  let b = Number(a?.bulan || 0);
  let y = Number(a?.tahun || 0);
  if ((!b || b < 1 || b > 12 || !y) && a?.tanggal) {
    const tStr = String(a.tanggal).trim();
    const isoMatch = tStr.match(/^(\d{4})-(\d{1,2})/);
    const dmyMatch = tStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (isoMatch) {
      if (!y) y = Number(isoMatch[1]);
      if (!b || b < 1 || b > 12) b = Number(isoMatch[2]);
    } else if (dmyMatch) {
      if (!b || b < 1 || b > 12) b = Number(dmyMatch[2]);
      if (!y) y = Number(dmyMatch[3]);
    }
  }
  return { bulan: b >= 1 && b <= 12 ? b : 0, tahun: y > 1900 ? y : 0 };
}

export default function CoachDashboardView({
  settings,
  members,
  attendance,
  payments,
  transfers,
  resetRequests,
  dataReports,
  onNavigateView,
  onOpenPaymentVerify,
}: CoachDashboardViewProps) {
  const [activePill, setActivePill] = useState("sec-dash-stats");
  const [dashAttMember, setDashAttMember] = useState("ALL");
  const [dashAttMinggu, setDashAttMinggu] = useState("ALL");

  const curYearNow = new Date().getFullYear();
  const { sortedYears, latestDataYear } = useMemo(() => {
    const yearSet = new Set<number>([curYearNow]);
    const dataYearSet = new Set<number>();
    attendance.forEach((a) => {
      const my = parseAttMonthYear(a);
      if (my.tahun) {
        yearSet.add(my.tahun);
        dataYearSet.add(my.tahun);
      }
    });
    const sorted = Array.from(yearSet).sort((a, b) => b - a);
    const latest =
      dataYearSet.size > 0
        ? String(Math.max(...Array.from(dataYearSet)))
        : String(curYearNow);
    return { sortedYears: sorted, latestDataYear: latest };
  }, [attendance, curYearNow]);

  const [chartYear, setChartYear] = useState<string>("");
  const effectiveChartYear =
    chartYear && (chartYear === "ALL" || sortedYears.map(String).includes(chartYear))
      ? chartYear
      : latestDataYear;

  const attCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const payCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const attChartRef = useRef<Chart | null>(null);
  const payChartRef = useRef<Chart | null>(null);

  const totalMem = members.length;
  const activeMem = members.filter((m) => m.status === "Aktif").length;
  const totalAtt = attendance.length;
  const hadirCount = attendance.filter((a) => a.status === "Hadir").length;
  const attRate = totalAtt > 0 ? Math.round((hadirCount / totalAtt) * 100) : 0;

  const lunasPays = payments.filter((p) => p.status === "Lunas");
  const belumPays = payments.filter((p) => p.status !== "Lunas");
  const totalKasLunas = lunasPays.reduce(
    (s, p) => s + Number(p.nominal || 50000),
    0
  );
  const totalKasBelum = belumPays.reduce(
    (s, p) => s + Number(p.nominal || 50000),
    0
  );

  const pendingReg = members.filter(
    (m) => m.status === "Menunggu ACC Admin"
  ).length;
  const pendingTf = transfers.filter(
    (t) => t.statusVerifikasi === "Menunggu Konfirmasi"
  ).length;
  const pendingReset = resetRequests.filter(
    (r) => r.status === "Menunggu Admin"
  ).length;
  const pendingReports = dataReports.filter(
    (r) => r.status === "Menunggu Dicek Admin"
  ).length;
  const totalNotif = pendingTf + pendingReset + pendingReg + pendingReports;

  const recentAtt = useMemo(() => {
    const filtered = attendance.filter((a) => {
      const matchM =
        dashAttMember === "ALL" || matchMemberRecord(a, dashAttMember, members);
      const matchW =
        dashAttMinggu === "ALL" || getMingguLabel(a) === dashAttMinggu;
      return matchM && matchW;
    });
    return dashAttMember === "ALL" && dashAttMinggu === "ALL"
      ? [...filtered].slice(-12).reverse()
      : [...filtered].reverse();
  }, [attendance, dashAttMember, dashAttMinggu, members]);

  // Render Attendance Line Chart
  useEffect(() => {
    const canvas = attCanvasRef.current;
    if (!canvas) return;

    const monthLabels = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "Mei",
      "Jun",
      "Jul",
      "Agu",
      "Sep",
      "Okt",
      "Nov",
      "Des",
    ];
    const hadirData = new Array(12).fill(0);
    const izinData = new Array(12).fill(0);

    attendance.forEach((a) => {
      const my = parseAttMonthYear(a);
      if (!my.bulan) return;
      if (
        effectiveChartYear !== "ALL" &&
        my.tahun &&
        String(my.tahun) !== String(effectiveChartYear)
      ) {
        return;
      }
      const idx = my.bulan - 1;
      if (a.status === "Hadir") hadirData[idx]++;
      else if (a.status === "Izin") izinData[idx]++;
    });

    if (attChartRef.current) {
      attChartRef.current.destroy();
    }

    attChartRef.current = new Chart(canvas, {
      type: "line",
      data: {
        labels: monthLabels,
        datasets: [
          {
            label: "Hadir",
            data: hadirData,
            borderColor: "#1d63b8",
            backgroundColor: "rgba(29, 99, 184, 0.14)",
            borderWidth: 3,
            fill: true,
            tension: 0.35,
          },
          {
            label: "Izin",
            data: izinData,
            borderColor: "#f59e0b",
            backgroundColor: "rgba(245, 158, 11, 0.1)",
            borderWidth: 2,
            fill: true,
            tension: 0.35,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: "top" },
          tooltip: {
            callbacks: {
              title: (items) => {
                if (!items || !items.length) return "";
                const idx = items[0].dataIndex;
                const yrText =
                  effectiveChartYear === "ALL"
                    ? "Semua Tahun"
                    : effectiveChartYear;
                return `${MONTH_NAMES[idx] || monthLabels[idx]} (${yrText})`;
              },
            },
          },
        },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
      },
    });

    return () => {
      if (attChartRef.current) {
        attChartRef.current.destroy();
        attChartRef.current = null;
      }
    };
  }, [attendance, effectiveChartYear]);

  // Render Payment Doughnut Chart
  useEffect(() => {
    const canvas = payCanvasRef.current;
    if (!canvas) return;
    if (payChartRef.current) {
      payChartRef.current.destroy();
    }

    payChartRef.current = new Chart(canvas, {
      type: "doughnut",
      data: {
        labels: ["Lunas (Rp)", "Belum Lunas (Rp)"],
        datasets: [
          {
            data: [totalKasLunas || 50000, totalKasBelum || 0],
            backgroundColor: ["#10b981", "#f43f5e"],
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "68%",
        plugins: { legend: { position: "bottom" } },
      },
    });

    return () => {
      if (payChartRef.current) {
        payChartRef.current.destroy();
        payChartRef.current = null;
      }
    };
  }, [totalKasLunas, totalKasBelum]);

  const scrollToSection = (sectionId: string) => {
    setActivePill(sectionId);
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const logoSrc = settings.logo_url || DEFAULT_LOGO_PATH;

  return (
    <section id="view-coach-dashboard" className="app-view">
      {/* Navigasi Pill Mini Multi-Seksi */}
      <div className="mini-section-nav" id="mini-nav-coach-dashboard">
        <button
          type="button"
          className={`mini-pill-btn ${activePill === "sec-dash-stats" ? "active" : ""}`}
          onClick={() => scrollToSection("sec-dash-stats")}
        >
          <i className="ri-bar-chart-box-fill" /> Ringkasan &amp; Statistik
        </button>
        <button
          type="button"
          className={`mini-pill-btn ${activePill === "sec-dash-charts" ? "active" : ""}`}
          onClick={() => scrollToSection("sec-dash-charts")}
        >
          <i className="ri-line-chart-fill" /> Grafik &amp; Kas
        </button>
        <button
          type="button"
          className={`mini-pill-btn ${activePill === "sec-dash-recent" ? "active" : ""}`}
          onClick={() => scrollToSection("sec-dash-recent")}
        >
          <i className="ri-history-fill" /> Absensi Terakhir
        </button>
      </div>

      <div id="sec-dash-stats" className="coach-section-anchor">
        {/* Kotak Pemberitahuan Penting Admin */}
        {totalNotif > 0 && (
          <div id="dash-admin-notif-box" style={{ marginBottom: "18px" }}>
            <div
              style={{
                background: "linear-gradient(135deg,#fffbeb,#fef3c7)",
                border: "1.5px solid #f59e0b",
                borderRadius: "14px",
                padding: "14px 18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "12px",
                boxShadow: "var(--shadow-sm)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div
                  style={{
                    width: "42px",
                    height: "42px",
                    borderRadius: "10px",
                    background: "#f59e0b",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1.3rem",
                    flexShrink: 0,
                  }}
                >
                  <i className="ri-notification-3-fill" />
                </div>
                <div>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: "0.92rem",
                      color: "#78350f",
                    }}
                  >
                    Pemberitahuan Baru untuk Admin / Pelatih ({totalNotif})
                  </div>
                  <div
                    style={{
                      fontSize: "0.82rem",
                      color: "#92400e",
                      marginTop: "2px",
                    }}
                  >
                    {pendingReports > 0 && (
                      <>
                        &bull;{" "}
                        <b>
                          {pendingReports} Laporan Ketidaksesuaian Data
                          Pembayaran/Latihan
                        </b>{" "}
                        dari anggota menunggu dicek.{" "}
                      </>
                    )}
                    {pendingReg > 0 && (
                      <>
                        &bull; <b>{pendingReg} Pendaftaran Anggota Baru</b>{" "}
                        menunggu ACC Admin.{" "}
                      </>
                    )}
                    {pendingReset > 0 && (
                      <>
                        &bull; <b>{pendingReset} Anggota</b> meminta bantuan Lupa
                        Username / Password.{" "}
                      </>
                    )}
                    {pendingTf > 0 && (
                      <>
                        &bull; <b>{pendingTf} Bukti Transfer</b> baru menunggu
                        verifikasi Pelatih.
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {pendingReports > 0 && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => onNavigateView("coach-accounts")}
                  >
                    <i className="ri-feedback-fill" /> Cek Laporan Anggota (
                    {pendingReports})
                  </button>
                )}
                {pendingReg > 0 && (
                  <button
                    type="button"
                    className="btn btn-success btn-sm"
                    onClick={() => onNavigateView("coach-accounts")}
                  >
                    <i className="ri-user-follow-fill" /> ACC Anggota Baru (
                    {pendingReg})
                  </button>
                )}
                {pendingReset > 0 && (
                  <button
                    type="button"
                    className="btn btn-warning btn-sm"
                    onClick={() => onNavigateView("coach-accounts")}
                  >
                    <i className="ri-key-2-fill" /> Cek Lupa Password (
                    {pendingReset})
                  </button>
                )}
                {pendingTf > 0 && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={onOpenPaymentVerify}
                  >
                    <i className="ri-secure-payment-fill" /> Cek Bukti TF (
                    {pendingTf})
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Banner Identitas Team & Jadwal Latihan */}
        <div
          className="card"
          style={{
            background: "linear-gradient(135deg, var(--navy-900), var(--navy-700))",
            color: "#fff",
            border: "none",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "16px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoSrc}
                alt="Logo"
                style={{
                  width: "68px",
                  height: "68px",
                  borderRadius: "50%",
                  background: "#fff",
                  padding: "2px",
                  objectFit: "cover",
                }}
              />
              <div>
                <span
                  style={{
                    fontSize: "0.73rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "1px",
                    color: "#93c5fd",
                  }}
                >
                  Sistem Manajemen Pencak Silat Resmi
                </span>
                <h2
                  style={{
                    fontSize: "1.45rem",
                    fontWeight: 800,
                    marginTop: "2px",
                  }}
                >
                  {settings.nama_team || "UKOPSI PANONGAN"}
                </h2>
                <p
                  style={{
                    fontSize: "0.82rem",
                    color: "rgba(255,255,255,0.82)",
                    marginTop: "2px",
                  }}
                >
                  {settings.subjudul}
                </p>
              </div>
            </div>
            <div
              style={{
                background: "rgba(255,255,255,0.12)",
                padding: "12px 16px",
                borderRadius: "12px",
                backdropFilter: "blur(4px)",
              }}
            >
              <div
                style={{
                  fontSize: "0.74rem",
                  color: "#bae6fd",
                  fontWeight: 700,
                }}
              >
                <i className="ri-time-fill" /> JADWAL LATIHAN RUTIN
              </div>
              <div
                style={{
                  fontSize: "0.86rem",
                  fontWeight: 700,
                  marginTop: "3px",
                }}
              >
                {settings.jadwal_latihan}
              </div>
              <div
                style={{
                  fontSize: "0.75rem",
                  color: "#fde68a",
                  marginTop: "4px",
                }}
              >
                Iuran Latihan: <b>Rp 50.000 / Minggu</b> (Hadir 1x tetap dihitung
                penuh)
              </div>
            </div>
          </div>
        </div>

        {/* 4 Kartu Statistik Pastel */}
        <div className="stats-grid">
          <div className="stat-card blue">
            <div className="stat-icon">
              <i className="ri-team-fill" />
            </div>
            <div className="stat-info">
              <span className="label">Total Anggota</span>
              <h3>{totalMem}</h3>
              <a onClick={() => onNavigateView("coach-members")}>
                Lihat semua &rarr;
              </a>
            </div>
          </div>

          <div className="stat-card green">
            <div className="stat-icon">
              <i className="ri-user-follow-fill" />
            </div>
            <div className="stat-info">
              <span className="label">Anggota Aktif</span>
              <h3>{activeMem}</h3>
              <a onClick={() => onNavigateView("coach-members")}>
                Kelola anggota &rarr;
              </a>
            </div>
          </div>

          <div className="stat-card purple">
            <div className="stat-icon">
              <i className="ri-calendar-check-fill" />
            </div>
            <div className="stat-info">
              <span className="label">Persentase Kehadiran</span>
              <h3>{attRate}%</h3>
              <a onClick={() => onNavigateView("coach-attendance")}>
                Input absensi &rarr;
              </a>
            </div>
          </div>

          <div className="stat-card amber">
            <div className="stat-icon">
              <i className="ri-money-dollar-circle-fill" />
            </div>
            <div className="stat-info">
              <span className="label">Kas Latihan Terkumpul</span>
              <h3>{formatRupiah(totalKasLunas)}</h3>
              <a onClick={() => onNavigateView("coach-payments")}>
                Detail pembayaran &rarr;
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Baris Grafik Kehadiran + Ringkasan Kas */}
      <div id="sec-dash-charts" className="grid-2 coach-section-anchor">
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-line-chart-line" /> Grafik Kehadiran Latihan (Per
              Bulan)
            </div>
            <select
              className="form-control"
              style={{
                width: "auto",
                minWidth: "115px",
                padding: "6px 10px",
                fontSize: "0.8rem",
                fontWeight: 700,
              }}
              value={effectiveChartYear}
              onChange={(e) => setChartYear(e.target.value)}
              aria-label="Filter Tahun Grafik Kehadiran"
            >
              {sortedYears.map((y) => (
                <option key={y} value={String(y)}>
                  Tahun {y}
                </option>
              ))}
              <option value="ALL">Semua Tahun</option>
            </select>
          </div>
          <div style={{ height: "260px" }}>
            <canvas ref={attCanvasRef} />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-pie-chart-2-fill" /> Ringkasan Pembayaran Kas
            </div>
          </div>
          <div
            style={{
              height: "210px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <canvas ref={payCanvasRef} />
          </div>
          <div
            style={{
              marginTop: "12px",
              fontSize: "0.82rem",
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "8px",
            }}
          >
            <div
              style={{
                background: "var(--emerald-50)",
                padding: "8px 12px",
                borderRadius: "10px",
                border: "1px solid var(--emerald-100)",
              }}
            >
              <span
                style={{
                  color: "var(--slate-500)",
                  fontSize: "0.74rem",
                  display: "block",
                }}
              >
                Sudah Dibayar (Lunas)
              </span>
              <b style={{ color: "var(--emerald-600)", fontSize: "0.95rem" }}>
                {formatRupiah(totalKasLunas)} ({lunasPays.length} Pertemuan)
              </b>
            </div>
            <div
              style={{
                background: "var(--rose-50)",
                padding: "8px 12px",
                borderRadius: "10px",
                border: "1px solid var(--rose-100)",
              }}
            >
              <span
                style={{
                  color: "var(--slate-500)",
                  fontSize: "0.74rem",
                  display: "block",
                }}
              >
                Belum Dibayar
              </span>
              <b style={{ color: "var(--rose-600)", fontSize: "0.95rem" }}>
                {formatRupiah(totalKasBelum)} ({belumPays.length} Pertemuan)
              </b>
            </div>
          </div>
        </div>
      </div>

      {/* Absensi Terakhir */}
      <div id="sec-dash-recent" className="card coach-section-anchor">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-history-line" /> Absensi Terakhir Anggota
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onNavigateView("coach-attendance")}
          >
            Input / Edit Absensi
          </button>
        </div>
        <div
          className="form-grid"
          style={{
            gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))",
            gap: "12px",
            marginBottom: "14px",
          }}
        >
          <div className="form-group">
            <label className="form-label">Filter Nama Anggota</label>
            <select
              className="form-control"
              value={dashAttMember}
              onChange={(e) => setDashAttMember(e.target.value)}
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
              value={dashAttMinggu}
              onChange={(e) => setDashAttMinggu(e.target.value)}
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
        </div>
        <div className="table-responsive long-list-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Minggu Ke</th>
                <th>Pertemuan</th>
                <th>Nama Anggota</th>
                <th>Kelas</th>
                <th>Status Kehadiran</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {recentAtt.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{ textAlign: "center", color: "var(--slate-400)" }}
                  >
                    Tidak ada data absensi sesuai filter
                  </td>
                </tr>
              ) : (
                recentAtt.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <b>{a.tanggal}</b>
                    </td>
                    <td>
                      <span className="badge badge-purple">
                        {getMingguLabel(a)}
                      </span>
                    </td>
                    <td>
                      <span className="badge badge-info">
                        {getPertemuanLabel(a)}
                      </span>
                    </td>
                    <td>
                      <b>{a.nama}</b>
                    </td>
                    <td>{a.kelas}</td>
                    <td>
                      <span
                        className={`badge ${a.status === "Hadir" ? "badge-success" : "badge-warning"}`}
                      >
                        <i
                          className={
                            a.status === "Hadir"
                              ? "ri-checkbox-circle-fill"
                              : "ri-time-fill"
                          }
                        />{" "}
                        {a.status}
                      </span>
                    </td>
                    <td>{a.keterangan || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
