"use client";

import React, { useMemo, useRef, useState } from "react";
import PaginationBar, { paginateList } from "@/components/PaginationBar";
import {
  MONTH_NAMES,
  escapeHtml,
  formatJakartaDate,
  formatRupiah,
  isTransferVerifiedStatus,
  matchMemberRecord,
} from "@/lib/date";
import { uploadCompressedImage } from "@/lib/imageCompress";
import type { AppSettings, SessionUser, TransferRecord } from "@/lib/types";

interface MemberTransferViewProps {
  settings: AppSettings;
  currentUser: SessionUser;
  transfers: TransferRecord[];
  onSyncNow: () => Promise<void>;
  onPreviewSubmitTransfer: (payload: TransferRecord) => void;
  onLoadTransferImage: (tfId: string) => Promise<string | null>;
  onToast: (msg: string) => void;
}

export default function MemberTransferView({
  settings,
  currentUser,
  transfers,
  onSyncNow,
  onPreviewSubmitTransfer,
  onLoadTransferImage,
  onToast,
}: MemberTransferViewProps) {
  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  const [month, setMonth] = useState(curMonth);
  const [year, setYear] = useState(curYear);
  const [metode, setMetode] = useState("BCA - ADEN SATRIA");
  const [catatan, setCatatan] = useState("");
  const [uploadedUrl, setUploadedUrl] = useState("");
  const [previewSrc, setPreviewSrc] = useState("");
  const [uploading, setUploading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [syncing, setSyncing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = curYear - 2; y <= curYear + 2; y++) arr.push(y);
    return arr;
  }, [curYear]);

  const myTfs = useMemo(
    () => transfers.filter((t) => matchMemberRecord(t, currentUser)),
    [transfers, currentUser]
  );
  const pg = paginateList(myTfs, page, pageSize);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { url, previewUrl } = await uploadCompressedImage(
        file,
        "transfers"
      );
      setUploadedUrl(url);
      setPreviewSrc(previewUrl);
      onToast("Foto bukti transfer siap dikirim!");
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : "Gagal mengunggah foto bukti transfer."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadedUrl) {
      onToast("Silakan pilih foto/screenshot bukti transfer terlebih dahulu!");
      return;
    }
    const payload: TransferRecord = {
      id: "TF-" + Math.floor(100000 + Math.random() * 900000),
      tanggalUpload: formatJakartaDate(),
      idAnggota: currentUser.id || "",
      nama: currentUser.nama,
      kelas: currentUser.kelas || "-",
      bulan: month,
      tahun: year,
      pertemuan: "-",
      nominal: 50000,
      metode,
      catatan: catatan.trim(),
      buktiBase64: uploadedUrl,
      hasBukti: true,
      statusVerifikasi: "Menunggu Konfirmasi",
      updatedAt: new Date().toISOString(),
    };
    onPreviewSubmitTransfer(payload);
    setUploadedUrl("");
    setPreviewSrc("");
    setCatatan("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const openPreviewTab = async (t: TransferRecord) => {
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
    if (!w) return;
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

  return (
    <section id="view-member-transfer" className="app-view">
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-upload-cloud-2-fill" /> Kirim Bukti Transfer
            Pembayaran ke Admin / Pelatih
          </div>
        </div>

        <div
          style={{
            background: "var(--blue-50)",
            border: "1px solid #bfdbfe",
            padding: "12px 16px",
            borderRadius: "12px",
            marginBottom: "16px",
            fontSize: "0.84rem",
          }}
        >
          Silakan transfer iuran latihan (<b>Rp 50.000 / minggu</b>) ke{" "}
          <b>BCA: {settings.rek_bca}</b> atau{" "}
          <b>DANA: {settings.no_dana}</b>, lalu unggah foto bukti transfer di
          bawah ini.
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Untuk Bulan *</label>
              <select
                className="form-control"
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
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
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Metode Transfer *</label>
              <select
                className="form-control"
                value={metode}
                onChange={(e) => setMetode(e.target.value)}
              >
                <option value="BCA - ADEN SATRIA">
                  Bank BCA ({settings.rek_bca})
                </option>
                <option value="DANA - 085216439758">
                  DANA ({settings.no_dana})
                </option>
              </select>
            </div>
          </div>

          <div className="grid-equal">
            <div className="form-group">
              <label className="form-label">
                Upload Foto / Screenshot Bukti Transfer *
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="form-control"
                disabled={uploading}
                onChange={handleFileChange}
                required={!uploadedUrl}
              />
              {uploading && (
                <small style={{ color: "var(--blue-600)", fontWeight: 700 }}>
                  Mengunggah foto bukti transfer...
                </small>
              )}
              {previewSrc && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewSrc}
                  alt="Preview"
                  style={{
                    marginTop: "10px",
                    maxHeight: "160px",
                    borderRadius: "10px",
                    border: "1px solid var(--slate-300)",
                  }}
                />
              )}
            </div>
            <div className="form-group">
              <label className="form-label">Catatan Tambahan</label>
              <input
                type="text"
                className="form-control"
                placeholder="Contoh: Transfer a.n. Budi untuk iuran bulan ini"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ marginTop: "10px" }}
            disabled={uploading || !uploadedUrl}
          >
            <i className="ri-send-plane-fill" /> Kirim Bukti Transfer ke Pelatih
          </button>
        </form>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-history-line" /> Riwayat Bukti Transfer Saya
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
                <th>Tanggal Upload</th>
                <th>Periode (Bulan &amp; Tahun)</th>
                <th>Metode</th>
                <th>Nominal</th>
                <th>Bukti</th>
                <th>Status Verifikasi Pelatih</th>
              </tr>
            </thead>
            <tbody>
              {pg.slice.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{ textAlign: "center", color: "var(--slate-400)" }}
                  >
                    Belum ada riwayat upload bukti transfer
                  </td>
                </tr>
              ) : (
                pg.slice.map((t) => (
                  <tr key={t.id}>
                    <td>{t.tanggalUpload}</td>
                    <td>
                      <b>
                        {MONTH_NAMES[(t.bulan || 1) - 1]} {t.tahun}
                      </b>
                    </td>
                    <td>{t.metode}</td>
                    <td>
                      <b>{formatRupiah(t.nominal)}</b>
                    </td>
                    <td>
                      {t.buktiBase64 ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={t.buktiBase64}
                          loading="lazy"
                          alt="Bukti TF"
                          style={{
                            width: "48px",
                            height: "48px",
                            objectFit: "cover",
                            borderRadius: "8px",
                            cursor: "pointer",
                          }}
                          onClick={() => openPreviewTab(t)}
                        />
                      ) : t.hasBukti ? (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => openPreviewTab(t)}
                        >
                          <i className="ri-image-line" /> Lihat
                        </button>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          isTransferVerifiedStatus(t.statusVerifikasi)
                            ? "badge-success"
                            : "badge-warning"
                        }`}
                      >
                        {t.statusVerifikasi}
                      </span>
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
