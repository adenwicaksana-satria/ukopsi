"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  logoutAction,
  registerMemberAction,
  resolveForgotPasswordRequest,
  submitForgotPasswordRequest,
  updateAdminAccount,
} from "@/actions/auth";
import {
  deleteAttendanceData,
  saveAttendanceBatch,
} from "@/actions/attendance";
import {
  approveMemberRegistration,
  deleteMemberData,
  saveMemberData,
} from "@/actions/members";
import { deletePaymentData, savePaymentBatch } from "@/actions/payments";
import {
  resolveMemberDiscrepancyReport,
  submitMemberDiscrepancyReport,
} from "@/actions/reports";
import { saveAppSettings } from "@/actions/settings";
import {
  deleteTransferProof,
  getTransferProofImage,
  submitTransferProof,
  verifyTransferProof,
} from "@/actions/transfers";
import LoginScreen from "@/components/auth/LoginScreen";
import WelcomeScreen from "@/components/auth/WelcomeScreen";
import AppModals, {
  type ConfirmModalConfig,
  type RegDraft,
} from "@/components/modals/AppModals";
import CoachAccountsView from "@/components/coach/CoachAccountsView";
import CoachAttendanceView, {
  type CoachAttendancePrefill,
} from "@/components/coach/CoachAttendanceView";
import CoachDashboardView from "@/components/coach/CoachDashboardView";
import CoachMembersView from "@/components/coach/CoachMembersView";
import CoachPaymentsView, {
  type CoachPaymentPrefill,
} from "@/components/coach/CoachPaymentsView";
import CoachRekapView from "@/components/coach/CoachRekapView";
import CoachSettingsView from "@/components/coach/CoachSettingsView";
import MemberAccountView from "@/components/member/MemberAccountView";
import MemberAttendanceView from "@/components/member/MemberAttendanceView";
import MemberDashboardView, {
  type MemberReportPreset,
} from "@/components/member/MemberDashboardView";
import MemberPaymentsView from "@/components/member/MemberPaymentsView";
import MemberReportView from "@/components/member/MemberReportView";
import MemberTransferView from "@/components/member/MemberTransferView";
import {
  DEFAULT_LOGO_PATH,
  MONTH_NAMES,
  formatRupiah,
  getMingguLabel,
  getPertemuanLabel,
  matchMemberRecord,
} from "@/lib/date";
import {
  buildPaymentKey,
  computeAttendancePaymentSyncPlan,
  findPaymentsByKey,
  pickPreferredPayment,
} from "@/lib/paymentSync";
import type {
  AdminRecord,
  AppSettings,
  AttendancePaymentSyncSummary,
  AttendanceRecord,
  BootstrapPayload,
  DataReportRecord,
  MemberRecord,
  PaymentRecord,
  ResetRequestRecord,
  SessionUser,
  TransferRecord,
} from "@/lib/types";

const VIEW_TITLES: Record<string, string> = {
  "coach-dashboard": "Dashboard Statistik Pelatih",
  "coach-members": "Daftar Anggota UKOPSI PANONGAN",
  "coach-attendance": "Absensi Anggota & Edit Kehadiran",
  "coach-rekap": "Rekap Absensi Bulanan & Tahunan",
  "coach-payments": "Pembayaran Latihan (Rp 50.000 / Minggu)",
  "coach-accounts": "Manajemen Akun Admin & Anggota",
  "coach-settings": "Pengaturan Identitas Team",
  "member-dashboard": "Halaman Utama Anggota",
  "member-attendance": "Lihat Absensi & Cetak Rekap",
  "member-payments": "Cek Status & Cetak Bukti Pembayaran",
  "member-transfer": "Upload Bukti Transfer Pembayaran",
  "member-report": "Lapor Ketidaksesuaian Data Pembayaran / Latihan",
  "member-account": "Pengaturan Akun & Foto Profil",
};

interface ToastItem {
  id: number;
  msg: string;
}

export default function UkopsiApp({
  initialBootstrap,
}: {
  initialBootstrap: BootstrapPayload;
}) {
  // Core state
  const [settings, setSettings] = useState<AppSettings>(
    initialBootstrap.settings
  );
  const [admins, setAdmins] = useState<AdminRecord[]>(
    initialBootstrap.admins || []
  );
  const [members, setMembers] = useState<MemberRecord[]>(
    initialBootstrap.members || []
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(
    initialBootstrap.attendance || []
  );
  const [payments, setPayments] = useState<PaymentRecord[]>(
    initialBootstrap.payments || []
  );
  const [transfers, setTransfers] = useState<TransferRecord[]>(
    initialBootstrap.transfers || []
  );
  const [resetRequests, setResetRequests] = useState<ResetRequestRecord[]>(
    initialBootstrap.resetRequests || []
  );
  const [dataReports, setDataReports] = useState<DataReportRecord[]>(
    initialBootstrap.dataReports || []
  );
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(
    initialBootstrap.sessionUser || null
  );
  const serverRevRef = useRef<string>(initialBootstrap.serverRev || "");

  // Navigation state
  const [unauthScreen, setUnauthScreen] = useState<"welcome" | "login">(
    "welcome"
  );
  const [loginInitialTab, setLoginInitialTab] = useState<
    "pelatih" | "anggota" | "register"
  >("pelatih");
  const [activeView, setActiveView] = useState<string>(() =>
    initialBootstrap.sessionUser?.role === "anggota"
      ? "member-dashboard"
      : "coach-dashboard"
  );
  const [activeMembersTab, setActiveMembersTab] = useState<"list" | "add">(
    "list"
  );
  const [activeAttendanceTab, setActiveAttendanceTab] = useState<
    "input" | "rekap" | "history"
  >("input");
  const [activePaymentTab, setActivePaymentTab] = useState<
    "input" | "history" | "check" | "tf"
  >("input");
  const [openSubmenu, setOpenSubmenu] = useState<
    "members" | "attendance" | "payments" | null
  >(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Sync indicator & scroll-to-top
  const [syncText, setSyncText] = useState("Terhubung Database Cloud");
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSyncSaving, setIsSyncSaving] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Prefills & presets
  const [attPrefill, setAttPrefill] = useState<CoachAttendancePrefill | null>(
    null
  );
  const [payPrefill, setPayPrefill] = useState<CoachPaymentPrefill | null>(
    null
  );
  const [reportPreset, setReportPreset] = useState<MemberReportPreset | null>(
    null
  );
  const [preselectResetMemberId, setPreselectResetMemberId] = useState<
    string | null
  >(null);

  // Modals state
  const [confirmModal, setConfirmModal] = useState<ConfirmModalConfig | null>(
    null
  );
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [regDraft, setRegDraft] = useState<RegDraft | null>(null);
  const [regCreatedInfo, setRegCreatedInfo] = useState<{
    nama: string;
    kelas: string;
    username: string;
    noTelp?: string;
  } | null>(null);
  const [pendingBannerHtml, setPendingBannerHtml] = useState("");
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [editingAtt, setEditingAtt] = useState<AttendanceRecord | null>(null);
  const [editingPay, setEditingPay] = useState<PaymentRecord | null>(null);
  const [showNotifModal, setShowNotifModal] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(1);

  const showToast = useCallback((msg: string) => {
    const id = toastSeq.current++;
    setToasts((prev) => [...prev, { id, msg }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Apply bootstrap payload
  const applyBootstrap = useCallback((data: BootstrapPayload) => {
    if (!data || !data.ok) return;
    if (data.serverRev) serverRevRef.current = data.serverRev;
    if (data.unchanged) return;
    if (data.settings) setSettings(data.settings);
    if (Array.isArray(data.admins)) setAdmins(data.admins);
    if (Array.isArray(data.members)) setMembers(data.members);
    if (Array.isArray(data.attendance)) setAttendance(data.attendance);
    if (Array.isArray(data.payments)) setPayments(data.payments);
    if (Array.isArray(data.transfers)) {
      setTransfers((prev) => {
        const cachedImgs = new Map<string, string>();
        prev.forEach((t) => {
          if (t.buktiBase64) cachedImgs.set(t.id, t.buktiBase64);
        });
        return data.transfers.map((t) => ({
          ...t,
          buktiBase64: t.buktiBase64 || cachedImgs.get(t.id) || "",
        }));
      });
    }
    if (Array.isArray(data.resetRequests)) setResetRequests(data.resetRequests);
    if (Array.isArray(data.dataReports)) setDataReports(data.dataReports);
    if (data.sessionUser !== undefined) {
      setCurrentUser(data.sessionUser || null);
    }
  }, []);

  // Sync from server API
  const syncFromServer = useCallback(
    async (silent = false) => {
      setIsSyncing(true);
      if (!silent) setSyncText("Menyinkronkan...");
      try {
        const revParam = silent
          ? `&rev=${encodeURIComponent(serverRevRef.current)}`
          : "";
        const res = await fetch(
          `/api/bootstrap?light=1${revParam}&t=${Date.now()}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const json: BootstrapPayload = await res.json();
          applyBootstrap(json);
          setSyncText("Terhubung Database Cloud");
          if (!silent) showToast("Data berhasil disinkronkan dengan server!");
        } else {
          setSyncText("Gagal sinkron");
        }
      } catch {
        setSyncText("Offline / Gagal sinkron");
      } finally {
        setIsSyncing(false);
      }
    },
    [applyBootstrap, showToast]
  );

  // Smart 12-second background polling while logged in
  useEffect(() => {
    if (!currentUser) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        syncFromServer(true);
      }
    }, 12000);
    return () => clearInterval(timer);
  }, [currentUser, syncFromServer]);

  // Mobile layout class & scroll-to-top watcher
  useEffect(() => {
    const updateMobileLayout = () => {
      const vw = window.innerWidth || document.documentElement.clientWidth || 1200;
      document.body.classList.toggle("is-mobile-layout", vw <= 1024);
    };
    const updateScrollTop = () => {
      setShowScrollTop((window.scrollY || 0) > 160);
    };
    updateMobileLayout();
    updateScrollTop();
    window.addEventListener("resize", updateMobileLayout);
    window.addEventListener("scroll", updateScrollTop, { passive: true });
    return () => {
      window.removeEventListener("resize", updateMobileLayout);
      window.removeEventListener("scroll", updateScrollTop);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const navigateView = useCallback(
    (viewId: string) => {
      setActiveView(viewId);
      setMobileSidebarOpen(false);
      if (viewId === "coach-members") setOpenSubmenu("members");
      else if (viewId === "coach-attendance" || viewId === "coach-rekap")
        setOpenSubmenu("attendance");
      else if (viewId === "coach-payments") setOpenSubmenu("payments");
      else setOpenSubmenu(null);
      window.scrollTo({ top: 0, behavior: "auto" });
      syncFromServer(true);
    },
    [syncFromServer]
  );

  // Badge counters (Coach)
  const pendingRegs = members.filter((m) => m.status === "Menunggu ACC Admin");
  const pendingReports = dataReports.filter(
    (r) => r.status === "Menunggu Dicek Admin"
  );
  const pendingResets = resetRequests.filter(
    (r) => r.status === "Menunggu Admin"
  );
  const pendingTfs = transfers.filter(
    (t) => t.statusVerifikasi === "Menunggu Konfirmasi"
  );
  const pendingAccountsTotal =
    pendingResets.length + pendingRegs.length + pendingReports.length;
  const totalNotif = pendingTfs.length + pendingAccountsTotal;

  // Auth handlers
  const handleLoginSuccess = (user: SessionUser, boot: BootstrapPayload) => {
    applyBootstrap(boot);
    setCurrentUser(user);
    setActiveView(
      user.role === "anggota" ? "member-dashboard" : "coach-dashboard"
    );
    showToast(`Selamat datang, ${user.nama}!`);
  };

  const handleConfirmLogout = async () => {
    await logoutAction();
    setShowLogoutModal(false);
    setCurrentUser(null);
    setUnauthScreen("welcome");
    setLoginInitialTab("pelatih");
    setActiveView("coach-dashboard");
    showToast("Anda berhasil keluar dari aplikasi.");
  };

  const handleSubmitRegConfirmed = async (draft: RegDraft) => {
    const res = await registerMemberAction(draft);
    if (!res.ok) {
      showToast(res.error || "Gagal membuat akun anggota.");
      return;
    }
    setRegDraft(null);
    setRegCreatedInfo({
      nama: draft.nama,
      kelas: draft.kelas,
      username: draft.username,
      noTelp: draft.noTelp,
    });
    setPendingBannerHtml(
      `Akun <b>${draft.nama}</b> (Username: <code>${draft.username}</code>) berhasil didaftarkan dan saat ini berstatus <b>Menunggu ACC Admin</b>. Hubungi Pelatih agar akun segera diaktifkan.`
    );
    showToast("Akun berhasil dibuat! Menunggu ACC dari Admin/Pelatih.");
  };

  const handleSubmitForgot = async (payload: {
    namaAnggota: string;
    noTelp: string;
    keterangan: string;
  }) => {
    const res = await submitForgotPasswordRequest(payload);
    if (res.ok) {
      setShowForgotModal(false);
      showToast(
        "Pemberitahuan Lupa Password berhasil dikirim ke Akun Admin/Pelatih!"
      );
    } else {
      showToast(res.error || "Gagal mengirim permintaan.");
    }
  };

  // Coach Member CRUD handlers
  const handlePreviewSaveMember = (payload: MemberRecord, isEdit: boolean) => {
    setConfirmModal({
      title: isEdit
        ? "Konfirmasi Perubahan Data Anggota"
        : "Konfirmasi Simpan Anggota Baru",
      subtitle:
        "Mohon cek di tengah layar apakah data anggota berikut sudah benar sebelum klik SIMPAN / OK:",
      rows: [
        ["ID Anggota", payload.id],
        ["Nama Lengkap", payload.nama],
        ["Tingkatan Kelas", payload.kelas],
        ["Jenis Kelamin", payload.jenisKelamin],
        ["No. Telepon / WA", payload.noTelp],
        ["Status Keanggotaan", payload.status],
        ["Username & Password", `${payload.username} / ${payload.password}`],
      ],
      onConfirm: async () => {
        const res = await saveMemberData(payload);
        if (!res.ok) {
          showToast(res.error || "Gagal menyimpan anggota.");
          throw new Error(res.error);
        }
        if (res.members) setMembers(res.members);
        if (res.attendance) setAttendance(res.attendance);
        if (res.payments) setPayments(res.payments);
        setActiveMembersTab("list");
        showToast(`Data anggota "${payload.nama}" berhasil disimpan!`);
      },
    });
  };

  const handleApproveMember = async (id: string) => {
    const m = members.find((x) => x.id === id);
    const res = await approveMemberRegistration(id);
    if (res.ok) {
      if (res.members) setMembers(res.members);
      showToast(
        `Akun anggota "${m?.nama || id}" berhasil di-ACC! Sekarang anggota sudah bisa login.`
      );
    } else {
      showToast(res.error || "Gagal ACC anggota.");
    }
  };

  const handleConfirmDeleteMember = (id: string) => {
    const m = members.find((x) => x.id === id);
    if (!m) return;
    setConfirmModal({
      title: "Konfirmasi Hapus Anggota",
      subtitle:
        "Apakah Anda yakin ingin menghapus data anggota berikut dari sistem?",
      isDanger: true,
      rows: [
        ["ID Anggota", m.id],
        ["Nama Anggota", m.nama],
        ["Kelas", m.kelas],
        ["No. Telepon", m.noTelp],
      ],
      onConfirm: async () => {
        const res = await deleteMemberData(id);
        if (!res.ok) {
          showToast(res.error || "Gagal menghapus anggota.");
          throw new Error(res.error);
        }
        if (res.members) setMembers(res.members);
        setActiveMembersTab("list");
        showToast(`Anggota "${m.nama}" berhasil dihapus.`);
      },
    });
  };

  // Helper ringkasan dampak sinkronisasi absensi -> pembayaran pada pop-up konfirmasi
  const buildSyncConfirmRows = (
    plan: AttendancePaymentSyncSummary
  ): Array<[string, React.ReactNode]> => {
    const formatNames = (names: string[]) =>
      names.length <= 4
        ? names.join(", ")
        : `${names.slice(0, 3).join(", ")} + ${names.length - 3} lainnya`;

    const rows: Array<[string, React.ReactNode]> = [
      [
        "Tagihan Baru Dibuat",
        plan.toCreate.length > 0 ? (
          <div key="sync-c" style={{ fontSize: "0.82rem" }}>
            <span className="badge badge-danger">
              {plan.toCreate.length} Tagihan (Rp 50.000 - Belum Lunas)
            </span>
            <div style={{ color: "var(--slate-600)", marginTop: "3px" }}>
              {formatNames(plan.toCreate.map((x) => `${x.nama} (${x.minggu})`))}
            </div>
          </div>
        ) : (
          <span key="sync-c" style={{ color: "var(--slate-500)" }}>
            0 Tagihan baru
          </span>
        ),
      ],
      [
        "Dilewati (Sudah Ada / Lunas)",
        plan.toSkip.length > 0 ? (
          <div key="sync-s" style={{ fontSize: "0.82rem" }}>
            <span className="badge badge-info">
              {plan.toSkip.length} Anggota dilewati (anti-dobel)
            </span>
            <div style={{ color: "var(--slate-600)", marginTop: "3px" }}>
              {formatNames(
                plan.toSkip.map((x) => `${x.nama} (${x.existingStatus})`)
              )}
            </div>
          </div>
        ) : (
          <span key="sync-s" style={{ color: "var(--slate-500)" }}>
            0 Anggota dilewati
          </span>
        ),
      ],
      [
        "Tagihan Otomatis Dihapus",
        plan.toDelete.length > 0 ? (
          <div key="sync-d" style={{ fontSize: "0.82rem" }}>
            <span className="badge badge-warning">
              {plan.toDelete.length} Tagihan (Full Izin)
            </span>
            <div style={{ color: "var(--slate-600)", marginTop: "3px" }}>
              {formatNames(plan.toDelete.map((x) => `${x.nama} (${x.minggu})`))}
            </div>
          </div>
        ) : (
          <span key="sync-d" style={{ color: "var(--slate-500)" }}>
            0 Tagihan dihapus
          </span>
        ),
      ],
    ];

    if (plan.toWarn.length > 0) {
      rows.push([
        "Peringatan Pembayaran",
        <div
          key="sync-w"
          style={{
            background: "var(--amber-50)",
            border: "1.5px solid #fcd34d",
            borderRadius: "8px",
            padding: "8px 10px",
            color: "#78350f",
            fontSize: "0.8rem",
            fontWeight: 700,
            lineHeight: 1.45,
          }}
        >
          {plan.toWarn.map((w) => (
            <div key={w.id} style={{ marginBottom: "4px" }}>
              <i className="ri-error-warning-fill" /> <b>{w.nama}</b> ({w.minggu}
              ): absensi jadi full Izin, namun pembayaran tercatat{" "}
              <b>
                {w.existingStatus === "Lunas"
                  ? "LUNAS"
                  : "Input Manual / Data Lama"}
              </b>{" "}
              sehingga <b>tidak dihapus otomatis</b>. Mohon cek menu{" "}
              <b>Riwayat / Edit</b>.
            </div>
          ))}
        </div>,
      ]);
    }
    return rows;
  };

  // Coach Attendance CRUD handlers
  const handlePreviewSaveAttBatch = (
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
  ) => {
    if (isSyncSaving) return;
    const syncPlan = computeAttendancePaymentSyncPlan(
      attendance,
      payments,
      records
    );
    setConfirmModal({
      title: "Konfirmasi Simpan Absensi Latihan",
      subtitle:
        "Periksa ringkasan absensi dan dampaknya ke tagihan pembayaran mingguan sebelum disimpan:",
      rows: [
        ["Tanggal Latihan", meta.tanggal],
        ["Bulan & Tahun", `${MONTH_NAMES[meta.bulan - 1]} ${meta.tahun}`],
        ["Minggu Ke", <span key="w" className="badge badge-purple">{meta.minggu}</span>],
        ["Pertemuan", <span key="p" className="badge badge-info">{meta.pertemuan}</span>],
        ["Total Anggota Diabsen", `${records.length} Anggota`],
        [
          "Ringkasan Status",
          <span key="s">
            <span className="badge badge-success">{meta.hadirCount} Hadir</span>{" "}
            <span className="badge badge-warning">{meta.izinCount} Izin</span>
          </span>,
        ],
        ...buildSyncConfirmRows(syncPlan),
      ],
      onConfirm: async () => {
        setIsSyncSaving(true);
        try {
          const res = await saveAttendanceBatch(records);
          if (!res.ok) {
            showToast(res.error || "Gagal menyimpan absensi.");
            throw new Error(res.error);
          }
          if (res.attendance) setAttendance(res.attendance);
          if (res.payments) setPayments(res.payments);
          const warnCnt = res.syncSummary?.toWarn?.length || 0;
          const createCnt = res.syncSummary?.toCreate?.length || 0;
          const delCnt = res.syncSummary?.toDelete?.length || 0;
          if (warnCnt > 0) {
            showToast(
              `Absensi tersimpan! Ada ${warnCnt} pembayaran Lunas/manual (full Izin) — mohon cek menu Riwayat / Edit.`
            );
          } else {
            showToast(
              `Absensi ${meta.minggu} — ${meta.pertemuan} tersimpan! (+${createCnt} tagihan baru, -${delCnt} dihapus otomatis)`
            );
          }
        } finally {
          setIsSyncSaving(false);
        }
      },
    });
  };

  const handlePreviewEditAtt = (updated: {
    id: string;
    tanggal: string;
    bulan: number;
    tahun: number;
    minggu: string;
    pertemuan: string;
    status: string;
    keterangan: string;
  }) => {
    if (isSyncSaving) return;
    const rec = attendance.find((x) => x.id === updated.id);
    if (!rec) return;
    const nextRec: AttendanceRecord = {
      ...rec,
      tanggal: updated.tanggal,
      bulan: updated.bulan,
      tahun: updated.tahun,
      minggu: updated.minggu,
      pertemuan: updated.pertemuan,
      _hasExplicitMinggu: true,
      status: updated.status,
      keterangan: updated.keterangan,
      updatedAt: new Date().toISOString(),
    };
    const syncPlan = computeAttendancePaymentSyncPlan(
      attendance,
      payments,
      [nextRec],
      [
        {
          idAnggota: rec.idAnggota,
          tahun: rec.tahun,
          bulan: rec.bulan,
          minggu: getMingguLabel(rec),
        },
      ]
    );
    setConfirmModal({
      title: "Konfirmasi Edit Data Absensi",
      subtitle:
        "Periksa perubahan data absensi dan dampaknya ke tagihan pembayaran mingguan sebelum klik SIMPAN / OK:",
      rows: [
        ["Nama Anggota", `${rec.nama} (${rec.kelas})`],
        ["Tanggal", `${rec.tanggal} → ${updated.tanggal}`],
        [
          "Bulan / Tahun",
          `${MONTH_NAMES[(rec.bulan || 1) - 1]} ${rec.tahun} → ${MONTH_NAMES[updated.bulan - 1]} ${updated.tahun}`,
        ],
        ["Minggu Ke", `${getMingguLabel(rec)} → ${updated.minggu}`],
        ["Pertemuan Ke", `${getPertemuanLabel(rec)} → ${updated.pertemuan}`],
        [
          "Status Kehadiran",
          <span
            key="st"
            className={`badge ${
              updated.status === "Hadir" ? "badge-success" : "badge-warning"
            }`}
          >
            {updated.status}
          </span>,
        ],
        ["Keterangan", updated.keterangan || "-"],
        ...buildSyncConfirmRows(syncPlan),
      ],
      onConfirm: async () => {
        setIsSyncSaving(true);
        try {
          const res = await saveAttendanceBatch([nextRec]);
          if (!res.ok) {
            showToast(res.error || "Gagal memperbarui absensi.");
            throw new Error(res.error);
          }
          if (res.attendance) setAttendance(res.attendance);
          if (res.payments) setPayments(res.payments);
          setEditingAtt(null);
          const warnCnt = res.syncSummary?.toWarn?.length || 0;
          if (warnCnt > 0) {
            showToast(
              `Absensi ${rec.nama} diperbarui! Pembayaran Lunas/manual tidak dihapus otomatis — cek menu Riwayat / Edit.`
            );
          } else {
            showToast(
              `Data absensi ${rec.nama} berhasil diperbarui & disinkronkan ke pembayaran!`
            );
          }
        } finally {
          setIsSyncSaving(false);
        }
      },
    });
  };

  const handlePreviewDeleteAtt = (attId: string) => {
    const rec = attendance.find((x) => x.id === attId);
    if (!rec) return;
    setConfirmModal({
      title: "Konfirmasi Hapus Data Absensi",
      subtitle: "Apakah Anda yakin ingin menghapus data absensi berikut?",
      isDanger: true,
      rows: [
        ["Nama Anggota", rec.nama],
        ["Tanggal", rec.tanggal],
        [
          "Minggu Ke & Pertemuan",
          `${getMingguLabel(rec)} — ${getPertemuanLabel(rec)}`,
        ],
        ["Status", rec.status],
      ],
      onConfirm: async () => {
        const res = await deleteAttendanceData(attId);
        if (!res.ok) {
          showToast(res.error || "Gagal menghapus absensi.");
          throw new Error(res.error);
        }
        if (res.attendance) setAttendance(res.attendance);
        showToast("Data absensi berhasil dihapus.");
      },
    });
  };

  // Coach Payment CRUD handlers
  const handlePreviewSavePayment = (
    rec: PaymentRecord,
    existingMatch?: PaymentRecord | null,
    onSuccess?: () => void
  ) => {
    if (isSyncSaving) return;
    const key = buildPaymentKey(
      rec.idAnggota,
      rec.tahun,
      rec.bulan,
      rec.minggu || rec.pertemuan
    );
    const existing =
      existingMatch !== undefined
        ? existingMatch
        : pickPreferredPayment(findPaymentsByKey(payments, key));
    const isExistingLunas =
      existing && String(existing.status || "").trim().toLowerCase() === "lunas";

    const extraRows: Array<[string, React.ReactNode]> = [];
    if (isExistingLunas && existing) {
      extraRows.push([
        "Peringatan Status Lama",
        <div
          key="warn-lunas"
          style={{
            background: "var(--emerald-50)",
            border: "1.5px solid #a7f3d0",
            borderRadius: "8px",
            padding: "8px 10px",
            color: "#065f46",
            fontSize: "0.8rem",
            fontWeight: 700,
          }}
        >
          Data pembayaran minggu ini sudah tercatat <b>LUNAS</b> (
          {existing.keterangan || "Iuran Latihan Mingguan"}). Melanjutkan akan{" "}
          <b>memperbarui 1 data yang sama</b>, bukan menambah baris baru.
        </div>,
      ]);
    } else if (existing) {
      extraRows.push([
        "Status Sebelumnya",
        <span key="prev-st" style={{ fontSize: "0.82rem", color: "#78350f", fontWeight: 700 }}>
          {existing.status} (
          {existing.sumber === "absensi"
            ? "Otomatis dari Absensi"
            : existing.keterangan || "Input Sebelumnya"}
          ) &rarr; diperbarui (tetap 1 baris)
        </span>,
      ]);
    }

    setConfirmModal({
      title: isExistingLunas
        ? "Konfirmasi Perbarui Pembayaran (Sudah LUNAS)"
        : existing
        ? "Konfirmasi Perbarui Data Pembayaran"
        : "Konfirmasi Kirim Data Pembayaran",
      subtitle: isExistingLunas
        ? "Data pembayaran minggu ini sudah LUNAS, yakin ingin memperbarui? Data lama akan diperbarui (bukan menambah baris baru)."
        : existing
        ? `Tagihan ${rec.minggu} untuk ${rec.nama} sudah ada di database. Setelah klik Ya, Kirim & Simpan, data tersebut akan diperbarui (tidak dobel):`
        : `Periksa kembali data pembayaran untuk ${rec.nama}. Setelah klik Ya, Kirim & Simpan, data langsung tersimpan di halaman Pelatih & Anggota:`,
      okLabel: "Ya, Kirim & Simpan",
      loadingText: "Mengirim...",
      successText: "Berhasil Dikirim",
      rows: [
        ...extraRows,
        ["Tujuan Nama Anggota", `${rec.nama} (${rec.kelas})`],
        ["Tanggal Mulai Latihan", rec.tanggalMulai],
        ["Bulan & Tahun", `${MONTH_NAMES[rec.bulan - 1]} ${rec.tahun}`],
        [
          "Minggu Ke",
          <span key="w" className="badge badge-purple">
            {rec.minggu}
          </span>,
        ],
        ["Nominal Pembayaran", formatRupiah(rec.nominal)],
        [
          "Status Pembayaran",
          <span
            key="st"
            className={`badge ${
              rec.status === "Lunas" ? "badge-success" : "badge-danger"
            }`}
          >
            {rec.status}
          </span>,
        ],
        ["Keterangan", rec.keterangan],
      ],
      onConfirm: async () => {
        setIsSyncSaving(true);
        try {
          const res = await savePaymentBatch([
            {
              ...rec,
              kunciPembayaran: key,
              sumber: "manual",
            },
          ]);
          if (!res.ok) {
            showToast(res.error || "Gagal menyimpan pembayaran.");
            throw new Error(res.error);
          }
          if (res.payments) setPayments(res.payments);
          onSuccess?.();
          showToast(
            existing
              ? `Data pembayaran ${rec.nama} (${rec.minggu}) berhasil diperbarui (tetap 1 baris)!`
              : `Data pembayaran ${rec.nama} (${rec.minggu}) berhasil disimpan!`
          );
        } finally {
          setIsSyncSaving(false);
        }
      },
    });
  };

  const handlePreviewEditPay = (updated: {
    id: string;
    tanggalMulai: string;
    bulan: number;
    tahun: number;
    minggu: string;
    pertemuan: string;
    status: string;
  }) => {
    if (isSyncSaving) return;
    const rec = payments.find((x) => x.id === updated.id);
    if (!rec) return;
    const nextKey = buildPaymentKey(
      rec.idAnggota,
      updated.tahun,
      updated.bulan,
      updated.minggu
    );
    const otherSameWeek = findPaymentsByKey(payments, nextKey).filter(
      (p) => p.id !== rec.id
    );
    setConfirmModal({
      title: "Konfirmasi Edit Data Pembayaran",
      subtitle:
        "Periksa apakah perubahan data pembayaran di bawah ini sudah benar sebelum klik SIMPAN / OK:",
      rows: [
        ...(otherSameWeek.length > 0
          ? [
              [
                "Peringatan Minggu Sama",
                <span
                  key="dup-w"
                  style={{ fontSize: "0.8rem", color: "#78350f", fontWeight: 700 }}
                >
                  Ditemukan {otherSameWeek.length} data lain pada {updated.minggu}{" "}
                  ({MONTH_NAMES[updated.bulan - 1]} {updated.tahun}). Edit ini hanya
                  memperbarui baris terpilih tanpa menghapus data lain secara otomatis.
                </span>,
              ] as [string, React.ReactNode],
            ]
          : []),
        ["Nama Anggota", `${rec.nama} (${rec.kelas})`],
        ["Tanggal Mulai", `${rec.tanggalMulai || "-"} → ${updated.tanggalMulai}`],
        [
          "Bulan / Tahun",
          `${MONTH_NAMES[(rec.bulan || 1) - 1]} ${rec.tahun} → ${MONTH_NAMES[updated.bulan - 1]} ${updated.tahun}`,
        ],
        ["Minggu Ke", `${getMingguLabel(rec)} → ${updated.minggu}`],
        ["Pertemuan Ke", `${getPertemuanLabel(rec)} → ${updated.pertemuan}`],
        ["Nominal", formatRupiah(rec.nominal || 50000)],
        [
          "Status Pembayaran",
          <span
            key="st"
            className={`badge ${
              updated.status === "Lunas" ? "badge-success" : "badge-danger"
            }`}
          >
            {updated.status}
          </span>,
        ],
      ],
      onConfirm: async () => {
        setIsSyncSaving(true);
        try {
          const nextRec: PaymentRecord = {
            ...rec,
            tanggalMulai: updated.tanggalMulai,
            bulan: updated.bulan,
            tahun: updated.tahun,
            minggu: updated.minggu,
            pertemuan: updated.pertemuan,
            _hasExplicitMinggu: true,
            status: updated.status,
            keterangan: rec.keterangan,
            kunciPembayaran: nextKey,
            sumber: "manual",
            updatedAt: new Date().toISOString(),
          };
          const res = await savePaymentBatch([nextRec]);
          if (!res.ok) {
            showToast(res.error || "Gagal memperbarui pembayaran.");
            throw new Error(res.error);
          }
          if (res.payments) setPayments(res.payments);
          setEditingPay(null);
          showToast(`Data pembayaran ${rec.nama} berhasil diperbarui!`);
        } finally {
          setIsSyncSaving(false);
        }
      },
    });
  };

  const handlePreviewDeletePayment = (payId: string) => {
    const rec = payments.find((x) => x.id === payId);
    if (!rec) return;
    setConfirmModal({
      title: "Konfirmasi Hapus Data Pembayaran",
      subtitle: "Apakah Anda yakin ingin menghapus data pembayaran ini?",
      isDanger: true,
      rows: [
        ["Nama Anggota", rec.nama],
        [
          "Minggu Ke & Pertemuan",
          `${getMingguLabel(rec)} — ${getPertemuanLabel(rec)} (${MONTH_NAMES[(rec.bulan || 1) - 1]} ${rec.tahun})`,
        ],
        ["Nominal", formatRupiah(rec.nominal)],
        ["Status", rec.status],
      ],
      onConfirm: async () => {
        const res = await deletePaymentData(payId);
        if (!res.ok) {
          showToast(res.error || "Gagal menghapus pembayaran.");
          throw new Error(res.error);
        }
        if (res.payments) setPayments(res.payments);
        showToast("Data pembayaran berhasil dihapus.");
      },
    });
  };

  // Transfer verification (Opsi A — manual, does not auto-write Lunas)
  const handleVerifyTransfer = (t: TransferRecord, statusText: string) => {
    setConfirmModal({
      title: "Konfirmasi ACC Bukti Transfer",
      subtitle: `Tandai bukti transfer ini sebagai "${statusText}"? Catatan: ACC ini TIDAK otomatis mencatat Lunas di halaman anggota. Silakan gunakan tombol Input Bayar agar data benar-benar sesuai.`,
      rows: [
        ["Nama Anggota", `${t.nama} (${t.kelas})`],
        [
          "Periode (Bulan & Tahun)",
          `${MONTH_NAMES[(t.bulan || 1) - 1]} ${t.tahun}`,
        ],
        ["Nominal", formatRupiah(t.nominal)],
        ["Metode", t.metode],
        ["Catatan Anggota", t.catatan || "-"],
        ["Status Verifikasi", statusText],
      ],
      onConfirm: async () => {
        const res = await verifyTransferProof(t.id, statusText);
        if (!res.ok) {
          showToast(res.error || "Gagal memverifikasi bukti transfer.");
          throw new Error(res.error);
        }
        if (res.transfers) setTransfers(res.transfers);
        showToast(
          "Bukti transfer di-ACC! Silakan input/perbaiki pembayarannya melalui tombol Input Bayar."
        );
      },
    });
  };

  const handleDeleteTransfer = (t: TransferRecord) => {
    setConfirmModal({
      title: "Hapus Bukti Transfer",
      subtitle: "Yakin ingin menghapus kiriman bukti transfer ini?",
      isDanger: true,
      rows: [
        ["Nama Anggota", t.nama],
        [
          "Periode (Bulan & Tahun)",
          `${MONTH_NAMES[(t.bulan || 1) - 1]} ${t.tahun}`,
        ],
      ],
      onConfirm: async () => {
        const res = await deleteTransferProof(t.id);
        if (!res.ok) {
          showToast(res.error || "Gagal menghapus bukti transfer.");
          throw new Error(res.error);
        }
        if (res.transfers) setTransfers(res.transfers);
        showToast("Bukti transfer dihapus.");
      },
    });
  };

  const handleLoadTransferImage = async (tfId: string) => {
    const res = await getTransferProofImage(tfId);
    if (res.ok && res.buktiBase64) {
      setTransfers((prev) =>
        prev.map((t) =>
          t.id === tfId ? { ...t, buktiBase64: res.buktiBase64 } : t
        )
      );
      return res.buktiBase64;
    }
    return null;
  };

  // Coach Reports, Resets & Accounts handlers
  const handleOpenReportTarget = (repId: string) => {
    const rep = dataReports.find((x) => x.id === repId);
    if (!rep) return;
    const isPay = String(rep.kategori || "")
      .toLowerCase()
      .includes("pembayaran");
    const matchedMem = members.find((m) =>
      matchMemberRecord({ idAnggota: rep.idAnggota, nama: rep.namaAnggota }, m)
    );
    const mLabel = getMingguLabel(rep);
    const pLabel = getPertemuanLabel(rep);

    if (isPay) {
      setPayPrefill({
        tab: "input",
        memberId: matchedMem?.id,
        bulan: rep.bulan,
        tahun: rep.tahun,
        minggu: mLabel,
        ts: Date.now(),
      });
      setActivePaymentTab("input");
      navigateView("coach-payments");
      showToast(
        `Membuka data pembayaran untuk "${rep.namaAnggota}". Silakan sesuaikan lalu simpan.`
      );
    } else {
      setAttPrefill({
        memberId: matchedMem?.id,
        bulan: rep.bulan,
        tahun: rep.tahun,
        minggu: mLabel,
        pertemuan: pLabel,
        ts: Date.now(),
      });
      setActiveAttendanceTab("input");
      navigateView("coach-attendance");
      showToast(
        `Membuka data absensi latihan untuk "${rep.namaAnggota}". Silakan sesuaikan lalu simpan.`
      );
    }
  };

  const handleMarkReportDone = async (repId: string) => {
    const res = await resolveMemberDiscrepancyReport(
      repId,
      "Sudah Diperbaiki Admin"
    );
    if (res.ok && res.dataReports) {
      setDataReports(res.dataReports);
      showToast("Laporan ketidaksesuaian ditandai Sudah Diperbaiki Admin!");
    }
  };

  const handleDeleteReport = async (repId: string) => {
    const res = await resolveMemberDiscrepancyReport(repId, "HAPUS");
    if (res.ok && res.dataReports) {
      setDataReports(res.dataReports);
      showToast("Laporan ketidaksesuaian berhasil dihapus.");
    }
  };

  const handleMarkResetDone = async (reqId: string) => {
    const res = await resolveForgotPasswordRequest(
      reqId,
      "Sudah Direset Admin"
    );
    if (res.ok && res.resetRequests) {
      setResetRequests(res.resetRequests);
      showToast("Status permintaan ditandai selesai.");
    }
  };

  const handleDeleteReset = async (reqId: string) => {
    const res = await resolveForgotPasswordRequest(reqId, "HAPUS");
    if (res.ok && res.resetRequests) {
      setResetRequests(res.resetRequests);
      showToast("Pemberitahuan lupa password berhasil dihapus.");
    }
  };

  const handleSelectResetFromNotif = (reqId: string) => {
    const r = resetRequests.find((x) => x.id === reqId);
    if (!r) return;
    const targetName = String(r.namaAnggota || "").toLowerCase().trim();
    const matched = members.find(
      (m) =>
        m.nama.toLowerCase().trim() === targetName ||
        m.nama.toLowerCase().includes(targetName) ||
        targetName.includes(m.nama.toLowerCase())
    );
    if (matched) setPreselectResetMemberId(matched.id);
    navigateView("coach-accounts");
  };

  const handlePreviewSaveAdmin = (payload: {
    nama: string;
    username: string;
    password: string;
  }) => {
    setConfirmModal({
      title: "Konfirmasi Ganti Akun Admin / Pelatih",
      subtitle: "Periksa apakah username dan password baru Admin sudah benar:",
      rows: [
        ["Nama Pelatih / Admin", payload.nama],
        ["Username Baru", payload.username],
        ["Password Baru", payload.password],
      ],
      onConfirm: async () => {
        const res = await updateAdminAccount(payload);
        if (!res.ok) {
          showToast(res.error || "Gagal menyimpan akun admin.");
          throw new Error(res.error);
        }
        setAdmins([{ ...payload, role: "pelatih" }]);
        if (currentUser?.role === "pelatih") {
          setCurrentUser({
            ...currentUser,
            nama: payload.nama,
            username: payload.username,
          });
        }
        showToast("Akun Admin berhasil diperbarui!");
      },
    });
  };

  const handlePreviewSaveMemberCred = (
    member: MemberRecord,
    newUsername: string,
    newPassword: string
  ) => {
    setConfirmModal({
      title: "Konfirmasi Reset Username & Password Anggota",
      subtitle: "Periksa kredensial login anggota yang baru sebelum disimpan:",
      rows: [
        ["Nama Anggota", `${member.nama} (${member.kelas})`],
        ["Username Baru", newUsername],
        ["Password Baru", newPassword],
      ],
      onConfirm: async () => {
        const updated: MemberRecord = {
          ...member,
          username: newUsername,
          password: newPassword,
          updatedAt: new Date().toISOString(),
        };
        const res = await saveMemberData(updated);
        if (!res.ok) {
          showToast(res.error || "Gagal memperbarui akun anggota.");
          throw new Error(res.error);
        }
        if (res.members) setMembers(res.members);

        // Auto-resolve pending reset requests matching this member
        const matchingReqs = resetRequests.filter(
          (r) =>
            r.status === "Menunggu Admin" &&
            (r.namaAnggota.toLowerCase().includes(member.nama.toLowerCase()) ||
              member.nama.toLowerCase().includes(r.namaAnggota.toLowerCase()))
        );
        for (const req of matchingReqs) {
          const rr = await resolveForgotPasswordRequest(
            req.id,
            "Sudah Direset Admin"
          );
          if (rr.ok && rr.resetRequests) setResetRequests(rr.resetRequests);
        }
        showToast(
          `Username & Password anggota "${member.nama}" berhasil diperbarui oleh Admin!`
        );
      },
    });
  };

  // Coach Settings handler
  const handlePreviewSaveSettings = (nextSettings: AppSettings) => {
    setConfirmModal({
      title: "Konfirmasi Simpan Pengaturan Team",
      subtitle:
        "Periksa identitas web dan pengaturan team berikut sebelum diterapkan:",
      rows: [
        ["Nama Team", nextSettings.nama_team],
        ["Subjudul", nextSettings.subjudul],
        ["Jadwal Latihan", nextSettings.jadwal_latihan],
        ["CP Pelatih", nextSettings.cp_pelatih],
        ["Rekening BCA", nextSettings.rek_bca],
        ["No. DANA", nextSettings.no_dana],
      ],
      onConfirm: async () => {
        const res = await saveAppSettings(nextSettings);
        if (!res.ok) {
          showToast(res.error || "Gagal menyimpan pengaturan.");
          throw new Error(res.error);
        }
        if (res.settings) setSettings(res.settings);
        showToast("Pengaturan Identitas Team & Logo berhasil disimpan!");
      },
    });
  };

  // Member actions
  const handlePreviewSubmitTransfer = (payload: TransferRecord) => {
    setConfirmModal({
      title: "Konfirmasi Kirim Bukti Transfer ke Pelatih",
      subtitle:
        "Periksa apakah rincian bukti transfer Anda sudah benar sebelum dikirim ke halaman Admin:",
      rows: [
        ["Nama Anggota", `${payload.nama} (${payload.kelas})`],
        [
          "Periode Bulan & Tahun",
          `${MONTH_NAMES[payload.bulan - 1]} ${payload.tahun}`,
        ],
        ["Nominal Transfer", formatRupiah(payload.nominal)],
        ["Metode Transfer", payload.metode],
        ["Catatan", payload.catatan || "-"],
      ],
      onConfirm: async () => {
        const res = await submitTransferProof(payload);
        if (!res.ok) {
          showToast(res.error || "Gagal mengirim bukti transfer.");
          throw new Error(res.error);
        }
        if (res.transfers) setTransfers(res.transfers);
        showToast("Bukti transfer berhasil dikirim ke halaman Admin/Pelatih!");
      },
    });
  };

  const handlePreviewSubmitReport = (rep: DataReportRecord) => {
    setConfirmModal({
      title: "Konfirmasi Kirim Laporan Ketidaksesuaian ke Admin",
      subtitle:
        "Laporan berikut akan langsung dikirim ke halaman Admin / Pelatih untuk segera diperbaiki:",
      rows: [
        ["Nama Anggota", `${rep.namaAnggota} (${rep.kelas})`],
        [
          "Kategori Laporan",
          <span key="kat" className="badge badge-danger">
            {rep.kategori}
          </span>,
        ],
        [
          "Periode, Minggu & Pertemuan",
          `${MONTH_NAMES[rep.bulan - 1]} ${rep.tahun} — ${rep.pertemuan}`,
        ],
        ["Detail Ketidaksesuaian", rep.keterangan],
      ],
      onConfirm: async () => {
        const res = await submitMemberDiscrepancyReport(rep);
        if (!res.ok) {
          showToast(res.error || "Gagal mengirim laporan.");
          throw new Error(res.error);
        }
        if (res.dataReports) setDataReports(res.dataReports);
        showToast(
          "Laporan ketidaksesuaian berhasil dikirim ke Admin / Pelatih!"
        );
      },
    });
  };

  const handlePreviewSaveMemberSelf = (payload: {
    noTelp: string;
    username: string;
    password: string;
    foto: string;
  }) => {
    if (!currentUser) return;
    setConfirmModal({
      title: "Konfirmasi Perubahan Akun Saya",
      subtitle: "Periksa perubahan akun dan foto profil Anda sebelum disimpan:",
      rows: [
        ["Nama Anggota", currentUser.nama],
        ["No. Telepon / WA", payload.noTelp],
        ["Username Baru", payload.username],
        ["Password Baru", payload.password],
      ],
      onConfirm: async () => {
        const res = await saveMemberData(payload);
        if (!res.ok) {
          showToast(res.error || "Gagal memperbarui akun.");
          throw new Error(res.error);
        }
        setCurrentUser({
          ...currentUser,
          noTelp: payload.noTelp,
          username: payload.username,
          password: payload.password,
          foto: payload.foto,
        });
        showToast("Akun & Foto Profil Anda berhasil diperbarui!");
      },
    });
  };

  const logoSrc = settings.logo_url || DEFAULT_LOGO_PATH;
  const userAvatar =
    currentUser?.role === "anggota" && currentUser.foto
      ? currentUser.foto
      : logoSrc;

  return (
    <>
      {!currentUser ? (
        unauthScreen === "welcome" ? (
          <WelcomeScreen
            settings={settings}
            onGoLogin={() => {
              setLoginInitialTab("pelatih");
              setUnauthScreen("login");
            }}
            onGoRegister={() => {
              setLoginInitialTab("register");
              setUnauthScreen("login");
            }}
          />
        ) : (
          <LoginScreen
            key={loginInitialTab}
            settings={settings}
            initialTab={loginInitialTab}
            onBackToWelcome={() => setUnauthScreen("welcome")}
            onLoginSuccess={handleLoginSuccess}
            onOpenForgot={() => setShowForgotModal(true)}
            onPreviewRegister={(draft) => setRegDraft(draft)}
            onShowPendingModal={(info) => setRegCreatedInfo(info)}
            pendingBannerHtml={pendingBannerHtml}
            onClearPendingBanner={() => setPendingBannerHtml("")}
            showToast={showToast}
            onToggleFullscreen={toggleFullscreen}
          />
        )
      ) : (
        <div id="app-shell">
          <div
            className={`sidebar-overlay ${mobileSidebarOpen ? "show" : ""}`}
            onClick={() => setMobileSidebarOpen(false)}
          />

          {/* SIDEBAR KIRI */}
          <aside className={`sidebar ${mobileSidebarOpen ? "open" : ""}`}>
            <div className="sidebar-brand">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logoSrc} alt="Logo" />
              <div className="sidebar-brand-text">
                <h2>{settings.nama_team || "UKOPSI PANONGAN"}</h2>
                <span>
                  {currentUser.role === "pelatih"
                    ? "Panel Pelatih / Admin"
                    : `Panel Anggota (${currentUser.kelas || "-"})`}
                </span>
              </div>
            </div>

            {/* Menu Pelatih */}
            {currentUser.role === "pelatih" ? (
              <nav className="sidebar-nav">
                <div className="nav-section-label">Menu Utama Pelatih</div>

                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "coach-dashboard" ? "active" : ""
                  }`}
                  onClick={() => navigateView("coach-dashboard")}
                >
                  <i className="ri-dashboard-3-fill" /> Dashboard Statistik
                </button>

                {/* Dropdown Daftar Anggota */}
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "coach-members" ? "active" : ""
                  } ${openSubmenu === "members" ? "expanded" : ""}`}
                  aria-expanded={openSubmenu === "members"}
                  onClick={() =>
                    setOpenSubmenu((prev) =>
                      prev === "members" ? null : "members"
                    )
                  }
                >
                  <i className="ri-group-fill" /> Daftar Anggota
                  <span className="nav-trailing">
                    {pendingRegs.length > 0 && (
                      <span className="nav-badge">{pendingRegs.length}</span>
                    )}
                    <i className="ri-arrow-down-s-line nav-chevron" />
                  </span>
                </button>
                <div
                  className={`sidebar-submenu ${
                    openSubmenu === "members" ? "open" : ""
                  }`}
                >
                  <button
                    type="button"
                    className={`nav-subitem ${
                      activeView === "coach-members" &&
                      activeMembersTab === "list"
                        ? "active"
                        : ""
                    }`}
                    onClick={() => {
                      setActiveMembersTab("list");
                      navigateView("coach-members");
                    }}
                  >
                    <i className="ri-contacts-book-2-fill" />{" "}
                    <span>Daftar Anggota</span>
                  </button>
                  <button
                    type="button"
                    className={`nav-subitem ${
                      activeView === "coach-members" &&
                      activeMembersTab === "add"
                        ? "active"
                        : ""
                    }`}
                    onClick={() => {
                      setActiveMembersTab("add");
                      navigateView("coach-members");
                    }}
                  >
                    <i className="ri-user-add-fill" />{" "}
                    <span>Tambah Anggota</span>
                  </button>
                </div>

                {/* Dropdown Absensi Anggota */}
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "coach-attendance" ||
                    activeView === "coach-rekap"
                      ? "active"
                      : ""
                  } ${openSubmenu === "attendance" ? "expanded" : ""}`}
                  aria-expanded={openSubmenu === "attendance"}
                  onClick={() =>
                    setOpenSubmenu((prev) =>
                      prev === "attendance" ? null : "attendance"
                    )
                  }
                >
                  <i className="ri-calendar-check-fill" /> Absensi Anggota
                  <span className="nav-trailing">
                    <i className="ri-arrow-down-s-line nav-chevron" />
                  </span>
                </button>
                <div
                  className={`sidebar-submenu ${
                    openSubmenu === "attendance" ? "open" : ""
                  }`}
                >
                  <button
                    type="button"
                    className={`nav-subitem ${
                      activeView === "coach-attendance" &&
                      activeAttendanceTab === "input"
                        ? "active"
                        : ""
                    }`}
                    onClick={() => {
                      setActiveAttendanceTab("input");
                      navigateView("coach-attendance");
                    }}
                  >
                    <i className="ri-calendar-check-fill" />{" "}
                    <span>Input Absensi</span>
                  </button>
                  <button
                    type="button"
                    className={`nav-subitem ${
                      activeView === "coach-rekap" ? "active" : ""
                    }`}
                    onClick={() => {
                      setActiveAttendanceTab("rekap");
                      navigateView("coach-rekap");
                    }}
                  >
                    <i className="ri-file-chart-fill" />{" "}
                    <span>Rekap Absensi</span>
                  </button>
                  <button
                    type="button"
                    className={`nav-subitem ${
                      activeView === "coach-attendance" &&
                      activeAttendanceTab === "history"
                        ? "active"
                        : ""
                    }`}
                    onClick={() => {
                      setActiveAttendanceTab("history");
                      navigateView("coach-attendance");
                    }}
                  >
                    <i className="ri-filter-3-fill" />{" "}
                    <span>Data &amp; Edit Absensi</span>
                  </button>
                </div>

                {/* Dropdown Pembayaran */}
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "coach-payments" ? "active" : ""
                  } ${openSubmenu === "payments" ? "expanded" : ""}`}
                  aria-expanded={openSubmenu === "payments"}
                  onClick={() =>
                    setOpenSubmenu((prev) =>
                      prev === "payments" ? null : "payments"
                    )
                  }
                >
                  <i className="ri-money-dollar-circle-fill" /> Pembayaran
                  (50rb/Mgg)
                  <span className="nav-trailing">
                    {pendingTfs.length > 0 && (
                      <span className="nav-badge">{pendingTfs.length}</span>
                    )}
                    <i className="ri-arrow-down-s-line nav-chevron" />
                  </span>
                </button>
                <div
                  className={`sidebar-submenu ${
                    openSubmenu === "payments" ? "open" : ""
                  }`}
                >
                  <button
                    type="button"
                    className={`nav-subitem ${
                      activeView === "coach-payments" &&
                      activePaymentTab === "input"
                        ? "active"
                        : ""
                    }`}
                    onClick={() => {
                      setActivePaymentTab("input");
                      navigateView("coach-payments");
                    }}
                  >
                    <i className="ri-edit-box-fill" /> <span>Input</span>
                  </button>
                  <button
                    type="button"
                    className={`nav-subitem ${
                      activeView === "coach-payments" &&
                      activePaymentTab === "history"
                        ? "active"
                        : ""
                    }`}
                    onClick={() => {
                      setActivePaymentTab("history");
                      navigateView("coach-payments");
                    }}
                  >
                    <i className="ri-history-fill" />{" "}
                    <span>Riwayat / Edit</span>
                  </button>
                  <button
                    type="button"
                    className={`nav-subitem ${
                      activeView === "coach-payments" &&
                      activePaymentTab === "check"
                        ? "active"
                        : ""
                    }`}
                    onClick={() => {
                      setActivePaymentTab("check");
                      navigateView("coach-payments");
                    }}
                  >
                    <i className="ri-search-eye-fill" /> <span>Cek Status</span>
                  </button>
                  <button
                    type="button"
                    className={`nav-subitem ${
                      activeView === "coach-payments" &&
                      activePaymentTab === "tf"
                        ? "active"
                        : ""
                    }`}
                    onClick={() => {
                      setActivePaymentTab("tf");
                      navigateView("coach-payments");
                    }}
                  >
                    <i className="ri-image-2-fill" /> <span>Verifikasi</span>
                    {pendingTfs.length > 0 && (
                      <span className="nav-badge">{pendingTfs.length}</span>
                    )}
                  </button>
                </div>

                <div
                  className="nav-section-label"
                  style={{ marginTop: "10px" }}
                >
                  Sistem &amp; Pengaturan
                </div>
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "coach-accounts" ? "active" : ""
                  }`}
                  onClick={() => navigateView("coach-accounts")}
                >
                  <i className="ri-shield-keyhole-fill" /> Akun Admin &amp;
                  Anggota
                  {pendingAccountsTotal > 0 && (
                    <span className="nav-badge">{pendingAccountsTotal}</span>
                  )}
                </button>
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "coach-settings" ? "active" : ""
                  }`}
                  onClick={() => navigateView("coach-settings")}
                >
                  <i className="ri-settings-4-fill" /> Pengaturan Tim
                </button>
              </nav>
            ) : (
              /* Menu Anggota */
              <nav className="sidebar-nav">
                <div className="nav-section-label">Menu Anggota</div>
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "member-dashboard" ? "active" : ""
                  }`}
                  onClick={() => navigateView("member-dashboard")}
                >
                  <i className="ri-home-smile-2-fill" /> Halaman Utama
                </button>
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "member-attendance" ? "active" : ""
                  }`}
                  onClick={() => navigateView("member-attendance")}
                >
                  <i className="ri-calendar-todo-fill" /> Lihat &amp; Cetak
                  Absensi
                </button>
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "member-payments" ? "active" : ""
                  }`}
                  onClick={() => navigateView("member-payments")}
                >
                  <i className="ri-wallet-3-fill" /> Cek Status Pembayaran
                </button>
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "member-transfer" ? "active" : ""
                  }`}
                  onClick={() => navigateView("member-transfer")}
                >
                  <i className="ri-upload-cloud-2-fill" /> Upload Bukti TF
                </button>
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "member-report" ? "active" : ""
                  }`}
                  onClick={() => navigateView("member-report")}
                >
                  <i className="ri-feedback-fill" /> Lapor ke Admin
                </button>
                <button
                  type="button"
                  className={`nav-item ${
                    activeView === "member-account" ? "active" : ""
                  }`}
                  onClick={() => navigateView("member-account")}
                >
                  <i className="ri-user-settings-fill" /> Akun &amp; Foto Profil
                </button>
              </nav>
            )}

            <div className="sidebar-footer">
              <button
                type="button"
                className="btn btn-danger"
                style={{ width: "100%" }}
                onClick={() => setShowLogoutModal(true)}
              >
                <i className="ri-logout-box-r-line" /> Keluar / Logout
              </button>
            </div>
          </aside>

          {/* AREA KONTEN KANAN */}
          <div className="main-wrapper">
            <header className="topbar">
              <div className="topbar-left">
                <button
                  type="button"
                  className="mobile-menu-btn"
                  onClick={() => setMobileSidebarOpen(true)}
                >
                  <i className="ri-menu-2-line" />
                </button>
                <h2 className="topbar-title">
                  {VIEW_TITLES[activeView] || "Dashboard"}
                </h2>
              </div>

              <div className="topbar-right">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={toggleFullscreen}
                  title="Mode Layar Penuh"
                >
                  <i className="ri-fullscreen-fill" />{" "}
                  <span className="hide-sm">Layar Penuh</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={isSyncing}
                  onClick={() => syncFromServer(false)}
                  title="Sinkronkan Data Terbaru dari Database"
                >
                  <i
                    className={`ri-refresh-line ${isSyncing ? "spin-icon" : ""}`}
                  />{" "}
                  <span className="hide-sm">Sinkronkan</span>
                </button>

                {currentUser.role === "pelatih" && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ position: "relative", padding: "7px 11px" }}
                    onClick={() => {
                      setShowNotifModal(true);
                      syncFromServer(true);
                    }}
                    title="Pemberitahuan Admin"
                  >
                    <i
                      className="ri-notification-3-fill"
                      style={{ fontSize: "1.1rem", color: "var(--navy-800)" }}
                    />
                    {totalNotif > 0 && (
                      <span
                        style={{
                          position: "absolute",
                          top: "-5px",
                          right: "-5px",
                          background: "var(--rose-600)",
                          color: "#fff",
                          fontSize: "0.68rem",
                          fontWeight: 800,
                          padding: "1px 6px",
                          borderRadius: "99px",
                          border: "2px solid #fff",
                        }}
                      >
                        {totalNotif}
                      </span>
                    )}
                  </button>
                )}

                <div className="sync-pill">
                  <i className="ri-checkbox-circle-fill" />
                  <span>{syncText}</span>
                </div>

                <div className="user-chip">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={userAvatar} alt="User" />
                  <span>{currentUser.nama}</span>
                </div>
              </div>
            </header>

            <main className="content-area">
              {currentUser.role === "pelatih" && (
                <>
                  {activeView === "coach-dashboard" && (
                    <CoachDashboardView
                      settings={settings}
                      members={members}
                      attendance={attendance}
                      payments={payments}
                      transfers={transfers}
                      resetRequests={resetRequests}
                      dataReports={dataReports}
                      onNavigateView={navigateView}
                      onOpenPaymentVerify={() => {
                        setActivePaymentTab("tf");
                        navigateView("coach-payments");
                      }}
                    />
                  )}
                  {activeView === "coach-members" && (
                    <CoachMembersView
                      activeTab={activeMembersTab}
                      members={members}
                      onSwitchTab={setActiveMembersTab}
                      onPreviewSaveMember={handlePreviewSaveMember}
                      onApproveMember={handleApproveMember}
                      onConfirmDeleteMember={handleConfirmDeleteMember}
                    />
                  )}
                  {activeView === "coach-attendance" && (
                    <CoachAttendanceView
                      activeTab={
                        activeAttendanceTab === "history" ? "history" : "input"
                      }
                      members={members}
                      attendance={attendance}
                      prefill={attPrefill}
                      isSaving={isSyncSaving}
                      onSyncNow={() => syncFromServer(false)}
                      onPreviewSaveBatch={handlePreviewSaveAttBatch}
                      onOpenEditModal={(rec) => setEditingAtt(rec)}
                      onPreviewDeleteAttendance={handlePreviewDeleteAtt}
                    />
                  )}
                  {activeView === "coach-rekap" && (
                    <CoachRekapView
                      settings={settings}
                      members={members}
                      attendance={attendance}
                      onSyncNow={() => syncFromServer(false)}
                      onToast={showToast}
                    />
                  )}
                  {activeView === "coach-payments" && (
                    <CoachPaymentsView
                      activeTab={activePaymentTab}
                      settings={settings}
                      members={members}
                      payments={payments}
                      transfers={transfers}
                      prefill={payPrefill}
                      isSaving={isSyncSaving}
                      onSwitchTab={setActivePaymentTab}
                      onSyncNow={() => syncFromServer(false)}
                      onPreviewSavePayment={handlePreviewSavePayment}
                      onOpenEditPayModal={(rec) => setEditingPay(rec)}
                      onPreviewDeletePayment={handlePreviewDeletePayment}
                      onVerifyTransfer={handleVerifyTransfer}
                      onDeleteTransfer={handleDeleteTransfer}
                      onLoadTransferImage={handleLoadTransferImage}
                      onToast={showToast}
                    />
                  )}
                  {activeView === "coach-accounts" && (
                    <CoachAccountsView
                      admins={admins}
                      members={members}
                      resetRequests={resetRequests}
                      dataReports={dataReports}
                      preselectResetMemberId={preselectResetMemberId}
                      onSyncNow={() => syncFromServer(false)}
                      onApproveMember={handleApproveMember}
                      onConfirmDeleteMember={handleConfirmDeleteMember}
                      onOpenReportTarget={handleOpenReportTarget}
                      onMarkReportDone={handleMarkReportDone}
                      onDeleteReport={handleDeleteReport}
                      onMarkResetDone={handleMarkResetDone}
                      onDeleteReset={handleDeleteReset}
                      onPreviewSaveAdmin={handlePreviewSaveAdmin}
                      onPreviewSaveMemberCred={handlePreviewSaveMemberCred}
                      onToast={showToast}
                    />
                  )}
                  {activeView === "coach-settings" && (
                    <CoachSettingsView
                      settings={settings}
                      onPreviewSaveSettings={handlePreviewSaveSettings}
                      onToast={showToast}
                    />
                  )}
                </>
              )}

              {currentUser.role === "anggota" && (
                <>
                  {activeView === "member-dashboard" && (
                    <MemberDashboardView
                      settings={settings}
                      currentUser={currentUser}
                      attendance={attendance}
                      payments={payments}
                      onNavigateView={navigateView}
                      onSyncNow={() => syncFromServer(false)}
                      onOpenReportPreset={(preset) => {
                        setReportPreset({ ...preset, ts: Date.now() });
                        navigateView("member-report");
                      }}
                    />
                  )}
                  {activeView === "member-attendance" && (
                    <MemberAttendanceView
                      settings={settings}
                      currentUser={currentUser}
                      members={members}
                      attendance={attendance}
                      onSyncNow={() => syncFromServer(false)}
                      onOpenReportPreset={(preset) => {
                        setReportPreset({ ...preset, ts: Date.now() });
                        navigateView("member-report");
                      }}
                      onToast={showToast}
                    />
                  )}
                  {activeView === "member-payments" && (
                    <MemberPaymentsView
                      settings={settings}
                      currentUser={currentUser}
                      members={members}
                      payments={payments}
                      transfers={transfers}
                      onSyncNow={() => syncFromServer(false)}
                      onOpenReportPreset={(preset) => {
                        setReportPreset({ ...preset, ts: Date.now() });
                        navigateView("member-report");
                      }}
                      onToast={showToast}
                    />
                  )}
                  {activeView === "member-transfer" && (
                    <MemberTransferView
                      settings={settings}
                      currentUser={currentUser}
                      transfers={transfers}
                      onSyncNow={() => syncFromServer(false)}
                      onPreviewSubmitTransfer={handlePreviewSubmitTransfer}
                      onLoadTransferImage={handleLoadTransferImage}
                      onToast={showToast}
                    />
                  )}
                  {activeView === "member-report" && (
                    <MemberReportView
                      currentUser={currentUser}
                      dataReports={dataReports}
                      preset={reportPreset}
                      onSyncNow={() => syncFromServer(false)}
                      onPreviewSubmitReport={handlePreviewSubmitReport}
                      onToast={showToast}
                    />
                  )}
                  {activeView === "member-account" && (
                    <MemberAccountView
                      settings={settings}
                      currentUser={currentUser}
                      onPreviewSaveAccount={handlePreviewSaveMemberSelf}
                      onToast={showToast}
                    />
                  )}
                </>
              )}
            </main>
          </div>

          {/* Mobile Bottom Nav */}
          {currentUser.role === "pelatih" ? (
            <nav
              className="mobile-bottom-nav active-role"
              aria-label="Navigasi Cepat Pelatih"
            >
              <button
                type="button"
                className={`mbn-item ${
                  activeView === "coach-dashboard" ? "active" : ""
                }`}
                onClick={() => navigateView("coach-dashboard")}
              >
                <i className="ri-dashboard-3-fill" />
                <span>Dashboard</span>
              </button>
              <button
                type="button"
                className={`mbn-item ${
                  activeView === "coach-members" ? "active" : ""
                }`}
                onClick={() => {
                  setOpenSubmenu("members");
                  setMobileSidebarOpen(true);
                }}
              >
                <i className="ri-group-fill" />
                <span>Anggota</span>
              </button>
              <button
                type="button"
                className={`mbn-item ${
                  activeView === "coach-attendance" ||
                  activeView === "coach-rekap"
                    ? "active"
                    : ""
                }`}
                onClick={() => {
                  setOpenSubmenu("attendance");
                  setMobileSidebarOpen(true);
                }}
              >
                <i className="ri-calendar-check-fill" />
                <span>Absensi</span>
              </button>
              <button
                type="button"
                className={`mbn-item ${
                  activeView === "coach-payments" ? "active" : ""
                }`}
                onClick={() => {
                  setOpenSubmenu("payments");
                  setMobileSidebarOpen(true);
                }}
              >
                <i className="ri-wallet-3-fill" />
                <span>Bayar</span>
              </button>
              <button
                type="button"
                className="mbn-item"
                onClick={() => setMobileSidebarOpen(true)}
              >
                <i className="ri-menu-line" />
                <span>Menu</span>
              </button>
            </nav>
          ) : (
            <nav
              className="mobile-bottom-nav active-role"
              aria-label="Navigasi Cepat Anggota"
            >
              <button
                type="button"
                className={`mbn-item ${
                  activeView === "member-dashboard" ? "active" : ""
                }`}
                onClick={() => navigateView("member-dashboard")}
              >
                <i className="ri-home-smile-2-fill" />
                <span>Beranda</span>
              </button>
              <button
                type="button"
                className={`mbn-item ${
                  activeView === "member-attendance" ? "active" : ""
                }`}
                onClick={() => navigateView("member-attendance")}
              >
                <i className="ri-calendar-todo-fill" />
                <span>Absensi</span>
              </button>
              <button
                type="button"
                className={`mbn-item ${
                  activeView === "member-payments" ? "active" : ""
                }`}
                onClick={() => navigateView("member-payments")}
              >
                <i className="ri-wallet-3-fill" />
                <span>Bayar</span>
              </button>
              <button
                type="button"
                className={`mbn-item ${
                  activeView === "member-transfer" ? "active" : ""
                }`}
                onClick={() => navigateView("member-transfer")}
              >
                <i className="ri-upload-cloud-2-fill" />
                <span>Kirim TF</span>
              </button>
              <button
                type="button"
                className="mbn-item"
                onClick={() => setMobileSidebarOpen(true)}
              >
                <i className="ri-menu-line" />
                <span>Menu</span>
              </button>
            </nav>
          )}

          {/* Floating Scroll to Top */}
          <button
            type="button"
            id="floating-scroll-top-btn"
            className={showScrollTop ? "show" : ""}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Kembali ke atas"
            title="Kembali ke Atas"
          >
            <i className="ri-arrow-up-line" />
          </button>
        </div>
      )}

      {/* ALL 8 MODALS */}
      <AppModals
        confirmModal={confirmModal}
        onCloseConfirm={() => setConfirmModal(null)}
        showLogoutModal={showLogoutModal}
        currentUser={currentUser}
        onCancelLogout={() => setShowLogoutModal(false)}
        onConfirmLogout={handleConfirmLogout}
        regDraft={regDraft}
        onCloseRegConfirm={() => setRegDraft(null)}
        onSubmitRegConfirmed={handleSubmitRegConfirmed}
        regCreatedInfo={regCreatedInfo}
        onCloseRegCreated={() => setRegCreatedInfo(null)}
        showForgotModal={showForgotModal}
        members={members}
        onCloseForgot={() => setShowForgotModal(false)}
        onSubmitForgot={handleSubmitForgot}
        editingAtt={editingAtt}
        onCloseEditAtt={() => setEditingAtt(null)}
        onPreviewEditAtt={handlePreviewEditAtt}
        editingPay={editingPay}
        onCloseEditPay={() => setEditingPay(null)}
        onPreviewEditPay={handlePreviewEditPay}
        showNotifModal={showNotifModal}
        onCloseNotif={() => setShowNotifModal(false)}
        onSyncNow={() => syncFromServer(false)}
        pendingRegs={pendingRegs}
        pendingReports={pendingReports}
        pendingResets={pendingResets}
        pendingTfs={pendingTfs}
        onApproveMember={handleApproveMember}
        onDeleteMember={handleConfirmDeleteMember}
        onOpenReportTarget={handleOpenReportTarget}
        onMarkReportDone={handleMarkReportDone}
        onSelectResetMember={handleSelectResetFromNotif}
        onNavigateView={navigateView}
        onOpenPaymentVerify={() => {
          setActivePaymentTab("tf");
          navigateView("coach-payments");
        }}
      />

      {/* TOAST CONTAINER */}
      <div id="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <i
              className="ri-checkbox-circle-fill"
              style={{ color: "#34d399", fontSize: "1.1rem" }}
            />
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </>
  );
}
