"use client";

import React, { useState } from "react";
import { loginAction } from "@/actions/auth";
import { DEFAULT_LOGO_PATH } from "@/lib/date";
import type { AppSettings, BootstrapPayload, SessionUser } from "@/lib/types";

interface LoginScreenProps {
  settings: AppSettings;
  initialTab?: "pelatih" | "anggota" | "register";
  onBackToWelcome?: () => void;
  onLoginSuccess: (user: SessionUser, bootstrap: BootstrapPayload) => void;
  onOpenForgot: () => void;
  onPreviewRegister: (draft: {
    nama: string;
    noTelp: string;
    kelas: string;
    username: string;
    password: string;
  }) => void;
  onShowPendingModal: (info: {
    nama: string;
    kelas: string;
    username: string;
    noTelp?: string;
  }) => void;
  pendingBannerHtml: string;
  onClearPendingBanner: () => void;
  showToast: (msg: string) => void;
  onToggleFullscreen: () => void;
}

export default function LoginScreen({
  settings,
  initialTab = "pelatih",
  onBackToWelcome,
  onLoginSuccess,
  onOpenForgot,
  onPreviewRegister,
  onShowPendingModal,
  pendingBannerHtml,
  onClearPendingBanner,
  showToast,
  onToggleFullscreen,
}: LoginScreenProps) {
  const [roleTab, setRoleTab] = useState<"pelatih" | "anggota" | "register">(
    initialTab
  );
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loginOk, setLoginOk] = useState(false);

  // Registrasi state
  const [regNama, setRegNama] = useState("");
  const [regTelp, setRegTelp] = useState("");
  const [regKelas, setRegKelas] = useState("SD");
  const [regUser, setRegUser] = useState("");
  const [regPass, setRegPass] = useState("");
  const [showRegPass, setShowRegPass] = useState(false);

  // Auth feedback banner
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    title: string;
    msg: string;
  } | null>(null);
  const [shaking, setShaking] = useState(false);

  const logo = settings.logo_url || DEFAULT_LOGO_PATH;

  const triggerFeedback = (
    type: "success" | "warning" | "error",
    title: string,
    msg: string,
    doShake = false
  ) => {
    setFeedback({ type, title, msg });
    if (doShake) {
      setShaking(false);
      setTimeout(() => setShaking(true), 10);
      setTimeout(() => setShaking(false), 450);
    }
  };

  const switchRole = (next: "pelatih" | "anggota" | "register") => {
    setRoleTab(next);
    setFeedback(null);
    setShowPass(false);
    setShowRegPass(false);
    if (next !== "anggota") onClearPendingBanner();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || roleTab === "register") return;
    setFeedback(null);

    const u = username.trim();
    const p = password.trim();
    if (!u || !p) {
      triggerFeedback(
        "error",
        "Data Login Belum Lengkap",
        "Silakan masukkan Username dan Password terlebih dahulu.",
        true
      );
      return;
    }

    setLoading(true);
    try {
      const res = await loginAction({ role: roleTab, username: u, password: p });
      if (res.ok && res.user && res.bootstrap) {
        setLoginOk(true);
        triggerFeedback(
          "success",
          roleTab === "pelatih"
            ? "Login Pelatih Berhasil!"
            : "Login Anggota Berhasil!",
          `Selamat datang, ${res.user.nama}. Membuka dashboard...`
        );
        showToast(
          roleTab === "pelatih"
            ? "Login Pelatih berhasil!"
            : "Login Anggota berhasil!"
        );
        setTimeout(() => {
          setLoading(false);
          setLoginOk(false);
          setPassword("");
          onLoginSuccess(res.user!, res.bootstrap!);
        }, 420);
        return;
      }

      setLoading(false);
      if (res.status === "PENDING_ACC" && res.member) {
        triggerFeedback(
          "warning",
          "Akun Menunggu ACC Admin",
          `Akun atas nama ${res.member.nama} sudah terdaftar, namun belum diaktifkan (ACC) oleh Pelatih / Admin.`
        );
        onShowPendingModal({
          nama: res.member.nama,
          kelas: res.member.kelas,
          username: res.member.username,
        });
      } else if (res.status === "INACTIVE") {
        triggerFeedback(
          "error",
          "Akun Tidak Aktif",
          "Akun Anda saat ini berstatus Tidak Aktif. Silakan hubungi Admin / Pelatih.",
          true
        );
        showToast("Akun anggota berstatus Tidak Aktif.");
      } else {
        triggerFeedback(
          "error",
          roleTab === "pelatih" ? "Login Pelatih Gagal" : "Login Anggota Gagal",
          roleTab === "pelatih"
            ? "Username atau Password Pelatih / Admin tidak sesuai. Periksa kembali penulisan huruf besar/kecil."
            : "Username atau Password Anggota salah. Jika belum punya akun silakan klik Registrasi atau Lupa Password.",
          true
        );
        showToast("Login gagal: Username atau Password salah.");
      }
    } catch {
      setLoading(false);
      triggerFeedback(
        "error",
        "Gagal Terhubung",
        "Terjadi gangguan koneksi ke server. Silakan coba lagi.",
        true
      );
    }
  };

  const handleRegSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !regNama.trim() ||
      !regTelp.trim() ||
      !regUser.trim() ||
      !regPass.trim()
    ) {
      triggerFeedback(
        "error",
        "Data Registrasi Belum Lengkap",
        "Mohon lengkapi Nama Lengkap, No. Telp, Kelas, Username, dan Password terlebih dahulu.",
        true
      );
      return;
    }
    setFeedback(null);
    onPreviewRegister({
      nama: regNama.trim(),
      noTelp: regTelp.trim(),
      kelas: regKelas,
      username: regUser.trim(),
      password: regPass.trim(),
    });
  };

  return (
    <section id="login-screen">
      <div className={`login-card${shaking ? " shake" : ""}`}>
        <div className={`login-header${onBackToWelcome ? " has-back" : ""}`}>
          {onBackToWelcome && (
            <button
              type="button"
              id="auth-back-welcome-btn"
              className="auth-back-btn"
              onClick={onBackToWelcome}
              aria-label="Kembali ke halaman awal"
            >
              <i className="ri-arrow-left-line" /> Kembali
            </button>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            id="login-logo-img"
            className="login-logo"
            src={logo}
            alt="Logo UKOPSI"
          />
          <h1 id="login-team-name">{settings.nama_team || "UKOPSI PANONGAN"}</h1>
          <p id="login-team-sub">{settings.subjudul || ""}</p>
        </div>

        {/* Pilihan 3 Tab Utama */}
        <div className="role-tabs">
          <button
            type="button"
            className={`role-tab${roleTab === "pelatih" ? " active" : ""}`}
            id="tab-role-pelatih"
            onClick={() => switchRole("pelatih")}
          >
            <i className="ri-shield-user-fill" /> <span>Login Pelatih</span>
          </button>
          <button
            type="button"
            className={`role-tab${roleTab === "anggota" ? " active" : ""}`}
            id="tab-role-anggota"
            onClick={() => switchRole("anggota")}
          >
            <i className="ri-team-fill" /> <span>Login Anggota</span>
          </button>
          <button
            type="button"
            className={`role-tab${roleTab === "register" ? " active" : ""}`}
            id="tab-role-register"
            onClick={() => switchRole("register")}
          >
            <i className="ri-user-add-fill" /> <span>Registrasi</span>
          </button>
        </div>

        <div className="login-body">
          {feedback && (
            <div
              id="auth-feedback-banner"
              className={`auth-feedback-banner show ${feedback.type}`}
              role="alert"
              aria-live="polite"
            >
              <div className="afb-icon">
                <i
                  className={
                    feedback.type === "success"
                      ? "ri-checkbox-circle-fill"
                      : feedback.type === "warning"
                        ? "ri-time-fill"
                        : "ri-error-warning-fill"
                  }
                />
              </div>
              <div>
                <div className="afb-title">{feedback.title}</div>
                <div className="afb-msg">{feedback.msg}</div>
              </div>
            </div>
          )}

          {pendingBannerHtml && roleTab === "anggota" && (
            <div
              id="reg-pending-banner"
              style={{
                background: "var(--emerald-50)",
                border: "1.5px solid #34d399",
                color: "#065f46",
                padding: "12px 14px",
                borderRadius: "12px",
                marginBottom: "14px",
                fontSize: "0.81rem",
                lineHeight: 1.55,
                fontWeight: 600,
              }}
            >
              <i
                className="ri-checkbox-circle-fill"
                style={{ fontSize: "1rem", verticalAlign: "middle" }}
              />{" "}
              {pendingBannerHtml}
            </div>
          )}

          {roleTab !== "register" ? (
            <form id="login-form" onSubmit={handleLoginSubmit}>
              <div
                id="login-role-banner"
                style={{
                  background: "var(--blue-50)",
                  border: "1px solid #bfdbfe",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  marginBottom: "14px",
                  fontSize: "0.79rem",
                  color: "var(--navy-800)",
                  fontWeight: 600,
                }}
              >
                {roleTab === "pelatih" ? (
                  <>
                    <i className="ri-shield-user-fill" /> Masuk sebagai{" "}
                    <b>Pelatih / Admin</b> untuk mengelola absensi, anggota, &amp;
                    pembayaran.
                  </>
                ) : (
                  <>
                    <i className="ri-team-fill" /> Masuk sebagai{" "}
                    <b>Anggota UKOPSI PANONGAN</b> untuk melihat absensi, cek
                    pembayaran, &amp; upload bukti TF.
                  </>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Username</label>
                <input
                  type="text"
                  id="login-username"
                  className="form-control"
                  placeholder="Masukkan username..."
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setFeedback(null);
                  }}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <div className="password-field-wrap">
                  <input
                    type={showPass ? "text" : "password"}
                    id="login-password"
                    className="form-control"
                    placeholder="Masukkan password..."
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFeedback(null);
                    }}
                  />
                  <button
                    type="button"
                    className={`password-toggle-btn${showPass ? " visible" : ""}`}
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Lihat atau tutup password"
                    title={showPass ? "Sembunyikan Password" : "Lihat Password"}
                  >
                    <i className={showPass ? "ri-eye-line" : "ri-eye-off-line"} />
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", gap: "8px", marginTop: "4px" }}>
                <button
                  type="submit"
                  id="login-submit-btn"
                  disabled={loading}
                  className={`btn btn-primary${loginOk ? " btn-saved-ok" : ""}${loading ? " is-loading" : ""}`}
                  style={{ flex: 1, padding: "12px", fontSize: "0.95rem" }}
                >
                  {loginOk ? (
                    <>
                      <i className="ri-checkbox-circle-fill" /> Login Berhasil!
                    </>
                  ) : loading ? (
                    <>
                      <i className="ri-loader-4-line spin-icon" /> Memeriksa...
                    </>
                  ) : (
                    <>
                      <i className="ri-login-circle-line" /> Masuk ke Sistem
                    </>
                  )}
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{
                    justifyContent: "center",
                    borderColor: "#cbd5e1",
                    color: "var(--navy-800)",
                  }}
                  onClick={onToggleFullscreen}
                  title="Layar Penuh"
                >
                  <i className="ri-fullscreen-fill" />
                </button>
              </div>
            </form>
          ) : (
            <form id="member-register-form" onSubmit={handleRegSubmit}>
              <div
                style={{
                  background: "linear-gradient(135deg,#eff6ff,#dbeafe)",
                  border: "1px solid #93c5fd",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  marginBottom: "12px",
                  fontSize: "0.79rem",
                  color: "var(--navy-900)",
                  fontWeight: 700,
                }}
              >
                <i
                  className="ri-user-add-fill"
                  style={{ color: "var(--blue-600)" }}
                />{" "}
                <b>Registrasi Akun Anggota Baru</b>
                <br />
                <span style={{ fontWeight: 500, color: "var(--slate-700)" }}>
                  Isi data lengkap di bawah ini. Setelah akun dibuat, tunggu Admin
                  memberi akses (ACC) baru bisa login.
                </span>
              </div>

              <div className="form-group" style={{ marginBottom: "11px" }}>
                <label className="form-label">Nama Lengkap *</label>
                <input
                  type="text"
                  id="reg-nama"
                  className="form-control"
                  placeholder="Masukkan nama lengkap anggota..."
                  required
                  value={regNama}
                  onChange={(e) => setRegNama(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: "11px" }}>
                <label className="form-label">No. Telp / WhatsApp *</label>
                <input
                  type="text"
                  id="reg-telp"
                  className="form-control"
                  placeholder="Contoh: 081234567890"
                  required
                  value={regTelp}
                  onChange={(e) => setRegTelp(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: "11px" }}>
                <label className="form-label">Kelas (Pilih salah satu) *</label>
                <div
                  className="choice-group"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "7px",
                  }}
                >
                  {["SD", "SMP", "SMK", "DEWASA/KULIAH"].map((k) => (
                    <button
                      key={k}
                      type="button"
                      className={`choice-btn${regKelas === k ? " active" : ""}`}
                      style={{
                        justifyContent: "center",
                        padding: "8px 10px",
                        fontSize: "0.78rem",
                      }}
                      onClick={() => setRegKelas(k)}
                    >
                      <i className="ri-checkbox-circle-fill check-ind" />{" "}
                      {k === "DEWASA/KULIAH" ? "DEWASA / KULIAH" : k}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: "11px" }}>
                <label className="form-label">Buat Username Anggota *</label>
                <input
                  type="text"
                  id="reg-username"
                  className="form-control"
                  placeholder="Buat username untuk login..."
                  required
                  autoComplete="off"
                  value={regUser}
                  onChange={(e) => {
                    setRegUser(e.target.value);
                    setFeedback(null);
                  }}
                />
              </div>

              <div className="form-group" style={{ marginBottom: "12px" }}>
                <label className="form-label">Password Login Anggota *</label>
                <div className="password-field-wrap">
                  <input
                    type={showRegPass ? "text" : "password"}
                    id="reg-password"
                    className="form-control"
                    placeholder="Buat password untuk login..."
                    required
                    autoComplete="off"
                    value={regPass}
                    onChange={(e) => {
                      setRegPass(e.target.value);
                      setFeedback(null);
                    }}
                  />
                  <button
                    type="button"
                    className={`password-toggle-btn${showRegPass ? " visible" : ""}`}
                    onClick={() => setShowRegPass((v) => !v)}
                    aria-label="Lihat atau tutup password registrasi"
                  >
                    <i
                      className={showRegPass ? "ri-eye-line" : "ri-eye-off-line"}
                    />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-success"
                style={{
                  width: "100%",
                  padding: "12px",
                  fontSize: "0.95rem",
                  justifyContent: "center",
                }}
              >
                <i className="ri-user-add-fill" /> Buat Akun
              </button>

              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{
                  width: "100%",
                  marginTop: "8px",
                  justifyContent: "center",
                }}
                onClick={() => switchRole("anggota")}
              >
                <i className="ri-arrow-left-line" /> Sudah Punya Akun? Kembali ke
                Login Anggota
              </button>
            </form>
          )}

          {roleTab === "anggota" && (
            <div
              id="forgot-pw-box"
              style={{
                marginTop: "14px",
                paddingTop: "14px",
                borderTop: "1px dashed var(--slate-200)",
                textAlign: "center",
              }}
            >
              <div
                style={{
                  background: "var(--emerald-50)",
                  border: "1px solid #a7f3d0",
                  borderRadius: "10px",
                  padding: "10px 12px",
                  marginBottom: "12px",
                }}
              >
                <p
                  style={{
                    fontSize: "0.79rem",
                    color: "#065f46",
                    fontWeight: 700,
                    marginBottom: "7px",
                  }}
                >
                  Anggota Baru Belum Punya Akun?
                </p>
                <button
                  type="button"
                  className="btn btn-success btn-sm"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={() => switchRole("register")}
                >
                  <i className="ri-user-add-fill" /> Registrasi / Buat Akun
                  Anggota Baru
                </button>
              </div>
              <p
                style={{
                  fontSize: "0.79rem",
                  color: "var(--slate-600)",
                  marginBottom: "8px",
                }}
              >
                Lupa Username atau Password Anggota?
              </p>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={onOpenForgot}
              >
                <i className="ri-key-2-line" /> Lupa Username / Password
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
