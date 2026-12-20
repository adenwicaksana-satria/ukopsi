"use client";

import React, { useEffect, useState } from "react";
import { DEFAULT_LOGO_PATH } from "@/lib/date";
import { uploadCompressedImage } from "@/lib/imageCompress";
import type { AppSettings } from "@/lib/types";

interface CoachSettingsViewProps {
  settings: AppSettings;
  onPreviewSaveSettings: (nextSettings: AppSettings) => void;
  onToast: (msg: string) => void;
}

export default function CoachSettingsView({
  settings,
  onPreviewSaveSettings,
  onToast,
}: CoachSettingsViewProps) {
  const [namaTeam, setNamaTeam] = useState(settings.nama_team);
  const [subjudul, setSubjudul] = useState(settings.subjudul);
  const [jadwal, setJadwal] = useState(settings.jadwal_latihan);
  const [cp, setCp] = useState(settings.cp_pelatih);
  const [bca, setBca] = useState(settings.rek_bca);
  const [dana, setDana] = useState(settings.no_dana);
  const [logoUrl, setLogoUrl] = useState(settings.logo_url);
  const [logoPreview, setLogoPreview] = useState(
    settings.logo_url || DEFAULT_LOGO_PATH
  );
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setNamaTeam(settings.nama_team);
    setSubjudul(settings.subjudul);
    setJadwal(settings.jadwal_latihan);
    setCp(settings.cp_pelatih);
    setBca(settings.rek_bca);
    setDana(settings.no_dana);
    setLogoUrl(settings.logo_url);
    setLogoPreview(settings.logo_url || DEFAULT_LOGO_PATH);
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { url, previewUrl } = await uploadCompressedImage(file, "logo");
      setLogoUrl(url);
      setLogoPreview(previewUrl);
      onToast(
        "Logo baru berhasil diunggah! Klik Simpan Pengaturan Team untuk menerapkan."
      );
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal mengunggah logo baru."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onPreviewSaveSettings({
      ...settings,
      nama_team: namaTeam.trim() || "UKOPSI PANONGAN",
      subjudul: subjudul.trim(),
      jadwal_latihan: jadwal.trim(),
      cp_pelatih: cp.trim(),
      rek_bca: bca.trim(),
      no_dana: dana.trim(),
      logo_url: logoUrl || settings.logo_url,
      updated_at: new Date().toISOString(),
    });
  };

  return (
    <section id="view-coach-settings" className="app-view">
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-settings-4-fill" /> Pengaturan Identitas Web &amp;
            Logo Team
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "20px",
              marginBottom: "20px",
              flexWrap: "wrap",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoPreview}
              alt="Preview Logo"
              style={{
                width: "92px",
                height: "92px",
                borderRadius: "50%",
                objectFit: "cover",
                border: "3px solid var(--blue-600)",
                background: "#fff",
              }}
            />
            <div>
              <label className="form-label">Upload / Ganti Logo Team</label>
              <input
                type="file"
                accept="image/*"
                className="form-control"
                style={{ maxWidth: "320px" }}
                disabled={uploading}
                onChange={handleLogoUpload}
              />
              <small
                style={{
                  color: "var(--slate-500)",
                  display: "block",
                  marginTop: "4px",
                }}
              >
                {uploading
                  ? "Mengunggah logo ke cloud..."
                  : "Format JPG/PNG. Otomatis disesuaikan agar cepat dimuat."}
              </small>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Nama Team</label>
              <input
                type="text"
                className="form-control"
                value={namaTeam}
                onChange={(e) => setNamaTeam(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Subjudul Team</label>
              <input
                type="text"
                className="form-control"
                value={subjudul}
                onChange={(e) => setSubjudul(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Jadwal Latihan</label>
              <input
                type="text"
                className="form-control"
                value={jadwal}
                onChange={(e) => setJadwal(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Contact Person (CP) Pelatih</label>
              <input
                type="text"
                className="form-control"
                value={cp}
                onChange={(e) => setCp(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">No. Rekening BCA</label>
              <input
                type="text"
                className="form-control"
                value={bca}
                onChange={(e) => setBca(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">No. DANA</label>
              <input
                type="text"
                className="form-control"
                value={dana}
                onChange={(e) => setDana(e.target.value)}
              />
            </div>
          </div>

          <div style={{ marginTop: "14px" }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={uploading}
            >
              <i className="ri-save-3-fill" /> Simpan Pengaturan Team
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
