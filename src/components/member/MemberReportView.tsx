"use client";

import React, { useEffect, useMemo, useState } from "react";
import PaginationBar, { paginateList } from "@/components/PaginationBar";
import { MONTH_NAMES, formatJakartaDateTime } from "@/lib/date";
import type { DataReportRecord, SessionUser } from "@/lib/types";
import type { MemberReportPreset } from "./MemberDashboardView";

interface MemberReportViewProps {
  currentUser: SessionUser;
  dataReports: DataReportRecord[];
  preset?: MemberReportPreset | null;
  onSyncNow: () => Promise<void>;
  onPreviewSubmitReport: (rep: DataReportRecord) => void;
  onToast: (msg: string) => void;
}

export default function MemberReportView({
  currentUser,
  dataReports,
  preset,
  onSyncNow,
  onPreviewSubmitReport,
  onToast,
}: MemberReportViewProps) {
  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  const [kategori, setKategori] = useState("Data Pembayaran Tidak Sesuai");
  const [bulan, setBulan] = useState(curMonth);
  const [tahun, setTahun] = useState(curYear);
  const [minggu, setMinggu] = useState("Minggu 1");
  const [pertemuan, setPertemuan] = useState("Pertemuan 1");
  const [keterangan, setKeterangan] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [syncing, setSyncing] = useState(false);

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = curYear - 2; y <= curYear + 2; y++) arr.push(y);
    return arr;
  }, [curYear]);

  useEffect(() => {
    if (!preset) return;
    if (preset.kategori) setKategori(preset.kategori);
    if (preset.bulan) setBulan(preset.bulan);
    if (preset.tahun) setTahun(preset.tahun);
    if (preset.minggu) setMinggu(preset.minggu);
    if (preset.pertemuan) setPertemuan(preset.pertemuan);
    if (preset.keterangan) setKeterangan(preset.keterangan);
  }, [preset]);

  const myReports = useMemo(
    () =>
      dataReports.filter(
        (r) =>
          (r.idAnggota &&
            String(r.idAnggota).trim() === String(currentUser.id || "").trim()) ||
          (r.namaAnggota &&
            String(r.namaAnggota).toLowerCase().trim() ===
              String(currentUser.nama || "").toLowerCase().trim())
      ),
    [dataReports, currentUser]
  );

  const pg = paginateList(myReports, page, pageSize);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keterangan.trim()) {
      onToast(
        "Silakan tuliskan detail/keterangan ketidaksesuaian data terlebih dahulu."
      );
      return;
    }
    const rep: DataReportRecord = {
      id: "LAP-" + Math.floor(100000 + Math.random() * 900000),
      waktu: formatJakartaDateTime(),
      idAnggota: currentUser.id || "",
      namaAnggota: currentUser.nama,
      kelas: currentUser.kelas || "-",
      noTelp: currentUser.noTelp || "-",
      kategori,
      bulan,
      tahun,
      minggu,
      pertemuan: `${minggu} | ${pertemuan}`,
      keterangan: keterangan.trim(),
      status: "Menunggu Dicek Admin",
      updatedAt: new Date().toISOString(),
    };
    onPreviewSubmitReport(rep);
    setKeterangan("");
  };

  return (
    <section id="view-member-report" className="app-view">
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <i
              className="ri-feedback-fill"
              style={{ color: "var(--rose-600)" }}
            />{" "}
            Laporkan Ketidaksesuaian Data Pembayaran / Latihan ke Admin
          </div>
        </div>

        <div
          style={{
            background: "linear-gradient(135deg,#fffbeb,#fef3c7)",
            border: "1.5px solid #fcd34d",
            padding: "12px 16px",
            borderRadius: "12px",
            marginBottom: "18px",
            fontSize: "0.84rem",
            color: "#78350f",
            lineHeight: 1.6,
          }}
        >
          <b>
            <i className="ri-information-fill" /> Informasi Laporan Anggota:
          </b>
          <br />
          Gunakan formulir ini apabila <b>data pembayaran latihan</b> (misal
          sudah bayar tapi status masih Belum Lunas / belum muncul) atau{" "}
          <b>data kehadiran latihan / absensi</b> (misal hadir latihan tapi
          tertulis Izin / belum diinput) tidak sesuai. Laporan akan langsung
          masuk ke halaman <b>Admin / Pelatih</b> untuk segera diperbaiki.
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ marginBottom: "14px" }}>
            <label className="form-label">
              Pilih Jenis Data yang Tidak Sesuai *
            </label>
            <div className="choice-group">
              {[
                {
                  val: "Data Pembayaran Tidak Sesuai",
                  label: "Data Pembayaran Tidak Sesuai",
                },
                {
                  val: "Data Latihan / Absensi Tidak Sesuai",
                  label: "Data Latihan / Absensi Tidak Sesuai",
                },
                {
                  val: "Data Pembayaran & Latihan Tidak Sesuai",
                  label: "Pembayaran & Latihan Tidak Sesuai",
                },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  className={`choice-btn ${kategori === opt.val ? "active" : ""}`}
                  onClick={() => setKategori(opt.val)}
                >
                  <i className="ri-checkbox-circle-fill check-ind" />{" "}
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Bulan *</label>
              <select
                className="form-control"
                value={bulan}
                onChange={(e) => setBulan(Number(e.target.value))}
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
                value={tahun}
                onChange={(e) => setTahun(Number(e.target.value))}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Minggu Ke *</label>
              <select
                className="form-control"
                value={minggu}
                onChange={(e) => setMinggu(e.target.value)}
              >
                {[
                  "Minggu 1",
                  "Minggu 2",
                  "Minggu 3",
                  "Minggu 4",
                  "Minggu 5",
                  "Semua Minggu",
                ].map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Pertemuan Ke *</label>
              <select
                className="form-control"
                value={pertemuan}
                onChange={(e) => setPertemuan(e.target.value)}
              >
                {[
                  "Pertemuan 1",
                  "Pertemuan 2",
                  "Pertemuan 3",
                  "Pertemuan 4",
                  "Pertemuan 5",
                  "Semua Pertemuan",
                ].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginTop: "6px" }}>
            <label className="form-label">
              Detail / Keterangan Ketidaksesuaian Data *
            </label>
            <textarea
              className="form-control"
              rows={3}
              placeholder="Contoh: Saya sudah membayar Rp 50.000 tunai/transfer pada Pertemuan 1 tapi status masih Belum Lunas / Saya hadir latihan pada Pertemuan 2 tetapi belum masuk di absensi..."
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ marginTop: "12px" }}
          >
            <i className="ri-send-plane-fill" /> Kirim Laporan ke Admin
          </button>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-history-line" /> Riwayat Laporan Ketidaksesuaian
            Saya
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
            <i className="ri-eye-fill" />{" "}
            {syncing ? "Memuat..." : "Tampilkan Status Terbaru"}
          </button>
        </div>
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Waktu Lapor</th>
                <th>Kategori Laporan</th>
                <th>Periode &amp; Pertemuan</th>
                <th>Keterangan</th>
                <th>Status Penanganan Admin</th>
              </tr>
            </thead>
            <tbody>
              {pg.slice.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    style={{ textAlign: "center", color: "var(--slate-400)" }}
                  >
                    Belum ada riwayat laporan ketidaksesuaian yang Anda kirim.
                  </td>
                </tr>
              ) : (
                pg.slice.map((r) => {
                  const isPending = r.status === "Menunggu Dicek Admin";
                  return (
                    <tr key={r.id}>
                      <td>
                        <b>{r.waktu || "-"}</b>
                      </td>
                      <td>
                        <span className="badge badge-info">
                          {r.kategori || "-"}
                        </span>
                      </td>
                      <td>
                        <b>
                          {MONTH_NAMES[(Number(r.bulan) || 1) - 1]}{" "}
                          {r.tahun || ""}
                        </b>{" "}
                        ({r.pertemuan || "-"})
                      </td>
                      <td>{r.keterangan || "-"}</td>
                      <td>
                        <span
                          className={`badge ${
                            isPending ? "badge-warning" : "badge-success"
                          }`}
                        >
                          {r.status || "Menunggu Dicek Admin"}
                        </span>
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
