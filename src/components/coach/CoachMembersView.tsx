"use client";

import React, { useMemo, useState } from "react";
import PaginationBar, { paginateList } from "@/components/PaginationBar";
import type { MemberRecord } from "@/lib/types";

interface CoachMembersViewProps {
  activeTab: "list" | "add";
  members: MemberRecord[];
  onSwitchTab: (tab: "list" | "add") => void;
  onPreviewSaveMember: (payload: MemberRecord, isEdit: boolean) => void;
  onApproveMember: (id: string) => Promise<void>;
  onConfirmDeleteMember: (id: string) => void;
}

export default function CoachMembersView({
  activeTab,
  members,
  onSwitchTab,
  onPreviewSaveMember,
  onApproveMember,
  onConfirmDeleteMember,
}: CoachMembersViewProps) {
  // Form state
  const [editId, setEditId] = useState("");
  const [nama, setNama] = useState("");
  const [noTelp, setNoTelp] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [kelas, setKelas] = useState("SD");
  const [jenisKelamin, setJenisKelamin] = useState("Laki-laki");
  const [status, setStatus] = useState("Aktif");

  // Filter & pagination
  const [search, setSearch] = useState("");
  const [filterKelas, setFilterKelas] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [busyApproveId, setBusyApproveId] = useState<string | null>(null);

  const resetForm = () => {
    setEditId("");
    setNama("");
    setNoTelp("");
    setUsername("");
    setPassword("");
    setKelas("SD");
    setJenisKelamin("Laki-laki");
    setStatus("Aktif");
  };

  const handleEditMember = (m: MemberRecord) => {
    setEditId(m.id);
    setNama(m.nama);
    setNoTelp(m.noTelp);
    setUsername(m.username);
    setPassword(m.password);
    setKelas(m.kelas === "KULIAH/KERJA" ? "DEWASA/KULIAH" : m.kelas);
    setJenisKelamin(m.jenisKelamin || "Laki-laki");
    setStatus(m.status || "Aktif");
    onSwitchTab("add");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const existing = editId ? members.find((x) => x.id === editId) : null;
    const payload: MemberRecord = {
      id: editId || "ANG-" + String(Date.now()).slice(-4),
      nama: nama.trim(),
      kelas,
      jenisKelamin,
      noTelp: noTelp.trim(),
      status,
      username: username.trim(),
      password: password.trim(),
      foto: existing?.foto || "",
      tanggalDaftar: existing?.tanggalDaftar || new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString(),
    };
    onPreviewSaveMember(payload, Boolean(editId));
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return members.filter((m) => {
      const matchQ =
        m.nama.toLowerCase().includes(q) ||
        m.noTelp.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q);
      const matchKls =
        filterKelas === "ALL" ||
        m.kelas === filterKelas ||
        (filterKelas === "DEWASA/KULIAH" &&
          (m.kelas === "DEWASA/KULIAH" || m.kelas === "KULIAH/KERJA"));
      return matchQ && matchKls;
    });
  }, [members, search, filterKelas]);

  const pg = paginateList(filtered, page, pageSize);

  const isEditMode = activeTab === "add" && Boolean(editId);
  const headerIcon =
    activeTab === "list" ? "ri-contacts-book-2-fill" : "ri-user-add-fill";
  const headerStep =
    activeTab === "list"
      ? "Anggota • Daftar"
      : isEditMode
      ? "Anggota • Edit"
      : "Anggota • Tambah";
  const headerTitle =
    activeTab === "list"
      ? "Daftar Anggota"
      : isEditMode
      ? "Edit Data Anggota"
      : "Tambah Anggota";

  return (
    <section id="view-coach-members" className="app-view">
      {/* Header Biru Aktif Tunggal */}
      <div className="pay-active-header" id="mem-active-header">
        <span className="subtab-ico">
          <i className={headerIcon} />
        </span>
        <span className="subtab-text">
          <span className="subtab-step">{headerStep}</span>
          <span className="subtab-title">{headerTitle}</span>
        </span>
      </div>

      {/* Panel Form Tambah / Edit Anggota */}
      {activeTab === "add" && (
        <div id="sec-mem-form" className="card pay-panel-anim">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-user-add-fill" />
              <span>
                {isEditMode ? `Edit Data Anggota: ${nama}` : "Tambah Anggota Baru"}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={resetForm}
            >
              <i className="ri-refresh-line" /> Reset Form
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Nama Lengkap Anggota *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Contoh: Rizky Pratama"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">No. Telepon / WhatsApp *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Contoh: 081234567890"
                  value={noTelp}
                  onChange={(e) => setNoTelp(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Username Login Anggota *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Contoh: rizky"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password Login Anggota *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Contoh: 123456"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group" style={{ marginTop: "6px" }}>
              <label className="form-label">
                Pilih Tingkatan Kelas (Klik salah satu tombol di bawah — menyala
                terang saat dipilih) *
              </label>
              <div className="choice-group">
                {[
                  { val: "SD", label: "KELAS SD" },
                  { val: "SMP", label: "KELAS SMP" },
                  { val: "SMK", label: "KELAS SMK" },
                  { val: "DEWASA/KULIAH", label: "DEWASA / KULIAH" },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    className={`choice-btn ${kelas === opt.val ? "active" : ""}`}
                    onClick={() => setKelas(opt.val)}
                  >
                    <i className="ri-checkbox-circle-fill check-ind" />{" "}
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-equal" style={{ marginTop: "10px" }}>
              <div className="form-group">
                <label className="form-label">Jenis Kelamin *</label>
                <div className="choice-group">
                  {["Laki-laki", "Perempuan"].map((jk) => (
                    <button
                      key={jk}
                      type="button"
                      className={`choice-btn ${jenisKelamin === jk ? "active" : ""}`}
                      onClick={() => setJenisKelamin(jk)}
                    >
                      <i className="ri-checkbox-circle-fill check-ind" /> {jk}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Status Keanggotaan *</label>
                <div className="choice-group">
                  <button
                    type="button"
                    className={`choice-btn choice-success ${status === "Aktif" ? "active" : ""}`}
                    onClick={() => setStatus("Aktif")}
                  >
                    <i className="ri-checkbox-circle-fill check-ind" /> AKTIF
                  </button>
                  <button
                    type="button"
                    className={`choice-btn choice-warning ${status === "Menunggu ACC Admin" ? "active" : ""}`}
                    onClick={() => setStatus("Menunggu ACC Admin")}
                  >
                    <i className="ri-time-fill check-ind" /> MENUNGGU ACC
                  </button>
                  <button
                    type="button"
                    className={`choice-btn choice-danger ${status === "Tidak Aktif" ? "active" : ""}`}
                    onClick={() => setStatus("Tidak Aktif")}
                  >
                    <i className="ri-close-circle-fill check-ind" /> TIDAK AKTIF
                  </button>
                </div>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                gap: "10px",
                marginTop: "14px",
                flexWrap: "wrap",
              }}
            >
              <button type="submit" className="btn btn-primary">
                <i className="ri-save-3-fill" /> Simpan Data Anggota
              </button>
              {isEditMode && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => onConfirmDeleteMember(editId)}
                >
                  <i className="ri-delete-bin-6-fill" /> Hapus Anggota Ini
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Panel Daftar Anggota */}
      {activeTab === "list" && (
        <div id="sec-mem-list" className="card pay-panel-anim">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-contacts-book-2-fill" /> Daftar Seluruh Anggota
              UKOPSI PANONGAN
            </div>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              <input
                type="text"
                className="form-control"
                style={{ width: "220px" }}
                placeholder="Cari nama / no telp..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              <select
                className="form-control"
                style={{ width: "165px" }}
                value={filterKelas}
                onChange={(e) => {
                  setFilterKelas(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">Semua Kelas</option>
                <option value="SD">SD</option>
                <option value="SMP">SMP</option>
                <option value="SMK">SMK</option>
                <option value="DEWASA/KULIAH">DEWASA/KULIAH</option>
              </select>
            </div>
          </div>

          <div className="table-responsive long-list-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama Anggota</th>
                  <th>Kelas</th>
                  <th>Jenis Kelamin</th>
                  <th>No. Telp</th>
                  <th>Username / Pass</th>
                  <th>Status</th>
                  <th>Aksi (Edit / Hapus)</th>
                </tr>
              </thead>
              <tbody>
                {pg.slice.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      style={{ textAlign: "center", color: "var(--slate-400)" }}
                    >
                      Tidak ada data anggota yang sesuai filter
                    </td>
                  </tr>
                ) : (
                  pg.slice.map((m) => {
                    const badgeClass =
                      m.status === "Aktif"
                        ? "badge-success"
                        : m.status === "Menunggu ACC Admin"
                        ? "badge-warning"
                        : "badge-danger";
                    return (
                      <tr key={m.id}>
                        <td>
                          <code>{m.id}</code>
                        </td>
                        <td>
                          <b>{m.nama}</b>
                        </td>
                        <td>
                          <span className="badge badge-info">{m.kelas}</span>
                        </td>
                        <td>{m.jenisKelamin}</td>
                        <td>{m.noTelp}</td>
                        <td>
                          <code>{m.username}</code> / <code>{m.password}</code>
                        </td>
                        <td>
                          <span className={`badge ${badgeClass}`}>
                            {m.status}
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
                            {m.status === "Menunggu ACC Admin" && (
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                disabled={busyApproveId === m.id}
                                onClick={async () => {
                                  setBusyApproveId(m.id);
                                  try {
                                    await onApproveMember(m.id);
                                  } finally {
                                    setBusyApproveId(null);
                                  }
                                }}
                              >
                                <i className="ri-check-double-line" />{" "}
                                {busyApproveId === m.id
                                  ? "Menyimpan..."
                                  : "ACC Akun"}
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleEditMember(m)}
                            >
                              <i className="ri-edit-2-fill" /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => onConfirmDeleteMember(m.id)}
                            >
                              <i className="ri-delete-bin-6-fill" /> Hapus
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
            total={pg.total}
            page={pg.page}
            pageSize={pg.pageSize}
            isCoach
            onPageChange={setPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(1);
            }}
          />
        </div>
      )}
    </section>
  );
}
