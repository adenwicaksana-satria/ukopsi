"use client";

import React, { useEffect, useMemo, useState } from "react";
import PaginationBar, { paginateList } from "@/components/PaginationBar";
import {
  MONTH_NAMES,
  formatJakartaDate,
  getMingguLabel,
  getPertemuanLabel,
  matchMemberRecord,
} from "@/lib/date";
import type { AttendanceRecord, MemberRecord } from "@/lib/types";

export interface CoachAttendancePrefill {
  memberId?: string;
  bulan?: number;
  tahun?: number;
  minggu?: string;
  pertemuan?: string;
  ts: number;
}

interface CoachAttendanceViewProps {
  activeTab: "input" | "history";
  members: MemberRecord[];
  attendance: AttendanceRecord[];
  prefill?: CoachAttendancePrefill | null;
  isSaving?: boolean;
  onSyncNow: () => Promise<void>;
  onPreviewSaveBatch: (
    records: AttendanceRecord[],
    meta: {
      tanggal: string;
      bulan: number;
      tahun: number;
      minggu: string;
      pertemuan: string;
      hadirCount: number;
      izinCount: number;
    }
  ) => void;
  onOpenEditModal: (rec: AttendanceRecord) => void;
  onPreviewDeleteAttendance: (attId: string) => void;
}

export default function CoachAttendanceView({
  activeTab,
  members,
  attendance,
  prefill,
  isSaving = false,
  onSyncNow,
  onPreviewSaveBatch,
  onOpenEditModal,
  onPreviewDeleteAttendance,
}: CoachAttendanceViewProps) {
  const now = new Date();
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  // Input form state
  const [inputDate, setInputDate] = useState(() => formatJakartaDate());
  const [inputMonth, setInputMonth] = useState(curMonth);
  const [inputYear, setInputYear] = useState(curYear);
  const [inputMemberFilter, setInputMemberFilter] = useState("ALL");
  const [inputMinggu, setInputMinggu] = useState("Minggu 1");
  const [inputPertemuan, setInputPertemuan] = useState("Pertemuan 1");
  const [drafts, setDrafts] = useState<
    Record<string, { status: string; keterangan: string }>
  >({});
  const [formPage, setFormPage] = useState(1);
  const [formPageSize, setFormPageSize] = useState(5);

  // History filter state
  const [histMember, setHistMember] = useState("ALL");
  const [histMinggu, setHistMinggu] = useState("ALL");
  const [histStartMonth, setHistStartMonth] = useState(1);
  const [histEndMonth, setHistEndMonth] = useState(12);
  const [histYear, setHistYear] = useState(curYear);
  const [histPage, setHistPage] = useState(1);
  const [histPageSize, setHistPageSize] = useState(5);
  const [syncing, setSyncing] = useState(false);

  // Apply prefill (from report "Cek di Absensi")
  useEffect(() => {
    if (!prefill) return;
    if (prefill.memberId) {
      setInputMemberFilter(prefill.memberId);
      setHistMember(prefill.memberId);
    }
    if (prefill.bulan) setInputMonth(prefill.bulan);
    if (prefill.tahun) {
      setInputYear(prefill.tahun);
      setHistYear(prefill.tahun);
    }
    if (prefill.minggu && prefill.minggu !== "Semua Minggu") {
      setInputMinggu(prefill.minggu);
    }
    if (prefill.pertemuan && prefill.pertemuan !== "Semua Pertemuan") {
      setInputPertemuan(prefill.pertemuan);
    }
  }, [prefill]);

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = curYear - 2; y <= curYear + 2; y++) arr.push(y);
    return arr;
  }, [curYear]);

  const slotKey = (memId: string) =>
    `${inputMonth}-${inputYear}-${getMingguLabel(inputMinggu)}-${getPertemuanLabel(
      inputPertemuan
    )}-${memId}`;

  const findExistingSlot = (m: MemberRecord) => {
    const exact = attendance.find(
      (a) =>
        Number(a.bulan) === inputMonth &&
        Number(a.tahun) === inputYear &&
        getMingguLabel(a) === getMingguLabel(inputMinggu) &&
        getPertemuanLabel(a) === getPertemuanLabel(inputPertemuan) &&
        matchMemberRecord(a, m)
    );
    if (exact) return exact;
    return (
      attendance.find(
        (a) =>
          !a._hasExplicitMinggu &&
          Number(a.bulan) === inputMonth &&
          Number(a.tahun) === inputYear &&
          getPertemuanLabel(a) === getPertemuanLabel(inputPertemuan) &&
          matchMemberRecord(a, m)
      ) || null
    );
  };

  const activeMembers = useMemo(() => {
    let list = members.filter((m) => m.status === "Aktif");
    if (inputMemberFilter !== "ALL") {
      list = members.filter((m) => m.id === inputMemberFilter);
    }
    return list;
  }, [members, inputMemberFilter]);

  const getRowValues = (m: MemberRecord) => {
    const k = slotKey(m.id);
    const existing = findExistingSlot(m);
    const d = drafts[k];
    return {
      status: d?.status ?? existing?.status ?? "Hadir",
      keterangan: d?.keterangan ?? existing?.keterangan ?? "",
    };
  };

  const setRowDraft = (
    m: MemberRecord,
    patch: { status?: string; keterangan?: string }
  ) => {
    const k = slotKey(m.id);
    const cur = getRowValues(m);
    setDrafts((prev) => ({
      ...prev,
      [k]: {
        status: patch.status ?? cur.status,
        keterangan: patch.keterangan ?? cur.keterangan,
      },
    }));
  };

  const markAllHadir = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      activeMembers.forEach((m) => {
        const k = slotKey(m.id);
        const cur = getRowValues(m);
        next[k] = { status: "Hadir", keterangan: cur.keterangan };
      });
      return next;
    });
  };

  const handleSaveBatch = () => {
    if (isSaving) return;
    const records: AttendanceRecord[] = activeMembers.map((m) => {
      const existing = findExistingSlot(m);
      const vals = getRowValues(m);
      return {
        id:
          existing?.id ||
          "ABS-" + Math.floor(100000 + Math.random() * 900000),
        tanggal: inputDate,
        bulan: inputMonth,
        tahun: inputYear,
        minggu: inputMinggu,
        pertemuan: inputPertemuan,
        _hasExplicitMinggu: true,
        idAnggota: m.id,
        nama: m.nama,
        kelas: m.kelas,
        status: vals.status,
        keterangan: vals.keterangan,
        updatedAt: new Date().toISOString(),
      };
    });

    const hadirCount = records.filter((r) => r.status === "Hadir").length;
    const izinCount = records.filter((r) => r.status === "Izin").length;

    onPreviewSaveBatch(records, {
      tanggal: inputDate,
      bulan: inputMonth,
      tahun: inputYear,
      minggu: inputMinggu,
      pertemuan: inputPertemuan,
      hadirCount,
      izinCount,
    });
  };

  const formPg = paginateList(activeMembers, formPage, formPageSize);

  // History filtered list
  const histFiltered = useMemo(() => {
    const minM = Math.min(histStartMonth, histEndMonth);
    const maxM = Math.max(histStartMonth, histEndMonth);
    return [...attendance].reverse().filter((a) => {
      const matchM =
        histMember === "ALL" || matchMemberRecord(a, histMember, members);
      const matchW =
        histMinggu === "ALL" || getMingguLabel(a) === histMinggu;
      const matchY = Number(a.tahun) === histYear;
      const matchMonth = Number(a.bulan) >= minM && Number(a.bulan) <= maxM;
      return matchM && matchW && matchY && matchMonth;
    });
  }, [
    attendance,
    histMember,
    histMinggu,
    histStartMonth,
    histEndMonth,
    histYear,
    members,
  ]);

  const histPg = paginateList(histFiltered, histPage, histPageSize);

  const headerIcon =
    activeTab === "input" ? "ri-calendar-check-fill" : "ri-filter-3-fill";
  const headerStep =
    activeTab === "input" ? "Absensi • Input" : "Absensi • Data & Edit";
  const headerTitle =
    activeTab === "input" ? "Input Absensi" : "Data & Edit Absensi";

  return (
    <section id="view-coach-attendance" className="app-view">
      {/* Header Biru Aktif Tunggal */}
      <div className="pay-active-header" id="att-active-header">
        <span className="subtab-ico">
          <i className={headerIcon} />
        </span>
        <span className="subtab-text">
          <span className="subtab-step">{headerStep}</span>
          <span className="subtab-title">{headerTitle}</span>
        </span>
      </div>

      {/* Panel Input Absensi */}
      {activeTab === "input" && (
        <div id="sec-att-input" className="card pay-panel-anim">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-calendar-check-fill" /> Input &amp; Edit Kehadiran
              Latihan Anggota
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={markAllHadir}
              >
                <i className="ri-check-double-line" /> Tandai Semua Hadir
              </button>
            </div>
          </div>

          <div className="form-grid" style={{ marginBottom: "16px" }}>
            <div className="form-group">
              <label className="form-label">Tanggal Latihan</label>
              <input
                type="date"
                className="form-control"
                value={inputDate}
                onChange={(e) => {
                  const v = e.target.value;
                  setInputDate(v);
                  const parts = v.split("-");
                  if (parts.length === 3) {
                    setInputYear(Number(parts[0]));
                    setInputMonth(Number(parts[1]));
                  }
                }}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Bulan</label>
              <select
                className="form-control"
                value={inputMonth}
                onChange={(e) => setInputMonth(Number(e.target.value))}
              >
                {MONTH_NAMES.map((mn, i) => (
                  <option key={mn} value={i + 1}>
                    {mn}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Tahun</label>
              <select
                className="form-control"
                value={inputYear}
                onChange={(e) => setInputYear(Number(e.target.value))}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Filter Anggota Saat Input</label>
              <select
                className="form-control"
                value={inputMemberFilter}
                onChange={(e) => {
                  setInputMemberFilter(e.target.value);
                  setFormPage(1);
                }}
              >
                <option value="ALL">Semua Anggota</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama} ({m.kelas})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Pilihan Minggu Ke 1 - 5 */}
          <div className="form-group" style={{ marginBottom: "14px" }}>
            <label className="form-label">
              Pilih Minggu Ke Berapa (Klik untuk memilih Minggu 1 - 5)
            </label>
            <div className="choice-group">
              {["Minggu 1", "Minggu 2", "Minggu 3", "Minggu 4", "Minggu 5"].map(
                (w) => (
                  <button
                    key={w}
                    type="button"
                    className={`choice-btn ${inputMinggu === w ? "active" : ""}`}
                    onClick={() => setInputMinggu(w)}
                  >
                    <i className="ri-checkbox-circle-fill check-ind" /> {w}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Pilihan Pertemuan 1 - 5 */}
          <div className="form-group" style={{ marginBottom: "16px" }}>
            <label className="form-label">
              Pilih Pertemuan Mingguan (Klik untuk memilih pertemuan)
            </label>
            <div className="choice-group">
              {[
                "Pertemuan 1",
                "Pertemuan 2",
                "Pertemuan 3",
                "Pertemuan 4",
                "Pertemuan 5",
              ].map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`choice-btn ${inputPertemuan === p ? "active" : ""}`}
                  onClick={() => setInputPertemuan(p)}
                >
                  <i className="ri-checkbox-circle-fill check-ind" /> {p}
                </button>
              ))}
            </div>
          </div>

          <div className="table-responsive long-list-wrap">
            <table>
              <thead>
                <tr>
                  <th>No</th>
                  <th>Nama Anggota</th>
                  <th>Kelas</th>
                  <th>Pilih Status Kehadiran (Klik Tombol)</th>
                  <th>Keterangan (Opsional)</th>
                </tr>
              </thead>
              <tbody>
                {formPg.slice.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      style={{ textAlign: "center", color: "var(--slate-400)" }}
                    >
                      Tidak ada anggota aktif untuk diabsen
                    </td>
                  </tr>
                ) : (
                  formPg.slice.map((m, idx) => {
                    const vals = getRowValues(m);
                    return (
                      <tr key={m.id}>
                        <td>{formPg.startIdx + idx + 1}</td>
                        <td>
                          <b>{m.nama}</b>
                        </td>
                        <td>
                          <span className="badge badge-info">{m.kelas}</span>
                        </td>
                        <td>
                          <div className="choice-group">
                            <button
                              type="button"
                              className={`choice-btn choice-success btn-sm ${
                                vals.status === "Hadir" ? "active" : ""
                              }`}
                              onClick={() =>
                                setRowDraft(m, { status: "Hadir" })
                              }
                            >
                              <i className="ri-checkbox-circle-fill check-ind" />{" "}
                              HADIR
                            </button>
                            <button
                              type="button"
                              className={`choice-btn choice-warning btn-sm ${
                                vals.status === "Izin" ? "active" : ""
                              }`}
                              onClick={() => setRowDraft(m, { status: "Izin" })}
                            >
                              <i className="ri-time-fill check-ind" /> IZIN
                            </button>
                          </div>
                        </td>
                        <td>
                          <input
                            type="text"
                            className="form-control"
                            style={{ padding: "7px 10px", fontSize: "0.82rem" }}
                            placeholder="Ket: Tepat waktu / Sakit / Acara"
                            value={vals.keterangan}
                            onChange={(e) =>
                              setRowDraft(m, { keterangan: e.target.value })
                            }
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            total={formPg.total}
            page={formPg.page}
            pageSize={formPg.pageSize}
            isCoach
            onPageChange={setFormPage}
            onPageSizeChange={(sz) => {
              setFormPageSize(sz);
              setFormPage(1);
            }}
          />

          <div
            style={{
              marginTop: "16px",
              display: "flex",
              justifyContent: "flex-end",
              gap: "10px",
            }}
          >
            <button
              type="button"
              className="btn btn-primary"
              disabled={activeMembers.length === 0 || isSaving}
              onClick={handleSaveBatch}
            >
              <i className="ri-save-3-fill" />{" "}
              {isSaving ? "Menyimpan..." : "Simpan Absensi Pertemuan Ini"}
            </button>
          </div>
        </div>
      )}

      {/* Panel Data & Edit Absensi */}
      {activeTab === "history" && (
        <div id="sec-att-history" className="card pay-panel-anim">
          <div className="card-header">
            <div className="card-title">
              <i className="ri-filter-3-fill" /> Data Absensi &amp; Edit
              Kehadiran (Filter Per Anggota / Semua Anggota &amp; Rentang Bulan)
            </div>
          </div>

          <div
            className="form-grid"
            style={{
              gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))",
              gap: "12px",
              marginBottom: "16px",
            }}
          >
            <div className="form-group">
              <label className="form-label">Filter Nama Anggota</label>
              <select
                className="form-control"
                value={histMember}
                onChange={(e) => {
                  setHistMember(e.target.value);
                  setHistPage(1);
                }}
              >
                <option value="ALL">Semua Anggota</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama} ({m.kelas})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Filter Minggu Ke</label>
              <select
                className="form-control"
                value={histMinggu}
                onChange={(e) => {
                  setHistMinggu(e.target.value);
                  setHistPage(1);
                }}
              >
                <option value="ALL">Semua Minggu</option>
                {[
                  "Minggu 1",
                  "Minggu 2",
                  "Minggu 3",
                  "Minggu 4",
                  "Minggu 5",
                ].map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Dari Bulan</label>
              <select
                className="form-control"
                value={histStartMonth}
                onChange={(e) => {
                  setHistStartMonth(Number(e.target.value));
                  setHistPage(1);
                }}
              >
                {MONTH_NAMES.map((mn, i) => (
                  <option key={mn} value={i + 1}>
                    {mn}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Sampai Bulan</label>
              <select
                className="form-control"
                value={histEndMonth}
                onChange={(e) => {
                  setHistEndMonth(Number(e.target.value));
                  setHistPage(1);
                }}
              >
                {MONTH_NAMES.map((mn, i) => (
                  <option key={mn} value={i + 1}>
                    {mn}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Tahun</label>
              <select
                className="form-control"
                value={histYear}
                onChange={(e) => {
                  setHistYear(Number(e.target.value));
                  setHistPage(1);
                }}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div
              className="form-group"
              style={{ display: "flex", alignItems: "flex-end" }}
            >
              <button
                type="button"
                className="btn btn-primary"
                style={{
                  width: "100%",
                  justifyContent: "center",
                  height: "42px",
                  fontWeight: 800,
                }}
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
                {syncing ? "Memuat..." : "Tampilkan"}
              </button>
            </div>
          </div>

          <div className="table-responsive long-list-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Bulan / Tahun</th>
                  <th>Minggu Ke</th>
                  <th>Pertemuan</th>
                  <th>Nama Anggota</th>
                  <th>Kelas</th>
                  <th>Status</th>
                  <th>Keterangan</th>
                  <th>Aksi (Edit / Hapus)</th>
                </tr>
              </thead>
              <tbody>
                {histPg.slice.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      style={{ textAlign: "center", color: "var(--slate-400)" }}
                    >
                      Tidak ada data absensi pada rentang filter tersebut
                    </td>
                  </tr>
                ) : (
                  histPg.slice.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <b>{a.tanggal || "-"}</b>
                      </td>
                      <td>
                        {MONTH_NAMES[(Number(a.bulan) || 1) - 1]} {a.tahun}
                      </td>
                      <td>
                        <span className="badge badge-purple">
                          {getMingguLabel(a)}
                        </span>
                      </td>
                      <td>
                        <span className="badge badge-info">
                          {getPertemuanLabel(a)}
                        </span>
                      </td>
                      <td>
                        <b>{a.nama}</b>
                      </td>
                      <td>{a.kelas}</td>
                      <td>
                        <span
                          className={`badge ${
                            a.status === "Hadir"
                              ? "badge-success"
                              : "badge-warning"
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td>{a.keterangan || "-"}</td>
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
                            onClick={() => onOpenEditModal(a)}
                          >
                            <i className="ri-edit-2-fill" /> Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => onPreviewDeleteAttendance(a.id)}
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
            total={histPg.total}
            page={histPg.page}
            pageSize={histPg.pageSize}
            isCoach
            onPageChange={setHistPage}
            onPageSizeChange={(sz) => {
              setHistPageSize(sz);
              setHistPage(1);
            }}
          />
        </div>
      )}
    </section>
  );
}
