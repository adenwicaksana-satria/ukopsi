"use client";

import React from "react";
import { DEFAULT_LOGO_PATH } from "@/lib/date";
import type { AppSettings } from "@/lib/types";

interface WelcomeScreenProps {
  settings: AppSettings;
  onGoLogin: () => void;
  onGoRegister: () => void;
}

const WHATSAPP_URL =
  "https://wa.me/6285216439758?text=Halo%20Coach%20ADEN%2C%20saya%20ingin%20bertanya%20seputar%20pendaftaran%20dan%20kegiatan%20UKOPSI%20PANONGAN.";

export default function WelcomeScreen({
  settings,
  onGoLogin,
  onGoRegister,
}: WelcomeScreenProps) {
  const logo = settings.logo_url || DEFAULT_LOGO_PATH;
  const teamName = settings.nama_team || "UKOPSI PANONGAN";
  const teamSub =
    settings.subjudul ||
    "UNIT KEGIATAN OLAHRAGA PENCAK SILAT - KABUPATEN TANGERANG";

  return (
    <section
      id="login-screen"
      className="welcome-screen"
      aria-label="Halaman Awal UKOPSI PANONGAN"
    >
      <div className="login-card welcome-card">
        {/* 2. Header Card */}
        <div className="login-header welcome-header">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="login-logo welcome-logo"
            src={logo}
            alt={`Logo ${teamName}`}
          />
          <h1>{teamName}</h1>
          <p>{teamSub}</p>
        </div>

        <div className="welcome-body">
          {/* 3. Bagian Sambutan */}
          <div className="welcome-intro">
            <h2 className="welcome-title">
              <span className="welcome-title-top">SELAMAT DATANG DI</span>
              <span className="welcome-title-brand">
                UKOPSI PANONGAN
                <svg
                  className="welcome-sparkle"
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  aria-hidden="true"
                >
                  <path
                    fill="#facc15"
                    d="M11 2l1.6 5.4L18 9l-5.4 1.6L11 16l-1.6-5.4L4 9l5.4-1.6L11 2z"
                  />
                  <path
                    fill="#fde047"
                    d="M18.5 13l.9 2.6L22 16.5l-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6z"
                  />
                </svg>
              </span>
            </h2>
            <p className="welcome-subtitle">Silakan Pilih untuk Melanjutkan:</p>
          </div>

          {/* 4. Kotak Opsi 1 — Sudah Punya Akun */}
          <div className="welcome-option-box">
            <div className="welcome-option-eyebrow">SUDAH PUNYA AKUN?</div>
            <p className="welcome-option-desc">
              Sudah terdaftar sebagai Pelatih, Anggota, atau Admin?
            </p>
            <button
              type="button"
              id="welcome-btn-login"
              className="btn welcome-btn-navy"
              onClick={onGoLogin}
            >
              <i className="ri-login-box-line" />
              <span>Masuk ke Halaman Login</span>
            </button>
            <div className="welcome-btn-caption">
              Akses absensi, data anggota, &amp; status pembayaran
            </div>
          </div>

          {/* 5. Pemisah */}
          <div className="welcome-divider" role="separator">
            <span>ATAU</span>
          </div>

          {/* 6. Kotak Opsi 2 — Belum Punya Akun */}
          <div className="welcome-option-box">
            <div className="welcome-option-eyebrow">BELUM PUNYA AKUN?</div>
            <p className="welcome-option-desc">
              Baru ingin bergabung atau ingin bertanya terlebih dahulu?
            </p>

            <div className="welcome-info-box">
              <span className="welcome-info-ico" aria-hidden="true">
                <i className="ri-lightbulb-fill" />
              </span>
              <span>
                Ada pertanyaan? Hubungi admin via WhatsApp atau langsung daftar
                di bawah.
              </span>
            </div>

            <div className="welcome-btn-stack">
              {/* Tombol 1 — Registrasi Akun Baru */}
              <button
                type="button"
                id="welcome-btn-register"
                className="btn welcome-btn-navy welcome-btn-multiline"
                onClick={onGoRegister}
              >
                <i className="ri-file-edit-fill welcome-btn-ico" />
                <span className="welcome-btn-text">
                  <span className="welcome-btn-main">Registrasi Akun Baru</span>
                  <span className="welcome-btn-sub">
                    Buat akun anggota baru untuk mendaftar
                  </span>
                </span>
              </button>

              {/* Tombol 2 — Tanya Admin via WhatsApp */}
              <a
                id="welcome-btn-whatsapp"
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-whatsapp welcome-btn-multiline"
              >
                <i className="ri-whatsapp-fill welcome-btn-ico" />
                <span className="welcome-btn-text">
                  <span className="welcome-btn-main-row">
                    <span className="welcome-btn-main">
                      Tanya Admin via WhatsApp
                    </span>
                    <span className="welcome-wa-badge">Langsung ke WA</span>
                  </span>
                  <span className="welcome-btn-sub">
                    CP: Coach ADEN (0852-1643-9758) &bull; Klik untuk Chat WA
                  </span>
                </span>
              </a>
            </div>
          </div>

          {/* 7. Footer Card */}
          <div className="welcome-footer">
            Unit Kegiatan Olahraga Pencak Silat - IPSI Kabupaten Tangerang
          </div>
        </div>
      </div>
    </section>
  );
}
