"use client";

import React, { useState, useEffect } from "react";
import {
  MONTH_NAMES,
  formatRupiah,
  getMingguLabel,
  getPertemuanLabel,
} from "@/lib/date";
import type {
  AttendanceRecord,
  DataReportRecord,
  MemberRecord,
  PaymentRecord,
  ResetRequestRecord,
  SessionUser,
  TransferRecord,
} from "@/lib/types";

export interface ConfirmModalConfig {
  title: string;
  subtitle: string;
  rows: Array<[string, React.ReactNode]>;
  isDanger?: boolean;
  okLabel?: string;
  loadingText?: string;
  successText?: string;
  onConfirm: () => Promise<void> | void;
}

export interface RegDraft {
  nama: string;
  noTelp: string;
  kelas: string;
  username: string;
  password: string;
}

interface AppModalsProps {
  // 1. Generic Confirm Modal
  confirmModal: ConfirmModalConfig | null;
  onCloseConfirm: () => void;

  // 2. Logout Confirm Modal
  showLogoutModal: boolean;
  currentUser: SessionUser | null;
  onCancelLogout: () => void;
  onConfirmLogout: () => void;

  // 3. Reg Agreement Confirm Modal
  regDraft: RegDraft | null;
  onCloseRegConfirm: () => void;
  onSubmitRegConfirmed: (draft: RegDraft) => Promise<void>;

  // 4. Reg Created / Pending ACC Modal
  regCreatedInfo: {
    nama: string;
    kelas: string;
    username: string;
    noTelp?: string;
  } | null;
  onCloseRegCreated: () => void;

  // 5. Forgot Password Modal
  showForgotModal: boolean;
  members: MemberRecord[];
  onCloseForgot: () => void;
  onSubmitForgot: (payload: {
    namaAnggota: string;
    noTelp: string;
    keterangan: string;
  }) => Promise<void>;

  // 6. Edit Attendance Modal
  editingAtt: AttendanceRecord | null;
  onCloseEditAtt: () => void;
  onPreviewEditAtt: (updated: {
    id: string;
    tanggal: string;
    bulan: number;
    tahun: number;
    minggu: string;
    pertemuan: string;
    status: string;
    keterangan: string;
  }) => void;

  // 7. Edit Payment Modal
  editingPay: PaymentRecord | null;
  onCloseEditPay: () => void;
  onPreviewEditPay: (updated: {
    id: string;
    tanggalMulai: string;
    bulan: number;
    tahun: number;
    minggu: string;
    pertemuan: string;
    status: string;
  }) => void;

  // 8. Admin Notification Center Modal
  showNotifModal: boolean;
  onCloseNotif: () => void;
  onSyncNow: () => void;
  pendingRegs: MemberRecord[];
  pendingReports: DataReportRecord[];
  pendingResets: ResetRequestRecord[];
  pendingTfs: TransferRecord[];
  onApproveMember: (id: string) => void;
  onDeleteMember: (id: string) => void;
  onOpenReportTarget: (repId: string) => void;
  onMarkReportDone: (repId: string) => void;
  onSelectResetMember: (reqId: string) => void;
  onNavigateView: (view: string) => void;
  onOpenPaymentVerify: () => void;
}

export default function AppModals({
  confirmModal,
  onCloseConfirm,
  showLogoutModal,
  currentUser,
  onCancelLogout,
  onConfirmLogout,
  regDraft,
  onCloseRegConfirm,
  onSubmitRegConfirmed,
  regCreatedInfo,
  onCloseRegCreated,
  showForgotModal,
  members,
  onCloseForgot,
  onSubmitForgot,
  editingAtt,
  onCloseEditAtt,
  onPreviewEditAtt,
  editingPay,
  onCloseEditPay,
  onPreviewEditPay,
  showNotifModal,
  onCloseNotif,
  onSyncNow,
  pendingRegs,
  pendingReports,
  pendingResets,
  pendingTfs,
  onApproveMember,
  onDeleteMember,
  onOpenReportTarget,
  onMarkReportDone,
  onSelectResetMember,
  onNavigateView,
  onOpenPaymentVerify,
}: AppModalsProps) {
  // Confirm modal loading state
  const [confirmState, setConfirmState] = useState<"idle" | "loading" | "done">(
    "idle"
  );

  // Reg confirm checkbox & loading
  const [regAgreed, setRegAgreed] = useState(false);
  const [regAgreeErr, setRegAgreeErr] = useState(false);
  const [regBusy, setRegBusy] = useState(false);

  // Forgot modal state
  const [forgotQuickId, setForgotQuickId] = useState("");
  const [forgotNama, setForgotNama] = useState("");
  const [forgotTelp, setForgotTelp] = useState("");
  const [forgotKet, setForgotKet] = useState(
    "Mohon bantu reset username & password saya"
  );
  const [forgotBusy, setForgotBusy] = useState(false);

  // Edit Attendance state
  const [attDate, setAttDate] = useState("");
  const [attMonth, setAttMonth] = useState(1);
  const [attYear, setAttYear] = useState(new Date().getFullYear());
  const [attMinggu, setAttMinggu] = useState("Minggu 1");
  const [attPert, setAttPert] = useState("Pertemuan 1");
  const [attStatus, setAttStatus] = useState("Hadir");
  const [attKet, setAttKet] = useState("");

  // Edit Payment state
  const [payDate, setPayDate] = useState("");
  const [payMonth, setPayMonth] = useState(1);
  const [payYear, setPayYear] = useState(new Date().getFullYear());
  const [payMinggu, setPayMinggu] = useState("Minggu 1");
  const [payPert, setPayPert] = useState("Pertemuan 1");
  const [payStatus, setPayStatus] = useState("Lunas");

  useEffect(() => {
    setConfirmState("idle");
  }, [confirmModal]);

  useEffect(() => {
    if (regDraft) {
      setRegAgreed(false);
      setRegAgreeErr(false);
      setRegBusy(false);
    }
  }, [regDraft]);

  useEffect(() => {
    if (editingAtt) {
      const today = new Date().toISOString().slice(0, 10);
      setAttDate(/^\d{4}-\d{2}-\d{2}$/.test(editingAtt.tanggal) ? editingAtt.tanggal : today);
      setAttMonth(Number(editingAtt.bulan || new Date().getMonth() + 1));
      setAttYear(Number(editingAtt.tahun || new Date().getFullYear()));
      setAttMinggu(getMingguLabel(editingAtt));
      setAttPert(getPertemuanLabel(editingAtt));
      setAttStatus(editingAtt.status === "Izin" ? "Izin" : "Hadir");
      setAttKet(editingAtt.keterangan || "");
    }
  }, [editingAtt]);

  useEffect(() => {
    if (editingPay) {
      const today = new Date().toISOString().slice(0, 10);
      setPayDate(/^\d{4}-\d{2}-\d{2}$/.test(editingPay.tanggalMulai) ? editingPay.tanggalMulai : today);
      setPayMonth(Number(editingPay.bulan || new Date().getMonth() + 1));
      setPayYear(Number(editingPay.tahun || new Date().getFullYear()));
      setPayMinggu(getMingguLabel(editingPay));
      setPayPert(getPertemuanLabel(editingPay));
      setPayStatus(editingPay.status === "Lunas" ? "Lunas" : "Belum Lunas");
    }
  }, [editingPay]);

  const curYear = new Date().getFullYear();
  const buildYears = (target: number) => {
    const minY = Math.min(curYear - 2, target, 2024);
    const maxY = Math.max(curYear + 2, target, 2028);
    const arr: number[] = [];
    for (let y = minY; y <= maxY; y++) arr.push(y);
    return arr;
  };

  const handleConfirmOk = async () => {
    if (!confirmModal || confirmState !== "idle") return;
    setConfirmState("loading");
    try {
      await confirmModal.onConfirm();
      setConfirmState("done");
      setTimeout(() => {
        onCloseConfirm();
        setConfirmState("idle");
      }, 450);
    } catch {
      setConfirmState("idle");
    }
  };

  return (
    <>
      {/* 1. MODAL KONFIRMASI PERSETUJUAN BERGABUNG (REGISTRASI) */}
      {regDraft && (
        <div className="modal-backdrop show" id="reg-confirm-modal">
          <div className="modal-box" style={{ maxWidth: "560px" }}>
            <div
              className="modal-header"
              style={{
                background:
                  "linear-gradient(135deg, var(--navy-900), var(--blue-600))",
              }}
            >
              <i className="ri-question-answer-fill" />
              <h3>Apakah Anda Yakin untuk Bergabung?</h3>
            </div>
            <div className="modal-body">
              <div
                style={{
                  background: "var(--amber-50)",
                  border: "1.5px solid #fcd34d",
                  color: "#78350f",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  fontSize: "0.88rem",
                  fontWeight: 800,
                  marginBottom: "14px",
                  textAlign: "center",
                }}
              >
                <i className="ri-information-fill" /> Apakah Anda yakin untuk
                bergabung bersama UKOPSI PANONGAN?
              </div>

              <table className="summary-table" style={{ marginBottom: "14px" }}>
                <tbody>
                  <tr>
                    <td>Nama Lengkap</td>
                    <td><b>{regDraft.nama}</b></td>
                  </tr>
                  <tr>
                    <td>No. Telp / WA</td>
                    <td>{regDraft.noTelp}</td>
                  </tr>
                  <tr>
                    <td>Kelas</td>
                    <td><span className="badge badge-info">{regDraft.kelas}</span></td>
                  </tr>
                  <tr>
                    <td>Username Login</td>
                    <td><code>{regDraft.username}</code></td>
                  </tr>
                  <tr>
                    <td>Password Login</td>
                    <td><code>{regDraft.password}</code></td>
                  </tr>
                </tbody>
              </table>

              <div
                style={{
                  background: "linear-gradient(135deg,#f8fafc,#eff6ff)",
                  border: "1.5px solid #93c5fd",
                  borderRadius: "14px",
                  padding: "14px 16px",
                  marginBottom: "14px",
                  fontSize: "0.84rem",
                  color: "var(--slate-800)",
                  lineHeight: 1.65,
                }}
              >
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "0.9rem",
                    color: "var(--navy-900)",
                    marginBottom: "8px",
                  }}
                >
                  <i
                    className="ri-money-dollar-circle-fill"
                    style={{ color: "var(--blue-600)", fontSize: "1.05rem" }}
                  />{" "}
                  Keterangan Latihan &amp; Rincian Pembayaran:
                </div>
                <div
                  style={{
                    background: "#fff",
                    border: "1px solid #bfdbfe",
                    borderRadius: "10px",
                    padding: "10px 12px",
                    marginBottom: "10px",
                  }}
                >
                  &bull; <b>Pembayaran Latihan:</b>{" "}
                  <b style={{ color: "var(--blue-600)" }}>Rp 50.000 / Minggu</b>
                  <br />
                  &bull; <b>Jadwal Pertemuan:</b> Setiap minggu <b>3x pertemuan</b>
                </div>
                <div style={{ display: "grid", gap: "8px" }}>
                  <div
                    style={{
                      background: "var(--emerald-50)",
                      border: "1px solid #a7f3d0",
                      padding: "9px 12px",
                      borderRadius: "10px",
                      color: "#065f46",
                    }}
                  >
                    <b>1. Rp 30.000 untuk Pelatih</b>
                  </div>
                  <div
                    style={{
                      background: "var(--amber-50)",
                      border: "1px solid #fde68a",
                      padding: "9px 12px",
                      borderRadius: "10px",
                      color: "#78350f",
                    }}
                  >
                    <b>2. Rp 20.000 untuk Kas Team</b>
                    <br />
                    <span style={{ fontSize: "0.8rem" }}>
                      Digunakan untuk <b>konsumsi perlombaan</b> dan{" "}
                      <b>pembelian peralatan silat</b>.
                    </span>
                  </div>
                </div>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  background: "#f0fdf4",
                  border: "2px solid #22c55e",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  cursor: "pointer",
                  fontSize: "0.83rem",
                  fontWeight: 700,
                  color: "#14532d",
                  lineHeight: 1.5,
                }}
              >
                <input
                  type="checkbox"
                  checked={regAgreed}
                  onChange={(e) => {
                    setRegAgreed(e.target.checked);
                    if (e.target.checked) setRegAgreeErr(false);
                  }}
                  style={{
                    width: "20px",
                    height: "20px",
                    marginTop: "2px",
                    accentColor: "#16a34a",
                    flexShrink: 0,
                  }}
                />
                <span>
                  Saya yakin untuk bergabung dan <b>setuju</b> dengan ketentuan
                  latihan pembayaran{" "}
                  <b>Rp 50.000/minggu (setiap minggu 3x pertemuan)</b> beserta
                  rincian <b>Rp 30.000 untuk pelatih</b> dan{" "}
                  <b>Rp 20.000 untuk kas team</b>.
                </span>
              </label>
              {regAgreeErr && (
                <div
                  style={{
                    color: "var(--rose-600)",
                    fontSize: "0.79rem",
                    fontWeight: 700,
                    marginTop: "8px",
                    textAlign: "center",
                  }}
                >
                  <i className="ri-error-warning-fill" /> Silakan centang kotak
                  checklist persetujuan di atas terlebih dahulu.
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                disabled={regBusy}
                onClick={onCloseRegConfirm}
              >
                <i className="ri-close-line" /> Batal
              </button>
              <button
                type="button"
                className={`btn btn-success${regBusy ? " is-loading" : ""}`}
                disabled={regBusy}
                onClick={async () => {
                  if (!regAgreed) {
                    setRegAgreeErr(true);
                    return;
                  }
                  setRegBusy(true);
                  try {
                    await onSubmitRegConfirmed(regDraft);
                  } finally {
                    setRegBusy(false);
                  }
                }}
              >
                {regBusy ? (
                  <>
                    <i className="ri-loader-4-line spin-icon" /> Menyimpan...
                  </>
                ) : (
                  <>
                    <i className="ri-checkbox-circle-fill" /> Setuju &amp; Buat Akun
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. MODAL AKUN TELAH DIBUAT / MENUNGGU ACC ADMIN */}
      {regCreatedInfo && (
        <div className="modal-backdrop show" id="reg-created-modal">
          <div className="modal-box" style={{ maxWidth: "480px", textAlign: "center" }}>
            <div
              className="modal-header"
              style={{
                background: "linear-gradient(135deg, #059669, #10b981)",
                justifyContent: "center",
              }}
            >
              <i className="ri-checkbox-circle-fill" />
              <h3>Akun Menunggu ACC Admin</h3>
            </div>
            <div className="modal-body" style={{ padding: "24px 22px" }}>
              <div
                style={{
                  width: "66px",
                  height: "66px",
                  borderRadius: "50%",
                  background: "var(--emerald-50)",
                  color: "var(--emerald-600)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "2.2rem",
                  margin: "0 auto 14px",
                  border: "2px solid #a7f3d0",
                }}
              >
                <i className="ri-time-fill" />
              </div>
              <h4
                style={{
                  fontSize: "1.08rem",
                  fontWeight: 800,
                  color: "var(--navy-900)",
                  marginBottom: "8px",
                }}
              >
                Akun Telah Dibuat — Tunggu Admin Memberi Akses
              </h4>
              <p
                style={{
                  fontSize: "0.86rem",
                  color: "var(--slate-600)",
                  lineHeight: 1.65,
                  marginBottom: "14px",
                }}
              >
                Silakan <b>tunggu Admin memberi akses (ACC) akun</b> Anda terlebih
                dahulu. <b>Setelah di-ACC sama Admin, baru Anda bisa login</b> ke
                halaman anggota.
              </p>
              <div
                style={{
                  background: "var(--slate-50)",
                  border: "1px solid var(--slate-200)",
                  borderRadius: "10px",
                  padding: "10px 14px",
                  fontSize: "0.82rem",
                  color: "var(--navy-900)",
                  textAlign: "left",
                }}
              >
                <div><b>Nama Lengkap:</b> {regCreatedInfo.nama}</div>
                <div><b>Kelas:</b> {regCreatedInfo.kelas}</div>
                {regCreatedInfo.noTelp && (
                  <div><b>No. Telp:</b> {regCreatedInfo.noTelp}</div>
                )}
                <div><b>Username Login:</b> <code>{regCreatedInfo.username}</code></div>
                <div>
                  <b>Status Akun:</b>{" "}
                  <span className="badge badge-warning">Menunggu ACC Admin</span>
                </div>
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: "center" }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ minWidth: "180px", justifyContent: "center" }}
                onClick={onCloseRegCreated}
              >
                <i className="ri-check-line" /> Mengerti &amp; Kembali ke Login
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. MODAL EDIT DATA ABSENSI (PELATIH) */}
      {editingAtt && (
        <div
          className="modal-backdrop show"
          id="att-edit-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseEditAtt();
          }}
        >
          <div className="modal-box" style={{ maxWidth: "560px" }}>
            <div className="modal-header">
              <i className="ri-edit-2-fill" />
              <h3>Edit Data Absensi Anggota</h3>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onPreviewEditAtt({
                  id: editingAtt.id,
                  tanggal: attDate,
                  bulan: attMonth,
                  tahun: attYear,
                  minggu: attMinggu,
                  pertemuan: attPert,
                  status: attStatus,
                  keterangan: attKet.trim(),
                });
              }}
            >
              <div className="modal-body">
                <div
                  style={{
                    background: "var(--blue-50)",
                    border: "1px solid #bfdbfe",
                    borderRadius: "10px",
                    padding: "10px 14px",
                    marginBottom: "14px",
                    fontSize: "0.86rem",
                    color: "var(--navy-900)",
                  }}
                >
                  <b>
                    <i
                      className="ri-user-3-fill"
                      style={{ color: "var(--blue-600)" }}
                    />{" "}
                    {editingAtt.nama}
                  </b>{" "}
                  &mdash; <span className="badge badge-info">{editingAtt.kelas || "-"}</span>
                </div>

                <div
                  className="form-grid"
                  style={{
                    gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
                    gap: "12px",
                  }}
                >
                  <div className="form-group">
                    <label className="form-label">Tanggal Latihan *</label>
                    <input
                      type="date"
                      className="form-control"
                      required
                      value={attDate}
                      onChange={(e) => {
                        const v = e.target.value;
                        setAttDate(v);
                        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
                          const [y, m] = v.split("-");
                          setAttYear(Number(y));
                          setAttMonth(Number(m));
                        }
                      }}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Bulan *</label>
                    <select
                      className="form-control"
                      required
                      value={attMonth}
                      onChange={(e) => setAttMonth(Number(e.target.value))}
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
                      required
                      value={attYear}
                      onChange={(e) => setAttYear(Number(e.target.value))}
                    >
                      {buildYears(attYear).map((y) => (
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
                      required
                      value={attMinggu}
                      onChange={(e) => setAttMinggu(e.target.value)}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={`Minggu ${n}`}>
                          Minggu {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Pertemuan Ke *</label>
                    <select
                      className="form-control"
                      required
                      value={attPert}
                      onChange={(e) => setAttPert(e.target.value)}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={`Pertemuan ${n}`}>
                          Pertemuan {n}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: "12px" }}>
                  <label className="form-label">Status Kehadiran *</label>
                  <div className="choice-group">
                    <button
                      type="button"
                      className={`choice-btn choice-success${attStatus === "Hadir" ? " active" : ""}`}
                      onClick={() => setAttStatus("Hadir")}
                    >
                      <i className="ri-checkbox-circle-fill check-ind" /> Hadir
                    </button>
                    <button
                      type="button"
                      className={`choice-btn choice-warning${attStatus === "Izin" ? " active" : ""}`}
                      onClick={() => setAttStatus("Izin")}
                    >
                      <i className="ri-time-fill check-ind" /> Izin
                    </button>
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: "10px" }}>
                  <label className="form-label">Keterangan (Opsional)</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Contoh: Sakit / Izin keluarga / Hadir tepat waktu"
                    value={attKet}
                    onChange={(e) => setAttKet(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={onCloseEditAtt}
                >
                  <i className="ri-close-line" /> Batal
                </button>
                <button type="submit" className="btn btn-primary">
                  <i className="ri-save-3-fill" /> Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. MODAL EDIT DATA PEMBAYARAN (PELATIH — TANPA KETERANGAN) */}
      {editingPay && (
        <div
          className="modal-backdrop show"
          id="pay-edit-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseEditPay();
          }}
        >
          <div className="modal-box" style={{ maxWidth: "560px" }}>
            <div className="modal-header">
              <i className="ri-edit-2-fill" />
              <h3>Edit Data Pembayaran Anggota</h3>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onPreviewEditPay({
                  id: editingPay.id,
                  tanggalMulai: payDate,
                  bulan: payMonth,
                  tahun: payYear,
                  minggu: payMinggu,
                  pertemuan: payPert,
                  status: payStatus,
                });
              }}
            >
              <div className="modal-body">
                <div
                  style={{
                    background: "var(--blue-50)",
                    border: "1px solid #bfdbfe",
                    borderRadius: "10px",
                    padding: "10px 14px",
                    marginBottom: "14px",
                    fontSize: "0.86rem",
                    color: "var(--navy-900)",
                  }}
                >
                  <b>
                    <i
                      className="ri-user-3-fill"
                      style={{ color: "var(--blue-600)" }}
                    />{" "}
                    {editingPay.nama}
                  </b>{" "}
                  &mdash;{" "}
                  <span className="badge badge-info">{editingPay.kelas || "-"}</span>{" "}
                  &bull; <b>{formatRupiah(editingPay.nominal || 50000)}</b>
                </div>

                <div
                  className="form-grid"
                  style={{
                    gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
                    gap: "12px",
                  }}
                >
                  <div className="form-group">
                    <label className="form-label">Tanggal Mulai *</label>
                    <input
                      type="date"
                      className="form-control"
                      required
                      value={payDate}
                      onChange={(e) => {
                        const v = e.target.value;
                        setPayDate(v);
                        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) {
                          const [y, m] = v.split("-");
                          setPayYear(Number(y));
                          setPayMonth(Number(m));
                        }
                      }}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Bulan *</label>
                    <select
                      className="form-control"
                      required
                      value={payMonth}
                      onChange={(e) => setPayMonth(Number(e.target.value))}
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
                      required
                      value={payYear}
                      onChange={(e) => setPayYear(Number(e.target.value))}
                    >
                      {buildYears(payYear).map((y) => (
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
                      required
                      value={payMinggu}
                      onChange={(e) => setPayMinggu(e.target.value)}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={`Minggu ${n}`}>
                          Minggu {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Pertemuan Ke *</label>
                    <select
                      className="form-control"
                      required
                      value={payPert}
                      onChange={(e) => setPayPert(e.target.value)}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={`Pertemuan ${n}`}>
                          Pertemuan {n}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: "12px" }}>
                  <label className="form-label">Status Pembayaran *</label>
                  <div className="choice-group">
                    <button
                      type="button"
                      className={`choice-btn choice-success${payStatus === "Lunas" ? " active" : ""}`}
                      onClick={() => setPayStatus("Lunas")}
                    >
                      <i className="ri-checkbox-circle-fill check-ind" /> Lunas (Rp
                      50.000)
                    </button>
                    <button
                      type="button"
                      className={`choice-btn choice-danger${payStatus !== "Lunas" ? " active" : ""}`}
                      onClick={() => setPayStatus("Belum Lunas")}
                    >
                      <i className="ri-close-circle-fill check-ind" /> Belum Lunas
                      (Rp 50.000)
                    </button>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={onCloseEditPay}
                >
                  <i className="ri-close-line" /> Batal
                </button>
                <button type="submit" className="btn btn-primary">
                  <i className="ri-save-3-fill" /> Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. MODAL KONFIRMASI UMUM DI TENGAH LAYAR */}
      {confirmModal && (
        <div className="modal-backdrop show" id="confirm-modal">
          <div className="modal-box">
            <div className="modal-header">
              <i className="ri-checkbox-multiple-fill" />
              <h3>{confirmModal.title}</h3>
            </div>
            <div className="modal-body">
              <div className="confirm-notice">{confirmModal.subtitle}</div>
              <table className="summary-table">
                <tbody>
                  {confirmModal.rows.map(([label, val], idx) => (
                    <tr key={idx}>
                      <td>{label}</td>
                      <td>{val}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                disabled={confirmState !== "idle"}
                onClick={onCloseConfirm}
              >
                <i className="ri-close-line" /> Batal / Periksa Lagi
              </button>
              <button
                type="button"
                className={`btn ${confirmModal.isDanger ? "btn-danger" : "btn-primary"}${confirmState === "loading" ? " is-loading" : ""}${confirmState === "done" ? " btn-saved-ok" : ""}`}
                disabled={confirmState !== "idle"}
                onClick={handleConfirmOk}
              >
                {confirmState === "loading" ? (
                  <>
                    <i className="ri-loader-4-line spin-icon" />{" "}
                    {confirmModal.loadingText ||
                      (confirmModal.isDanger ? "Menghapus..." : "Menyimpan...")}
                  </>
                ) : confirmState === "done" ? (
                  <>
                    <i className="ri-checkbox-circle-fill" />{" "}
                    {confirmModal.successText || "Berhasil Disimpan"}
                  </>
                ) : confirmModal.okLabel ? (
                  confirmModal.okLabel
                ) : confirmModal.isDanger ? (
                  <>
                    <i className="ri-delete-bin-6-fill" /> Ya, Hapus Sekarang (OK)
                  </>
                ) : (
                  <>
                    <i className="ri-check-double-line" /> Ya, Sudah Benar (SIMPAN
                    / OK)
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. MODAL KONFIRMASI KELUAR / LOGOUT */}
      {showLogoutModal && (
        <div
          className="modal-backdrop show"
          id="logout-confirm-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCancelLogout();
          }}
        >
          <div
            className="modal-box"
            style={{ maxWidth: "420px", textAlign: "center" }}
          >
            <div
              className="modal-header"
              style={{
                background:
                  "linear-gradient(135deg, var(--navy-900), var(--rose-600))",
                justifyContent: "center",
              }}
            >
              <i className="ri-logout-box-r-line" />
              <h3>Konfirmasi Keluar</h3>
            </div>
            <div className="modal-body" style={{ padding: "22px 20px" }}>
              <div
                style={{
                  width: "58px",
                  height: "58px",
                  borderRadius: "50%",
                  background: "var(--rose-50)",
                  color: "var(--rose-600)",
                  border: "2px solid #fecdd3",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1.8rem",
                  margin: "0 auto 12px",
                }}
              >
                <i className="ri-question-mark" />
              </div>
              <h4
                style={{
                  fontSize: "1.06rem",
                  fontWeight: 800,
                  color: "var(--navy-900)",
                  marginBottom: "6px",
                }}
              >
                Apakah Anda yakin keluar?
              </h4>
              <p
                style={{
                  fontSize: "0.83rem",
                  color: "var(--slate-600)",
                  lineHeight: 1.55,
                }}
              >
                {currentUser?.nama ? (
                  <>
                    Anda sedang masuk sebagai <b>{currentUser.nama}</b> (
                    {currentUser.role === "pelatih"
                      ? "Pelatih / Admin"
                      : "Anggota"}
                    ). Pilih <b>Ya, Keluar</b> untuk keluar ke halaman login, atau{" "}
                    <b>Tidak</b> untuk tetap di halaman ini.
                  </>
                ) : (
                  <>
                    Pilih <b>Ya, Keluar</b> untuk langsung keluar ke halaman login,
                    atau <b>Tidak</b> untuk tetap berada di halaman web.
                  </>
                )}
              </p>
            </div>
            <div
              className="modal-footer"
              style={{ justifyContent: "center", gap: "10px" }}
            >
              <button
                type="button"
                className="btn btn-outline"
                style={{ minWidth: "120px", justifyContent: "center" }}
                onClick={onCancelLogout}
              >
                <i className="ri-close-line" /> Tidak
              </button>
              <button
                type="button"
                className="btn btn-danger"
                style={{ minWidth: "130px", justifyContent: "center" }}
                onClick={onConfirmLogout}
              >
                <i className="ri-logout-box-r-line" /> Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. MODAL LUPA USERNAME / PASSWORD ANGGOTA */}
      {showForgotModal && (
        <div className="modal-backdrop show" id="forgot-modal">
          <div className="modal-box">
            <div className="modal-header">
              <i className="ri-key-2-fill" />
              <h3>Lupa Username / Password Anggota</h3>
            </div>
            <div className="modal-body">
              <div
                style={{
                  background: "var(--amber-50)",
                  border: "1.5px solid #fcd34d",
                  color: "#78350f",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  fontSize: "0.83rem",
                  fontWeight: 700,
                  marginBottom: "14px",
                  lineHeight: 1.5,
                }}
              >
                <i className="ri-error-warning-fill" /> PEMBERITAHUAN PENTING:
                <br />
                Ketika anggota lupa username atau password,{" "}
                <b>hanya Admin / Pelatih yang bisa mengganti username dan password</b>
                . Silakan kirim pemberitahuan ke Admin di bawah ini.
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (forgotBusy) return;
                  setForgotBusy(true);
                  try {
                    await onSubmitForgot({
                      namaAnggota: forgotNama.trim(),
                      noTelp: forgotTelp.trim(),
                      keterangan: forgotKet.trim(),
                    });
                    setForgotNama("");
                    setForgotTelp("");
                    setForgotQuickId("");
                    onCloseForgot();
                  } finally {
                    setForgotBusy(false);
                  }
                }}
              >
                <div className="form-group">
                  <label className="form-label">
                    Pilih Nama Anda dari Daftar (Opsional — Memudahkan Admin)
                  </label>
                  <select
                    className="form-control"
                    value={forgotQuickId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForgotQuickId(val);
                      const m = members.find((x) => x.id === val);
                      if (m) {
                        setForgotNama(m.nama);
                        if (m.noTelp) setForgotTelp(m.noTelp);
                      }
                    }}
                  >
                    <option value="">
                      -- Pilih Nama Anggota atau Ketik Manual di Bawah --
                    </option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nama} ({m.kelas})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Nama Lengkap Anggota *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Masukkan nama lengkap Anda..."
                    required
                    value={forgotNama}
                    onChange={(e) => setForgotNama(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Nomor WhatsApp / Telepon Aktif *
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Contoh: 08123456789"
                    required
                    value={forgotTelp}
                    onChange={(e) => setForgotTelp(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Pesan untuk Admin / Pelatih</label>
                  <input
                    type="text"
                    className="form-control"
                    value={forgotKet}
                    onChange={(e) => setForgotKet(e.target.value)}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: "10px",
                    marginTop: "16px",
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={onCloseForgot}
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={forgotBusy}
                    className={`btn btn-primary${forgotBusy ? " is-loading" : ""}`}
                  >
                    {forgotBusy ? (
                      <>
                        <i className="ri-loader-4-line spin-icon" /> Mengirim...
                      </>
                    ) : (
                      <>
                        <i className="ri-send-plane-fill" /> Kirim Pemberitahuan
                        ke Admin
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* 8. MODAL PUSAT PEMBERITAHUAN ADMIN */}
      {showNotifModal && (
        <div
          className="modal-backdrop show"
          id="notif-center-modal"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseNotif();
          }}
        >
          <div className="modal-box" style={{ maxWidth: "620px" }}>
            <div className="modal-header">
              <i className="ri-notification-3-fill" />
              <h3>Pusat Pemberitahuan Admin / Pelatih</h3>
            </div>
            <div className="modal-body">
              {/* Laporan Ketidaksesuaian */}
              <div style={{ marginBottom: "16px" }}>
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "0.9rem",
                    color: "var(--navy-900)",
                    marginBottom: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span>
                    <i
                      className="ri-feedback-fill"
                      style={{ color: "var(--rose-600)" }}
                    />{" "}
                    Laporan Ketidaksesuaian Data ({pendingReports.length})
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      onCloseNotif();
                      onNavigateView("coach-accounts");
                    }}
                  >
                    Buka Laporan &rarr;
                  </button>
                </div>
                {pendingReports.length === 0 ? (
                  <div
                    style={{
                      padding: "10px 12px",
                      background: "var(--slate-50)",
                      borderRadius: "10px",
                      fontSize: "0.82rem",
                      color: "var(--slate-500)",
                    }}
                  >
                    Tidak ada laporan ketidaksesuaian yang menunggu.
                  </div>
                ) : (
                  pendingReports.map((rep) => (
                    <div
                      key={rep.id}
                      style={{
                        padding: "10px 14px",
                        background: "var(--rose-50)",
                        border: "1px solid #fecdd3",
                        borderRadius: "10px",
                        marginBottom: "8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ fontSize: "0.82rem" }}>
                        <b>{rep.namaAnggota}</b> ({rep.kelas || "-"}) &mdash;{" "}
                        <span className="badge badge-danger">{rep.kategori}</span>
                        <br />
                        <span>
                          <b>
                            {MONTH_NAMES[(Number(rep.bulan) || 1) - 1]} {rep.tahun}{" "}
                            ({rep.pertemuan})
                          </b>
                          : {rep.keterangan}
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            onCloseNotif();
                            onOpenReportTarget(rep.id);
                          }}
                        >
                          <i className="ri-edit-2-fill" /> Cek &amp; Perbaiki Data
                        </button>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => onMarkReportDone(rep.id)}
                        >
                          <i className="ri-check-double-line" /> Sudah Diperbaiki
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Pendaftaran Baru */}
              <div style={{ marginBottom: "16px" }}>
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "0.9rem",
                    color: "var(--navy-900)",
                    marginBottom: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span>
                    <i
                      className="ri-user-add-fill"
                      style={{ color: "var(--blue-600)" }}
                    />{" "}
                    Pendaftaran Akun Baru Menunggu ACC ({pendingRegs.length})
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      onCloseNotif();
                      onNavigateView("coach-accounts");
                    }}
                  >
                    Buka Akun Admin &rarr;
                  </button>
                </div>
                {pendingRegs.length === 0 ? (
                  <div
                    style={{
                      padding: "10px 12px",
                      background: "var(--slate-50)",
                      borderRadius: "10px",
                      fontSize: "0.82rem",
                      color: "var(--slate-500)",
                    }}
                  >
                    Tidak ada pendaftaran anggota baru yang menunggu ACC Admin.
                  </div>
                ) : (
                  pendingRegs.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        padding: "10px 14px",
                        background: "var(--emerald-50)",
                        border: "1px solid #6ee7b7",
                        borderRadius: "10px",
                        marginBottom: "8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ fontSize: "0.82rem" }}>
                        <b>{m.nama}</b> &mdash; Kelas <b>{m.kelas}</b> ({m.noTelp})
                        <br />
                        <span>
                          Username: <code>{m.username}</code> | Pass:{" "}
                          <code>{m.password}</code>
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "6px" }}>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => onApproveMember(m.id)}
                        >
                          <i className="ri-check-double-line" /> ACC / Beri Akses
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => onDeleteMember(m.id)}
                        >
                          <i className="ri-delete-bin-line" /> Tolak
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Lupa Password */}
              <div style={{ marginBottom: "16px" }}>
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "0.9rem",
                    color: "var(--navy-900)",
                    marginBottom: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span>
                    <i
                      className="ri-key-2-fill"
                      style={{ color: "var(--amber-600)" }}
                    />{" "}
                    Permintaan Lupa Username / Password ({pendingResets.length})
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      onCloseNotif();
                      onNavigateView("coach-accounts");
                    }}
                  >
                    Buka Akun Admin &rarr;
                  </button>
                </div>
                {pendingResets.length === 0 ? (
                  <div
                    style={{
                      padding: "10px 12px",
                      background: "var(--slate-50)",
                      borderRadius: "10px",
                      fontSize: "0.82rem",
                      color: "var(--slate-500)",
                    }}
                  >
                    Tidak ada permintaan lupa password yang menunggu.
                  </div>
                ) : (
                  pendingResets.map((r) => (
                    <div
                      key={r.id}
                      style={{
                        padding: "10px 14px",
                        background: "var(--amber-50)",
                        border: "1px solid #fcd34d",
                        borderRadius: "10px",
                        marginBottom: "8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ fontSize: "0.82rem" }}>
                        <b>{r.namaAnggota}</b> ({r.noTelp}) &mdash;{" "}
                        <span style={{ color: "var(--slate-500)" }}>{r.waktu}</span>
                        <br />
                        <span>{r.keterangan}</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          onCloseNotif();
                          onSelectResetMember(r.id);
                        }}
                      >
                        <i className="ri-key-2-line" /> Pilih &amp; Reset
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Bukti Transfer Masuk */}
              <div>
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: "0.9rem",
                    color: "var(--navy-900)",
                    marginBottom: "8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span>
                    <i
                      className="ri-secure-payment-fill"
                      style={{ color: "var(--emerald-600)" }}
                    />{" "}
                    Kiriman Bukti Transfer Masuk ({pendingTfs.length})
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      onCloseNotif();
                      onOpenPaymentVerify();
                    }}
                  >
                    Buka Bukti TF &rarr;
                  </button>
                </div>
                {pendingTfs.length === 0 ? (
                  <div
                    style={{
                      padding: "10px 12px",
                      background: "var(--slate-50)",
                      borderRadius: "10px",
                      fontSize: "0.82rem",
                      color: "var(--slate-500)",
                    }}
                  >
                    Tidak ada bukti transfer baru yang menunggu verifikasi.
                  </div>
                ) : (
                  pendingTfs.map((t) => (
                    <div
                      key={t.id}
                      style={{
                        padding: "10px 14px",
                        background: "var(--blue-50)",
                        border: "1px solid #bfdbfe",
                        borderRadius: "10px",
                        marginBottom: "8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ fontSize: "0.82rem" }}>
                        <b>{t.nama}</b> ({t.kelas}) &mdash;{" "}
                        <b>{formatRupiah(t.nominal)}</b>
                        <br />
                        <span>
                          {MONTH_NAMES[(t.bulan || 1) - 1]} {t.tahun} ({t.metode})
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={() => {
                          onCloseNotif();
                          onOpenPaymentVerify();
                        }}
                      >
                        <i className="ri-check-double-line" /> Cek &amp; Verifikasi
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={onSyncNow}
              >
                <i className="ri-refresh-line" /> Segarkan Data
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onCloseNotif}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
