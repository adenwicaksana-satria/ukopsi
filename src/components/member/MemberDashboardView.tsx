"use client";

import React, { useState } from "react";
import {
  DEFAULT_LOGO_PATH,
  formatRupiah,
  matchMemberRecord,
} from "@/lib/date";
import type {
  AppSettings,
  AttendanceRecord,
  PaymentRecord,
  SessionUser,
} from "@/lib/types";

export interface MemberReportPreset {
  kategori?: string;
  bulan?: number;
  tahun?: number;
  minggu?: string;
  pertemuan?: string;
  keterangan?: string;
  ts: number;
}

interface MemberDashboardViewProps {
  settings: AppSettings;
  currentUser: SessionUser;
  attendance: AttendanceRecord[];
  payments: PaymentRecord[];
  onNavigateView: (view: string) => void;
  onSyncNow: () => Promise<void>;
  onOpenReportPreset: (preset: Omit<MemberReportPreset, "ts">) => void;
}

export default function MemberDashboardView({
  settings,
  currentUser,
  attendance,
  payments,
  onNavigateView,
  onSyncNow,
  onOpenReportPreset,
}: MemberDashboardViewProps) {
  const [syncing, setSyncing] = useState(false);

  const myAtt = attendance.filter((a) => matchMemberRecord(a, currentUser));
  const myPay = payments.filter((p) => matchMemberRecord(p, currentUser));

  const hadir = myAtt.filter((a) => a.status === "Hadir").length;
  const izin = myAtt.filter((a) => a.status === "Izin").length;
  const sumLunas = myPay
    .filter((p) => p.status === "Lunas")
    .reduce((s, p) => s + Number(p.nominal || 50000), 0);
  const sumBelum = myPay
    .filter((p) => p.status !== "Lunas")
    .reduce((s, p) => s + Number(p.nominal || 50000), 0);

  const logoSrc = settings.logo_url || DEFAULT_LOGO_PATH;
  const avatarSrc = currentUser.foto || logoSrc;

  return (
    <section id="view-member-dashboard" className="app-view">
      {/* Hero Banner Anggota */}
      <div
        className="card"
        style={{
          background: "linear-gradient(135deg, var(--navy-900), var(--blue-600))",
          color: "#fff",
          border: "none",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "18px",
            flexWrap: "wrap",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={logoSrc}
            alt="Logo"
            style={{
              width: "74px",
              height: "74px",
              borderRadius: "50%",
              background: "#fff",
              padding: "3px",
              objectFit: "cover",
            }}
          />
          <div style={{ flex: 1 }}>
            <span
              style={{
                fontSize: "0.75rem",
                fontWeight: 700,
                color: "#bae6fd",
                textTransform: "uppercase",
              }}
            >
              Portal Resmi Anggota Pencak Silat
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
                color: "rgba(255,255,255,0.85)",
              }}
            >
              {settings.subjudul}
            </p>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              background: "rgba(255,255,255,0.14)",
              padding: "12px 16px",
              borderRadius: "14px",
              flexWrap: "wrap",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatarSrc}
              alt="Foto Anggota"
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "50%",
                objectFit: "cover",
                border: "2px solid #fff",
                background: "#fff",
              }}
            />
            <div>
              <div style={{ fontWeight: 800, fontSize: "0.96rem" }}>
                {currentUser.nama}
              </div>
              <div
                style={{
                  fontSize: "0.78rem",
                  color: "#fde68a",
                  fontWeight: 700,
                }}
              >
                Kelas {currentUser.kelas || "-"}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              style={{
                background: "#fff",
                color: "var(--navy-900)",
                fontWeight: 800,
                marginLeft: "6px",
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
              {syncing ? "Memuat..." : "Tampilkan Data Terbaru"}
            </button>
          </div>
        </div>
      </div>

      {/* Info Jadwal, CP Pelatih, BCA & DANA */}
      <div className="grid-equal" style={{ marginBottom: "20px" }}>
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div className="card-title">
              <i className="ri-calendar-event-fill" /> Jadwal Latihan &amp;
              Kontak Pelatih
            </div>
          </div>
          <div style={{ fontSize: "0.88rem", lineHeight: 1.7 }}>
            <p>
              <b>
                <i
                  className="ri-time-line"
                  style={{ color: "var(--blue-600)" }}
                />{" "}
                Jadwal Latihan:
              </b>
              <br />
              <span>{settings.jadwal_latihan}</span>
            </p>
            <p style={{ marginTop: "10px" }}>
              <b>
                <i
                  className="ri-whatsapp-fill"
                  style={{ color: "var(--emerald-600)" }}
                />{" "}
                CP Pelatih &amp; Nomor Pelatih:
              </b>
              <br />
              <span
                style={{
                  fontWeight: 800,
                  color: "var(--navy-900)",
                  fontSize: "0.95rem",
                }}
              >
                {settings.cp_pelatih}
              </span>
            </p>
          </div>
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div className="card-title">
              <i className="ri-bank-card-2-fill" /> Rekening Pembayaran Latihan
              (Rp 50.000 / Minggu)
            </div>
          </div>
          <div style={{ fontSize: "0.88rem", lineHeight: 1.7 }}>
            <div
              style={{
                background: "var(--blue-50)",
                padding: "10px 14px",
                borderRadius: "10px",
                marginBottom: "8px",
                border: "1px solid #bfdbfe",
              }}
            >
              <b>Bank BCA:</b>{" "}
              <span style={{ fontWeight: 800, color: "var(--navy-900)" }}>
                {settings.rek_bca}
              </span>
            </div>
            <div
              style={{
                background: "var(--emerald-50)",
                padding: "10px 14px",
                borderRadius: "10px",
                border: "1px solid #a7f3d0",
              }}
            >
              <b>DANA:</b>{" "}
              <span style={{ fontWeight: 800, color: "#065f46" }}>
                {settings.no_dana}
              </span>{" "}
              (a.n. Aden Satria)
            </div>
          </div>
        </div>
      </div>

      {/* 4 Kartu Statistik Anggota */}
      <div className="stats-grid">
        <div className="stat-card blue">
          <div className="stat-icon">
            <i className="ri-calendar-check-fill" />
          </div>
          <div className="stat-info">
            <span className="label">Total Kehadiran Saya</span>
            <h3>{hadir}</h3>
            <a onClick={() => onNavigateView("member-attendance")}>
              Lihat absensi &rarr;
            </a>
          </div>
        </div>
        <div className="stat-card purple">
          <div className="stat-icon">
            <i className="ri-information-fill" />
          </div>
          <div className="stat-info">
            <span className="label">Total Izin</span>
            <h3>{izin}</h3>
            <a onClick={() => onNavigateView("member-attendance")}>
              Cetak rekap &rarr;
            </a>
          </div>
        </div>
        <div className="stat-card green">
          <div className="stat-icon">
            <i className="ri-checkbox-circle-fill" />
          </div>
          <div className="stat-info">
            <span className="label">Sudah Dibayar (Lunas)</span>
            <h3>{formatRupiah(sumLunas)}</h3>
            <a onClick={() => onNavigateView("member-payments")}>
              Cek pembayaran &rarr;
            </a>
          </div>
        </div>
        <div className="stat-card amber">
          <div className="stat-icon">
            <i className="ri-error-warning-fill" />
          </div>
          <div className="stat-info">
            <span className="label">Belum Dibayar</span>
            <h3>{formatRupiah(sumBelum)}</h3>
            <a onClick={() => onNavigateView("member-transfer")}>
              Upload bukti TF &rarr;
            </a>
          </div>
        </div>
      </div>

      {/* Kotak Cepat Lapor Ketidaksesuaian */}
      <div
        className="card"
        style={{
          background: "linear-gradient(135deg,#fffbeb,#fef3c7)",
          border: "1.5px solid #fcd34d",
          marginTop: "4px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "14px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                background: "#f59e0b",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.35rem",
                flexShrink: 0,
              }}
            >
              <i className="ri-feedback-fill" />
            </div>
            <div>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: "0.94rem",
                  color: "#78350f",
                }}
              >
                Ada Data Pembayaran atau Kehadiran Latihan yang Tidak Sesuai?
              </div>
              <div
                style={{
                  fontSize: "0.82rem",
                  color: "#92400e",
                  marginTop: "2px",
                }}
              >
                Silakan laporkan langsung ke Admin/Pelatih agar segera dicek dan
                diperbaiki sesuai data yang sebenarnya.
              </div>
            </div>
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
              <i className="ri-wallet-3-fill" /> Lapor Data Pembayaran Tidak
              Sesuai
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() =>
                onOpenReportPreset({
                  kategori: "Data Latihan / Absensi Tidak Sesuai",
                })
              }
            >
              <i className="ri-calendar-check-fill" /> Lapor Data Latihan /
              Absensi Tidak Sesuai
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
