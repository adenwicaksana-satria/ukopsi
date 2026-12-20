"use client";

import React, { useEffect, useState } from "react";
import { DEFAULT_LOGO_PATH } from "@/lib/date";
import { uploadCompressedImage } from "@/lib/imageCompress";
import type { AppSettings, SessionUser } from "@/lib/types";

interface MemberAccountViewProps {
  settings: AppSettings;
  currentUser: SessionUser;
  onPreviewSaveAccount: (payload: {
    noTelp: string;
    username: string;
    password: string;
    foto: string;
  }) => void;
  onToast: (msg: string) => void;
}

export default function MemberAccountView({
  settings,
  currentUser,
  onPreviewSaveAccount,
  onToast,
}: MemberAccountViewProps) {
  const [noTelp, setNoTelp] = useState(currentUser.noTelp || "");
  const [username, setUsername] = useState(currentUser.username || "");
  const [password, setPassword] = useState(currentUser.password || "");
  const [fotoUrl, setFotoUrl] = useState(currentUser.foto || "");
  const [photoPreview, setPhotoPreview] = useState(
    currentUser.foto || settings.logo_url || DEFAULT_LOGO_PATH
  );
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setNoTelp(currentUser.noTelp || "");
    setUsername(currentUser.username || "");
    setPassword(currentUser.password || "");
    setFotoUrl(currentUser.foto || "");
    setPhotoPreview(currentUser.foto || settings.logo_url || DEFAULT_LOGO_PATH);
  }, [currentUser, settings.logo_url]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { url, previewUrl } = await uploadCompressedImage(file, "members");
      setFotoUrl(url);
      setPhotoPreview(previewUrl);
      onToast(
        "Foto profil siap disimpan! Klik Simpan Perubahan Akun & Foto."
      );
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal mengunggah foto profil."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onPreviewSaveAccount({
      noTelp: noTelp.trim(),
      username: username.trim(),
      password: password.trim(),
      foto: fotoUrl || currentUser.foto || "",
    });
  };

  return (
    <section id="view-member-account" className="app-view">
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-user-settings-fill" /> Pengaturan Akun Saya &amp;
            Foto Profil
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
              src={photoPreview}
              alt="Foto Profil"
              style={{
                width: "94px",
                height: "94px",
                borderRadius: "50%",
                objectFit: "cover",
                border: "3px solid var(--blue-600)",
                background: "#fff",
              }}
            />
            <div>
              <label className="form-label">
                Tambahkan / Ganti Foto Profil Anggota
              </label>
              <input
                type="file"
                accept="image/*"
                className="form-control"
                style={{ maxWidth: "320px" }}
                disabled={uploading}
                onChange={handlePhotoUpload}
              />
              <small
                style={{
                  color: "var(--slate-500)",
                  display: "block",
                  marginTop: "4px",
                }}
              >
                {uploading
                  ? "Mengunggah foto profil ke cloud..."
                  : "Foto akan tampil di dashboard anggota dan data pelatih."}
              </small>
            </div>
          </div>

          <div className="form-grid">
            <div className="form-group">
              <label className="form-label">Nama Lengkap</label>
              <input
                type="text"
                className="form-control"
                value={currentUser.nama}
                readOnly
                style={{ background: "var(--slate-100)" }}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Kelas</label>
              <input
                type="text"
                className="form-control"
                value={currentUser.kelas || "-"}
                readOnly
                style={{ background: "var(--slate-100)" }}
              />
            </div>
            <div className="form-group">
              <label className="form-label">No. Telepon / WA</label>
              <input
                type="text"
                className="form-control"
                value={noTelp}
                onChange={(e) => setNoTelp(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Username Login Baru *</label>
              <input
                type="text"
                className="form-control"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Password Login Baru *</label>
              <input
                type="text"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ marginTop: "12px" }}
            disabled={uploading}
          >
            <i className="ri-save-3-fill" /> Simpan Perubahan Akun &amp; Foto
          </button>
        </form>
      </div>
    </section>
  );
}
