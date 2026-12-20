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
    <section id="login-screen" aria-label="Halaman Awal UKOPSI PANONGAN">
      <div className="login-card welcome-card">
        {/* 1. Header Card */}
        <div className="login-header welcome-header">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="login-logo"
            src={logo}
            alt={`Logo ${teamName}`}
          />
          <h1>{teamName}</h1>
          <p>{teamSub}</p>
        </div>

        <div className="welcome-body">
          {/* 2. Bagian Sambutan */}
          <div className="welcome-intro">
            <h2 className="welcome-title">
              SELAMAT DATANG DI{" "}
              <span className="welcome-title-accent">UKOPSI PANONGAN</span>
            </h2>
            <p className="welcome-subtitle">Silakan Pilih untuk Melanjutkan:</p>
          </div>

          {/* 3. Opsi 1 — Sudah Punya Akun */}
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
              <i className="ri-login-circle-line" />
              <span>Masuk ke Halaman Login</span>
            </button>
            <div className="welcome-btn-caption">
              Masuk untuk mengelola absensi, anggota, &amp; pembayaran
            </div>
          </div>

          {/* 4. Pemisah */}
          <div className="welcome-divider" role="separator">
            <span>ATAU</span>
          </div>

          {/* 5. Opsi 2 — Belum Punya Akun */}
          <div className="welcome-option-box">
            <div className="welcome-option-eyebrow">BELUM PUNYA AKUN?</div>
            <p className="welcome-option-desc">
              Baru ingin bergabung atau ingin bertanya terlebih dahulu?
            </p>

            <div className="welcome-info-box">
              <span className="welcome-info-ico" aria-hidden="true">
                <i className="ri-question-fill" />
              </span>
              <span>
                Belum yakin atau ada yang ingin ditanyakan? Silakan hubungi
                admin via WhatsApp sebelum mendaftar, atau langsung buat akun
                baru di bawah.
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
                <i className="ri-user-add-fill welcome-btn-ico" />
                <span className="welcome-btn-text">
                  <span className="welcome-btn-main">Registrasi Akun Baru</span>
                  <span className="welcome-btn-sub">
                    Buat akun anggota/pelatih baru untuk mendaftar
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
                  <span className="welcome-btn-main">
                    Tanya Admin via WhatsApp
                  </span>
                  <span className="welcome-btn-sub">
                    CP: Coach ADEN (0852-1643-9758) &bull; Klik untuk Chat WA
                  </span>
                </span>
              </a>
            </div>
          </div>

          {/* 6. Footer Card */}
          <div className="welcome-footer">
            Unit Kegiatan Olahraga Pencak Silat - IPSI Kabupaten Tangerang
          </div>
        </div>
      </div>
    </section>
  );
}
