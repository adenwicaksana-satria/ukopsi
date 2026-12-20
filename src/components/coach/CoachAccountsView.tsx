"use client";

import React, { useEffect, useState } from "react";
import PaginationBar, { paginateList } from "@/components/PaginationBar";
import { MONTH_NAMES } from "@/lib/date";
import type {
  AdminRecord,
  DataReportRecord,
  MemberRecord,
  ResetRequestRecord,
} from "@/lib/types";

interface CoachAccountsViewProps {
  admins: AdminRecord[];
  members: MemberRecord[];
  resetRequests: ResetRequestRecord[];
  dataReports: DataReportRecord[];
  preselectResetMemberId?: string | null;
  onSyncNow: () => Promise<void>;
  onApproveMember: (id: string) => Promise<void>;
  onConfirmDeleteMember: (id: string) => void;
  onOpenReportTarget: (repId: string) => void;
  onMarkReportDone: (repId: string) => Promise<void>;
  onDeleteReport: (repId: string) => Promise<void>;
  onMarkResetDone: (reqId: string) => Promise<void>;
  onDeleteReset: (reqId: string) => Promise<void>;
  onPreviewSaveAdmin: (payload: {
    nama: string;
    username: string;
    password: string;
  }) => void;
  onPreviewSaveMemberCred: (
    member: MemberRecord,
    newUsername: string,
    newPassword: string
  ) => void;
  onToast: (msg: string) => void;
}

export default function CoachAccountsView({
  admins,
  members,
  resetRequests,
  dataReports,
  preselectResetMemberId,
  onSyncNow,
  onApproveMember,
  onConfirmDeleteMember,
  onOpenReportTarget,
  onMarkReportDone,
  onDeleteReport,
  onMarkResetDone,
  onDeleteReset,
  onPreviewSaveAdmin,
  onPreviewSaveMemberCred,
  onToast,
}: CoachAccountsViewProps) {
  const [activePill, setActivePill] = useState("sec-acc-reg");
  const [syncing, setSyncing] = useState(false);

  // Pagination states
  const [regPage, setRegPage] = useState(1);
  const [regSize, setRegSize] = useState(5);
  const [repPage, setRepPage] = useState(1);
  const [repSize, setRepSize] = useState(5);
  const [resPage, setResPage] = useState(1);
  const [resSize, setResSize] = useState(5);

  // Admin account form
  const primaryAdmin = admins[0] || {
    username: "admin",
    password: "",
    nama: "Pelatih Aden Satria",
    role: "pelatih" as const,
  };
  const [admNama, setAdmNama] = useState(primaryAdmin.nama);
  const [admUser, setAdmUser] = useState(primaryAdmin.username);
  const [admPass, setAdmPass] = useState(primaryAdmin.password);

  // Member credential reset form
  const [selectedMemId, setSelectedMemId] = useState(() => members[0]?.id || "");
  const [memUser, setMemUser] = useState(() => members[0]?.username || "");
  const [memPass, setMemPass] = useState(() => members[0]?.password || "");

  useEffect(() => {
    setAdmNama(primaryAdmin.nama || "Pelatih Aden Satria");
    setAdmUser(primaryAdmin.username || "admin");
    setAdmPass(primaryAdmin.password || "");
  }, [primaryAdmin.nama, primaryAdmin.username, primaryAdmin.password]);

  useEffect(() => {
    if (preselectResetMemberId) {
      const m = members.find((x) => x.id === preselectResetMemberId);
      if (m) {
        setSelectedMemId(m.id);
        setMemUser(m.username);
        setMemPass(m.password);
        const el = document.getElementById("sec-acc-creds");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }, [preselectResetMemberId, members]);

  useEffect(() => {
    if (!selectedMemId && members.length > 0) {
      setSelectedMemId(members[0].id);
      setMemUser(members[0].username);
      setMemPass(members[0].password);
    }
  }, [selectedMemId, members]);

  const handleSelectMemberChange = (id: string) => {
    setSelectedMemId(id);
    const m = members.find((x) => x.id === id);
    if (m) {
      setMemUser(m.username);
      setMemPass(m.password);
    }
  };

  const handleSelectFromResetReq = (r: ResetRequestRecord) => {
    const targetName = String(r.namaAnggota || "").toLowerCase().trim();
    const targetTelp = String(r.noTelp || "").replace(/\D/g, "");
    const matched = members.find(
      (m) =>
        m.nama.toLowerCase().trim() === targetName ||
        m.nama.toLowerCase().includes(targetName) ||
        targetName.includes(m.nama.toLowerCase()) ||
        (targetTelp && String(m.noTelp || "").replace(/\D/g, "") === targetTelp)
    );
    if (matched) {
      handleSelectMemberChange(matched.id);
      const el = document.getElementById("sec-acc-creds");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      onToast(
        `Anggota "${matched.nama}" dipilih! Silakan ganti username/password di bawah lalu klik Perbarui Akun Anggota.`
      );
    } else {
      onToast(
        `Silakan pilih nama anggota "${r.namaAnggota}" pada kolom Pilih Anggota di bawah.`
      );
    }
  };

  const scrollToSection = (sectionId: string) => {
    setActivePill(sectionId);
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const pendingReg = members.filter((m) => m.status === "Menunggu ACC Admin");
  const pgReg = paginateList(pendingReg, regPage, regSize);
  const pgRep = paginateList(dataReports, repPage, repSize);
  const pgRes = paginateList(resetRequests, resPage, resSize);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncNow();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section id="view-coach-accounts" className="app-view">
      {/* Mini section pills */}
      <div className="mini-section-nav" id="mini-nav-coach-accounts">
        <button
          type="button"
          className={`mini-pill-btn ${activePill === "sec-acc-reg" ? "active" : ""}`}
          onClick={() => scrollToSection("sec-acc-reg")}
        >
          <i className="ri-user-follow-fill" /> ACC Daftar Baru
        </button>
        <button
          type="button"
          className={`mini-pill-btn ${activePill === "sec-acc-reports" ? "active" : ""}`}
          onClick={() => scrollToSection("sec-acc-reports")}
        >
          <i className="ri-feedback-fill" /> Laporan Data
        </button>
        <button
          type="button"
          className={`mini-pill-btn ${activePill === "sec-acc-reset" ? "active" : ""}`}
          onClick={() => scrollToSection("sec-acc-reset")}
        >
          <i className="ri-notification-3-fill" /> Lupa Password
        </button>
        <button
          type="button"
          className={`mini-pill-btn ${activePill === "sec-acc-creds" ? "active" : ""}`}
          onClick={() => scrollToSection("sec-acc-creds")}
        >
          <i className="ri-key-2-fill" /> Kelola Akun
        </button>
      </div>

      {/* 1. Persetujuan Registrasi Akun Anggota Baru */}
      <div id="sec-acc-reg" className="card coach-section-anchor">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-user-follow-fill" /> Persetujuan Registrasi Akun
            Anggota Baru (Menunggu ACC Admin)
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={syncing}
            onClick={handleSync}
          >
            <i className="ri-refresh-line" /> Segarkan / Cek Pendaftaran Baru
          </button>
        </div>
        <p
          style={{
            fontSize: "0.83rem",
            color: "var(--slate-600)",
            marginBottom: "12px",
          }}
        >
          Anggota baru yang mendaftar melalui halaman registrasi anggota akan
          muncul di bawah ini. Klik <b>ACC / Beri Akses Login</b> agar anggota
          tersebut dapat login ke halaman anggota.
        </p>
        <div className="table-responsive long-list-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal Daftar</th>
                <th>Nama Lengkap</th>
                <th>No. Telp / WA</th>
                <th>Kelas</th>
                <th>Username &amp; Password</th>
                <th>Status Akun</th>
                <th>Aksi Admin (ACC / Tolak)</th>
              </tr>
            </thead>
            <tbody>
              {pgReg.slice.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{ textAlign: "center", color: "var(--slate-400)" }}
                  >
                    Tidak ada pendaftaran akun anggota baru yang menunggu ACC
                    Admin
                  </td>
                </tr>
              ) : (
                pgReg.slice.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <b>{m.tanggalDaftar || "-"}</b>
                    </td>
                    <td>
                      <b>{m.nama}</b>
                    </td>
                    <td>{m.noTelp}</td>
                    <td>
                      <span className="badge badge-info">{m.kelas}</span>
                    </td>
                    <td>
                      <code>{m.username}</code> / <code>{m.password}</code>
                    </td>
                    <td>
                      <span className="badge badge-warning">
                        Menunggu ACC Admin
                      </span>
                    </td>
                    <td>
                      <div
                        style={{
                          display: "flex",
                          gap: "6px",
                          flexWrap: "wrap",
                        }}
                      >
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => onApproveMember(m.id)}
                        >
                          <i className="ri-check-double-line" /> ACC / Beri
                          Akses Login
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => onConfirmDeleteMember(m.id)}
                        >
                          <i className="ri-delete-bin-line" /> Tolak / Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          total={pgReg.total}
          page={pgReg.page}
          pageSize={pgReg.pageSize}
          isCoach
          onPageChange={setRegPage}
          onPageSizeChange={(sz) => {
            setRegSize(sz);
            setRegPage(1);
          }}
        />
      </div>

      {/* 2. Laporan Ketidaksesuaian Data */}
      <div id="sec-acc-reports" className="card coach-section-anchor">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-feedback-fill" style={{ color: "var(--rose-600)" }} />{" "}
            Laporan Ketidaksesuaian Data Pembayaran / Latihan dari Anggota
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={syncing}
            onClick={handleSync}
          >
            <i className="ri-refresh-line" /> Segarkan Laporan
          </button>
        </div>
        <p
          style={{
            fontSize: "0.83rem",
            color: "var(--slate-600)",
            marginBottom: "12px",
          }}
        >
          Daftar laporan dari anggota ketika terdapat data pembayaran latihan
          atau kehadiran latihan (absensi) yang belum sesuai.
        </p>
        <div className="table-responsive long-list-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Nama Anggota &amp; Kelas</th>
                <th>Kategori Laporan</th>
                <th>Periode &amp; Pertemuan</th>
                <th>Keterangan Ketidaksesuaian</th>
                <th>Status</th>
                <th>Aksi Admin</th>
              </tr>
            </thead>
            <tbody>
              {pgRep.slice.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{ textAlign: "center", color: "var(--slate-400)" }}
                  >
                    Tidak ada laporan ketidaksesuaian data pembayaran / latihan
                    dari anggota
                  </td>
                </tr>
              ) : (
                pgRep.slice.map((rep) => {
                  const isPay = String(rep.kategori || "")
                    .toLowerCase()
                    .includes("pembayaran");
                  const isPending = rep.status === "Menunggu Dicek Admin";
                  return (
                    <tr key={rep.id}>
                      <td>
                        <b>{rep.waktu || "-"}</b>
                      </td>
                      <td>
                        <b>{rep.namaAnggota || "-"}</b>
                        <br />
                        <span className="badge badge-info">
                          {rep.kelas || "-"}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            isPay ? "badge-warning" : "badge-info"
                          }`}
                        >
                          {rep.kategori || "Laporan Data"}
                        </span>
                      </td>
                      <td>
                        <b>
                          {MONTH_NAMES[(Number(rep.bulan) || 1) - 1]}{" "}
                          {rep.tahun || ""}
                        </b>
                        <br />
                        <span className="badge badge-info">
                          {rep.pertemuan || "-"}
                        </span>
                      </td>
                      <td style={{ maxWidth: "280px", lineHeight: 1.45 }}>
                        {rep.keterangan || "-"}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            isPending ? "badge-danger" : "badge-success"
                          }`}
                        >
                          {rep.status || "Menunggu Dicek Admin"}
                        </span>
                      </td>
                      <td>
                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            flexWrap: "wrap",
                          }}
                        >
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onOpenReportTarget(rep.id)}
                          >
                            <i className="ri-edit-2-fill" />{" "}
                            {isPay ? "Cek di Pembayaran" : "Cek di Absensi"}
                          </button>
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => onMarkReportDone(rep.id)}
                          >
                            <i className="ri-check-double-line" /> Sudah
                            Diperbaiki
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => onDeleteReport(rep.id)}
                          >
                            <i className="ri-delete-bin-line" /> Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          total={pgRep.total}
          page={pgRep.page}
          pageSize={pgRep.pageSize}
          isCoach
          onPageChange={setRepPage}
          onPageSizeChange={(sz) => {
            setRepSize(sz);
            setRepPage(1);
          }}
        />
      </div>

      {/* 3. Pemberitahuan Lupa Password */}
      <div id="sec-acc-reset" className="card coach-section-anchor">
        <div className="card-header">
          <div className="card-title">
            <i className="ri-notification-3-fill" /> Pemberitahuan Anggota Lupa
            Username / Password
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={syncing}
            onClick={handleSync}
          >
            <i className="ri-refresh-line" /> Segarkan / Cek Pemberitahuan Baru
          </button>
        </div>
        <p
          style={{
            fontSize: "0.83rem",
            color: "var(--slate-600)",
            marginBottom: "12px",
          }}
        >
          Ketika anggota lupa username atau password, hanya Admin/Pelatih yang
          dapat mengganti username dan password anggota di bawah ini.
        </p>
        <div className="table-responsive long-list-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Nama Anggota</th>
                <th>No. Telp / WA</th>
                <th>Keterangan</th>
                <th>Status</th>
                <th>Aksi Admin</th>
              </tr>
            </thead>
            <tbody>
              {pgRes.slice.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    style={{ textAlign: "center", color: "var(--slate-400)" }}
                  >
                    Tidak ada permintaan lupa username / password dari anggota
                  </td>
                </tr>
              ) : (
                pgRes.slice.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <b>{r.waktu}</b>
                    </td>
                    <td>
                      <b>{r.namaAnggota}</b>
                    </td>
                    <td>{r.noTelp}</td>
                    <td>{r.keterangan}</td>
                    <td>
                      <span
                        className={`badge ${
                          r.status === "Menunggu Admin"
                            ? "badge-warning"
                            : "badge-success"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td>
                      <div
                        style={{
                          display: "flex",
                          gap: "6px",
                          flexWrap: "wrap",
                        }}
                      >
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSelectFromResetReq(r)}
                        >
                          <i className="ri-key-2-fill" /> Pilih &amp; Reset
                          Password
                        </button>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => onMarkResetDone(r.id)}
                        >
                          <i className="ri-check-line" /> Selesai Direset
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => onDeleteReset(r.id)}
                        >
                          <i className="ri-delete-bin-line" /> Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          total={pgRes.total}
          page={pgRes.page}
          pageSize={pgRes.pageSize}
          isCoach
          onPageChange={setResPage}
          onPageSizeChange={(sz) => {
            setResSize(sz);
            setResPage(1);
          }}
        />
      </div>

      {/* 4. Kelola Kredensial Admin & Anggota */}
      <div id="sec-acc-creds" className="grid-equal coach-section-anchor">
        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-admin-fill" /> Ganti Username &amp; Password
              Admin / Pelatih
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onPreviewSaveAdmin({
                nama: admNama.trim(),
                username: admUser.trim(),
                password: admPass.trim(),
              });
            }}
          >
            <div className="form-group">
              <label className="form-label">Nama Pelatih / Admin</label>
              <input
                type="text"
                className="form-control"
                value={admNama}
                onChange={(e) => setAdmNama(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Username Admin Baru</label>
              <input
                type="text"
                className="form-control"
                value={admUser}
                onChange={(e) => setAdmUser(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Password Admin Baru</label>
              <input
                type="text"
                className="form-control"
                value={admPass}
                onChange={(e) => setAdmPass(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary">
              <i className="ri-save-3-fill" /> Simpan Akun Admin
            </button>
          </form>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-key-2-fill" /> Reset / Ganti Username &amp;
              Password Anggota
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const m = members.find((x) => x.id === selectedMemId);
              if (!m) return;
              onPreviewSaveMemberCred(m, memUser.trim(), memPass.trim());
            }}
          >
            <div className="form-group">
              <label className="form-label">Pilih Anggota</label>
              <select
                className="form-control"
                value={selectedMemId}
                onChange={(e) => handleSelectMemberChange(e.target.value)}
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama} ({m.kelas})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Username Anggota</label>
              <input
                type="text"
                className="form-control"
                value={memUser}
                onChange={(e) => setMemUser(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Password Anggota</label>
              <input
                type="text"
                className="form-control"
                value={memPass}
                onChange={(e) => setMemPass(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-success">
              <i className="ri-check-double-line" /> Perbarui Akun Anggota
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
