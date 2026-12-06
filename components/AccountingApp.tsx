'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  CalendarRange,
  DatabaseBackup,
  FileDown,
  FileSpreadsheet,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  MinusCircle,
  PlusCircle,
  Settings,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react';
import { auth, testConnection } from '@/lib/firebase';
import {
  createLedgerEntry,
  deleteLedgerEntry,
  ensureUserProfile,
  fetchAllUsersForAdmin,
  importBackupToFirestore,
  isBootstrapAdmin,
  subscribeUserEntries,
  subscribeUserMonths,
  subscribeUserProfile,
  updateLedgerEntry,
  updateOwnProfile,
  updateUserStatusByAdmin,
  upsertMonthLedgerConfig,
} from '@/lib/ledger-service';
import {
  computeAnnualSummary,
  computeMonthlyLedger,
  formatIsoDate,
  getDaysInMonth,
  getMonthKey,
  getPreviousMonth,
  resolveMonthOpeningCashMap,
  ValidatedEntryPayload,
} from '@/lib/accounting';
import {
  BENGALI_MONTHS,
  formatBDT,
  padTwo,
  toBengaliDigits,
} from '@/lib/bengali';
import {
  BackupPayload,
  EntryType,
  LedgerEntry,
  MonthLedgerConfig,
  NavSection,
  UserProfile,
  UserRole,
  UserStatus,
} from '@/lib/types';
import { downloadExcelReport, downloadPdfReport } from '@/lib/exporters';
import { buildPreviewSeedState } from '@/lib/seed-preview';
import AuthScreen from './AuthScreen';
import DashboardView from './DashboardView';
import EntryFormView from './EntryFormView';
import DailyLedgerView from './DailyLedgerView';
import MonthlyLedgerView from './MonthlyLedgerView';
import TransactionsView from './TransactionsView';
import ReportsView from './ReportsView';
import ProfileSettingsView from './ProfileSettingsView';
import BackupView from './BackupView';
import AdminUsersView from './AdminUsersView';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import { ShareDistributeButton } from './ShareDistributeButton';

function getTodayParts() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

export default function AccountingApp() {
  const initialToday = useMemo(() => getTodayParts(), []);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [months, setMonths] = useState<MonthLedgerConfig[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedYear, setSelectedYear] = useState(initialToday.year);
  const [selectedMonth, setSelectedMonth] = useState(initialToday.month);
  const [selectedDay, setSelectedDay] = useState(initialToday.day);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [entryModalState, setEntryModalState] = useState<{
    open: boolean;
    type: EntryType;
    date: string;
    serialNo?: number;
    editingEntry: LedgerEntry | null;
  }>({
    open: false,
    type: 'income',
    date: formatIsoDate(initialToday.year, initialToday.month, initialToday.day),
    editingEntry: null,
  });

  const [deleteTarget, setDeleteTarget] = useState<LedgerEntry | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 3200);
  };

  // Startup connection check & ?autostart=1 support
  useEffect(() => {
    testConnection();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      queueMicrotask(() => {
        const seed = buildPreviewSeedState(initialToday.year, initialToday.month);
        setIsPreviewMode(true);
        setProfile(seed.profile);
        setMonths(seed.months);
        setEntries(seed.entries);
        setAdminUsers(seed.usersForAdmin);
        setAuthReady(true);
        setDataLoading(false);
      });
      return;
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setEntries([]);
        setMonths([]);
        setDataLoading(false);
        setAuthReady(true);
        return;
      }

      setDataLoading(true);
      try {
        const ensured = await ensureUserProfile(user);
        setProfile(ensured);
      } catch {
        setDataLoading(false);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, [initialToday.month, initialToday.year]);

  // Firestore real-time profile subscription gated on authenticated user
  const uid = firebaseUser?.uid;
  const profileStatus = profile?.status;

  useEffect(() => {
    if (isPreviewMode || !authReady || !uid) return;

    const unsubProfile = subscribeUserProfile(
      uid,
      (p) => {
        if (p) setProfile(p);
      },
      () => {},
    );

    return () => unsubProfile();
  }, [isPreviewMode, authReady, uid]);

  // Subcollection subscriptions start only after active user profile exists
  useEffect(() => {
    if (isPreviewMode || !authReady || !uid || profileStatus !== 'active') return;

    const unsubMonths = subscribeUserMonths(
      uid,
      (mList) => {
        setMonths(mList);
      },
      () => {},
    );

    const unsubEntries = subscribeUserEntries(
      uid,
      (eList) => {
        setEntries(eList);
        setDataLoading(false);
      },
      () => {
        setDataLoading(false);
      },
    );

    return () => {
      unsubMonths();
      unsubEntries();
    };
  }, [isPreviewMode, authReady, uid, profileStatus]);

  const isEffectiveAdmin = useMemo(() => {
    if (isPreviewMode) return profile?.role === 'admin';
    return profile?.role === 'admin' || isBootstrapAdmin(firebaseUser);
  }, [isPreviewMode, profile?.role, firebaseUser]);

  const defaultOpeningCash = profile?.defaultOpeningCash ?? 0;

  // Chronological opening cash map (carries closing balance across months)
  const openingCashMap = useMemo(
    () =>
      resolveMonthOpeningCashMap({
        targetYear: selectedYear,
        targetMonth: selectedMonth,
        monthConfigs: months,
        allEntries: entries,
        defaultOpeningCash,
      }),
    [selectedYear, selectedMonth, months, entries, defaultOpeningCash],
  );

  const selectedMonthKey = getMonthKey(selectedYear, selectedMonth);
  const activeOpeningCash = openingCashMap.get(selectedMonthKey) ?? defaultOpeningCash;

  const monthLedger = useMemo(
    () =>
      computeMonthlyLedger({
        year: selectedYear,
        month: selectedMonth,
        openingCash: activeOpeningCash,
        entries,
      }),
    [selectedYear, selectedMonth, activeOpeningCash, entries],
  );

  const prevMonthInfo = getPreviousMonth(selectedYear, selectedMonth);
  const prevMonthLedger = useMemo(
    () =>
      computeMonthlyLedger({
        year: prevMonthInfo.year,
        month: prevMonthInfo.month,
        openingCash: openingCashMap.get(prevMonthInfo.monthKey) ?? defaultOpeningCash,
        entries,
      }),
    [prevMonthInfo.year, prevMonthInfo.month, prevMonthInfo.monthKey, openingCashMap, defaultOpeningCash, entries],
  );

  const annualSummary = useMemo(
    () =>
      computeAnnualSummary({
        year: selectedYear,
        monthConfigs: months,
        allEntries: entries,
        defaultOpeningCash,
      }),
    [selectedYear, months, entries, defaultOpeningCash],
  );

  const todayIso = formatIsoDate(initialToday.year, initialToday.month, initialToday.day);
  const todaySummary = useMemo(() => {
    const isCurrentMonth =
      selectedYear === initialToday.year && selectedMonth === initialToday.month;
    if (isCurrentMonth) {
      return monthLedger.days[initialToday.day - 1] ?? monthLedger.days[0];
    }
    return monthLedger.days[selectedDay - 1] ?? monthLedger.days[0];
  }, [selectedYear, selectedMonth, initialToday, monthLedger, selectedDay]);

  const recentEntries = useMemo(() => {
    return entries
      .slice()
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.serialNo - a.serialNo;
      });
  }, [entries]);

  const activeMonthConfig = useMemo(
    () => months.find((m) => m.monthKey === selectedMonthKey),
    [months, selectedMonthKey],
  );

  // Handlers
  const handleMonthYearChange = (year: number, month: number) => {
    const maxDays = getDaysInMonth(year, month);
    setSelectedYear(year);
    setSelectedMonth(month);
    if (selectedDay > maxDays) setSelectedDay(maxDays);
  };

  const handleSaveEntry = async (
    payload: ValidatedEntryPayload,
    options: { clientRequestId: string; editId?: string },
  ) => {
    if (isPreviewMode) {
      if (options.editId) {
        setEntries((prev) =>
          prev.map((item) =>
            item.id === options.editId
              ? { ...item, ...payload, updatedAt: new Date().toISOString() }
              : item,
          ),
        );
        showToast('লেনদেন হালনাগাদ হয়েছে');
      } else {
        setEntries((prev) => [
          ...prev,
          {
            id: options.clientRequestId,
            userId: profile?.uid ?? 'preview',
            ...payload,
            clientRequestId: options.clientRequestId,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ]);
        showToast('নতুন লেনদেন সংরক্ষিত হয়েছে');
      }
      setEntryModalState((s) => ({ ...s, open: false, editingEntry: null }));
      return;
    }

    if (!uid) return;
    if (options.editId) {
      await updateLedgerEntry(uid, options.editId, payload);
      showToast('লেনদেন হালনাগাদ হয়েছে');
    } else {
      await createLedgerEntry(uid, {
        ...payload,
        clientRequestId: options.clientRequestId,
      });
      showToast('নতুন লেনদেন সংরক্ষিত হয়েছে');
    }
    setEntryModalState((s) => ({ ...s, open: false, editingEntry: null }));
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);

    if (isPreviewMode) {
      setEntries((prev) => prev.filter((e) => e.id !== target.id));
      showToast('লেনদেন মুছে ফেলা হয়েছে');
      return;
    }

    if (!uid) return;
    await deleteLedgerEntry(uid, target.id);
    showToast('লেনদেন মুছে ফেলা হয়েছে');
  };

  const handleSaveMonthConfig = async (cfg: {
    openingCash: number;
    carryForwardEnabled: boolean;
    note: string;
  }) => {
    if (isPreviewMode) {
      setMonths((prev) => {
        const exists = prev.some((m) => m.monthKey === selectedMonthKey);
        if (exists) {
          return prev.map((m) =>
            m.monthKey === selectedMonthKey ? { ...m, ...cfg } : m,
          );
        }
        return [
          ...prev,
          {
            userId: profile?.uid ?? 'preview',
            monthKey: selectedMonthKey,
            year: selectedYear,
            month: selectedMonth,
            ...cfg,
          },
        ];
      });
      return;
    }
    if (!uid) return;
    await upsertMonthLedgerConfig(uid, {
      monthKey: selectedMonthKey,
      year: selectedYear,
      month: selectedMonth,
      ...cfg,
    });
  };

  const handleSaveProfile = async (updates: {
    name: string;
    phone: string;
    defaultOpeningCash: number;
  }) => {
    if (isPreviewMode) {
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      return;
    }
    if (!uid) return;
    await updateOwnProfile(uid, updates);
  };

  const handleRestoreBackup = async (payload: BackupPayload) => {
    if (isPreviewMode) {
      return { importedEntries: payload.entries.length, skippedDuplicates: 0 };
    }
    if (!uid) return { importedEntries: 0, skippedDuplicates: 0 };
    return importBackupToFirestore(uid, payload, entries, months);
  };

  const handleRefreshAdminUsers = async () => {
    if (isPreviewMode) return;
    setAdminLoading(true);
    try {
      const list = await fetchAllUsersForAdmin();
      setAdminUsers(list);
    } finally {
      setAdminLoading(false);
    }
  };

  const handleToggleUserStatus = async (
    targetUid: string,
    nextStatus: UserStatus,
    role: UserRole,
  ) => {
    if (isPreviewMode) {
      setAdminUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, status: nextStatus } : u)),
      );
      showToast('ব্যবহারকারীর অবস্থা পরিবর্তিত হয়েছে');
      return;
    }
    await updateUserStatusByAdmin(targetUid, nextStatus, role);
    setAdminUsers((prev) =>
      prev.map((u) => (u.uid === targetUid ? { ...u, status: nextStatus } : u)),
    );
    showToast('ব্যবহারকারীর অবস্থা হালনাগাদ হয়েছে');
  };

  const handleDownloadExcel = () => {
    downloadExcelReport({
      userName: profile?.name ?? 'ব্যবহারকারী',
      monthLedger,
      annualSummary,
    });
    showToast('Excel ফাইল ডাউনলোড শুরু হয়েছে');
  };

  const handleDownloadPdf = async () => {
    await downloadPdfReport({
      mode: activeSection === 'daily-ledger' ? 'daily' : 'monthly',
      userName: profile?.name ?? 'ব্যবহারকারী',
      monthLedger,
      selectedDay: monthLedger.days[selectedDay - 1] ?? monthLedger.days[0],
      annualSummary,
    });
    showToast('PDF রিপোর্ট ডাউনলোড হয়েছে');
  };

  const handleLogout = async () => {
    if (isPreviewMode) {
      setIsPreviewMode(false);
      setProfile(null);
      window.history.replaceState({}, '', '/');
      return;
    }
    await signOut(auth);
  };

  // Loading state
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6f8f7]">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-emerald-800 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">হিসাব-জোম্মান লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated gate
  if (!isPreviewMode && !firebaseUser) {
    return <AuthScreen />;
  }

  // Disabled user lock screen
  if (profile?.status === 'disabled') {
    return (
      <div className="min-h-screen bg-[#f6f8f7] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-7 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">অ্যাকাউন্ট সাময়িকভাবে নিষ্ক্রিয়</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            আপনার অ্যাকাউন্টটি অ্যাডমিন কর্তৃক নিষ্ক্রিয় করা হয়েছে। পুনরায় সক্রিয় করতে অ্যাডমিনের সাথে যোগাযোগ করুন।
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
          >
            লগআউট করুন
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: NavSection | 'excel' | 'pdf';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
    { id: 'new-income', label: 'নতুন আয়', icon: PlusCircle },
    { id: 'new-expense', label: 'নতুন ব্যয়', icon: MinusCircle },
    { id: 'daily-ledger', label: 'দৈনিক হিসাব', icon: BookOpen },
    { id: 'monthly-ledger', label: 'মাসিক হিসাব', icon: CalendarRange },
    { id: 'transactions', label: 'সকল লেনদেন', icon: ListOrdered },
    { id: 'reports', label: 'রিপোর্ট', icon: BarChart3 },
    { id: 'excel', label: 'Excel ডাউনলোড', icon: FileSpreadsheet },
    { id: 'pdf', label: 'PDF ডাউনলোড', icon: FileDown },
    { id: 'profile', label: 'প্রোফাইল ও সেটিংস', icon: Settings },
    { id: 'backup', label: 'ব্যাকআপ', icon: DatabaseBackup },
  ];

  if (isEffectiveAdmin) {
    navItems.push({ id: 'admin', label: 'অ্যাডমিন প্যানেল', icon: Shield });
  }

  const handleMenuSelect = (id: NavSection | 'excel' | 'pdf') => {
    setMobileMenuOpen(false);
    if (id === 'excel') {
      handleDownloadExcel();
      return;
    }
    if (id === 'pdf') {
      handleDownloadPdf();
      return;
    }
    setActiveSection(id);
  };

  const activeEntryDate = formatIsoDate(selectedYear, selectedMonth, selectedDay);

  return (
    <div className="min-h-screen bg-[#f6f8f7] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="px-5 py-5 border-b border-slate-200">
          <p className="text-lg font-bold text-[#0f3d2e] leading-snug">
            দৈনিক আয়-ব্যয় হিসাব-জোম্মান
          </p>
          <p className="text-xs text-slate-500 mt-1 truncate">
            {profile?.name ?? 'ব্যবহারকারী'}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="প্রধান মেনু">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleMenuSelect(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0f3d2e] text-white font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-1.5">
          <PWAInstallButton variant="sidebar" />
          <ShareDistributeButton variant="sidebar" />
          <button
            type="button"
            onClick={handleLogout}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-medium text-rose-700 hover:bg-rose-50 flex items-center gap-3 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Sticky Header (52px) */}
      <header className="no-print lg:hidden sticky top-0 z-30 h-[52px] bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="মেনু খুলুন"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>

        <span className="text-sm font-bold text-[#0f3d2e] truncate">
          দৈনিক আয়-ব্যয় হিসাব-জোম্মান
        </span>

        <span className="text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap shrink-0">
          {formatBDT(monthLedger.closingBalance)}
        </span>
      </header>

      {/* Mobile Full Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col z-10 shadow-2xl">
            <div className="px-4 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-base font-bold text-[#0f3d2e] truncate">হিসাব-জোম্মান</p>
                <p className="text-xs text-slate-500 truncate">{profile?.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="মেনু বন্ধ করুন"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-3 py-2.5 border-b border-slate-100 bg-slate-50/80 grid grid-cols-2 gap-2">
              <select
                aria-label="মোবাইল মাস নির্বাচন"
                value={selectedMonth}
                onChange={(e) => handleMonthYearChange(selectedYear, Number(e.target.value))}
                className="min-h-[40px] px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
              >
                {BENGALI_MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>
              <select
                aria-label="মোবাইল বছর নির্বাচন"
                value={selectedYear}
                onChange={(e) => handleMonthYearChange(Number(e.target.value), selectedMonth)}
                className="min-h-[40px] px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800"
              >
                {Array.from({ length: 11 }, (_, i) => 2022 + i).map((y) => (
                  <option key={y} value={y}>
                    {toBengaliDigits(y)}
                  </option>
                ))}
              </select>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleMenuSelect(item.id)}
                    className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-medium flex items-center gap-3 cursor-pointer ${
                      active
                        ? 'bg-[#0f3d2e] text-white font-semibold'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3 border-t border-slate-200 space-y-2">
              <PWAInstallButton variant="sidebar" />
              <ShareDistributeButton variant="sidebar" />
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold text-rose-700 hover:bg-rose-50 flex items-center gap-3 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>লগআউট</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Desktop Contextual Toolbar */}
        <div className="no-print hidden lg:flex items-center justify-between gap-4 px-8 py-3.5 bg-white border-b border-slate-200">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-slate-800">
              {navItems.find((i) => i.id === activeSection)?.label ?? 'ড্যাশবোর্ড'}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <div className="flex items-center gap-2">
              <select
                aria-label="সক্রিয় মাস"
                value={selectedMonth}
                onChange={(e) => handleMonthYearChange(selectedYear, Number(e.target.value))}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
              >
                {BENGALI_MONTHS.map((mName, idx) => (
                  <option key={mName} value={idx + 1}>
                    {mName}
                  </option>
                ))}
              </select>
              <select
                aria-label="সক্রিয় বছর"
                value={selectedYear}
                onChange={(e) => handleMonthYearChange(Number(e.target.value), selectedMonth)}
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
              >
                {Array.from({ length: 11 }, (_, i) => 2022 + i).map((y) => (
                  <option key={y} value={y}>
                    {toBengaliDigits(y)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 tabular-nums">
              মাসের জমা: <strong className="text-slate-900">{formatBDT(monthLedger.closingBalance)}</strong>
            </span>
            <PWAInstallButton variant="toolbar" />
            <button
              type="button"
              onClick={() =>
                setEntryModalState({
                  open: true,
                  type: 'income',
                  date: activeEntryDate,
                  editingEntry: null,
                })
              }
              className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#0f3d2e] text-white text-xs font-semibold hover:bg-emerald-900 whitespace-nowrap cursor-pointer"
            >
              + দ্রুত এন্ট্রি
            </button>
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {dataLoading ? (
            <div className="space-y-4">
              <div className="h-24 bg-white border border-slate-200 rounded-2xl animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse" />
                <div className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse" />
                <div className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse" />
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                {activeSection === 'dashboard' && (
                  <DashboardView
                    userName={profile?.name ?? 'ব্যবহারকারী'}
                    todayIso={todayIso}
                    todaySummary={todaySummary}
                    monthLedger={monthLedger}
                    recentEntries={recentEntries}
                    onNavigate={(sec) => setActiveSection(sec)}
                    onQuickAdd={(type) =>
                      setEntryModalState({
                        open: true,
                        type,
                        date: todayIso,
                        editingEntry: null,
                      })
                    }
                    onOpenDay={(day) => {
                      setSelectedDay(day);
                      setActiveSection('daily-ledger');
                    }}
                    onEditEntry={(entry) =>
                      setEntryModalState({
                        open: true,
                        type: entry.type,
                        date: entry.date,
                        editingEntry: entry,
                      })
                    }
                    onDeleteEntry={(entry) => setDeleteTarget(entry)}
                  />
                )}

                {activeSection === 'new-income' && (
                  <EntryFormView
                    key={`page-income-${activeEntryDate}`}
                    initialType="income"
                    initialDate={activeEntryDate}
                    existingEntries={entries}
                    onSave={handleSaveEntry}
                  />
                )}

                {activeSection === 'new-expense' && (
                  <EntryFormView
                    key={`page-expense-${activeEntryDate}`}
                    initialType="expense"
                    initialDate={activeEntryDate}
                    existingEntries={entries}
                    onSave={handleSaveEntry}
                  />
                )}

                {activeSection === 'daily-ledger' && (
                  <DailyLedgerView
                    monthLedger={monthLedger}
                    selectedDayNumber={selectedDay}
                    onSelectDay={(d) => setSelectedDay(d)}
                    onAddEntryAtSlot={(date, type, serialNo) =>
                      setEntryModalState({
                        open: true,
                        type,
                        date,
                        serialNo,
                        editingEntry: null,
                      })
                    }
                    onEditEntry={(entry) =>
                      setEntryModalState({
                        open: true,
                        type: entry.type,
                        date: entry.date,
                        editingEntry: entry,
                      })
                    }
                    onDeleteEntry={(entry) => setDeleteTarget(entry)}
                  />
                )}

                {activeSection === 'monthly-ledger' && (
                  <MonthlyLedgerView
                    key={`${selectedMonthKey}-${activeMonthConfig?.openingCash ?? monthLedger.openingCash}-${activeMonthConfig?.carryForwardEnabled ?? true}`}
                    selectedYear={selectedYear}
                    selectedMonth={selectedMonth}
                    monthLedger={monthLedger}
                    monthConfig={activeMonthConfig}
                    previousMonthClosing={prevMonthLedger.closingBalance}
                    onChangeMonthYear={handleMonthYearChange}
                    onSaveMonthConfig={handleSaveMonthConfig}
                    onSelectDayInLedger={(day) => {
                      setSelectedDay(day);
                      setActiveSection('daily-ledger');
                    }}
                  />
                )}

                {activeSection === 'transactions' && (
                  <TransactionsView
                    entries={entries}
                    onQuickAdd={(type) =>
                      setEntryModalState({
                        open: true,
                        type,
                        date: activeEntryDate,
                        editingEntry: null,
                      })
                    }
                    onEditEntry={(entry) =>
                      setEntryModalState({
                        open: true,
                        type: entry.type,
                        date: entry.date,
                        editingEntry: entry,
                      })
                    }
                    onDeleteEntry={(entry) => setDeleteTarget(entry)}
                  />
                )}

                {activeSection === 'reports' && (
                  <ReportsView
                    userName={profile?.name ?? 'ব্যবহারকারী'}
                    monthLedger={monthLedger}
                    selectedDayNumber={selectedDay}
                    annualSummary={annualSummary}
                    onSelectDay={(d) => setSelectedDay(d)}
                  />
                )}

                {activeSection === 'profile' && profile && (
                  <ProfileSettingsView
                    profile={profile}
                    isPreviewMode={isPreviewMode}
                    onSaveProfile={handleSaveProfile}
                  />
                )}

                {activeSection === 'backup' && profile && (
                  <BackupView
                    profile={profile}
                    months={months}
                    entries={entries}
                    monthLedger={monthLedger}
                    annualSummary={annualSummary}
                    onRestoreBackup={handleRestoreBackup}
                  />
                )}

                {activeSection === 'admin' && isEffectiveAdmin && profile && (
                  <AdminUsersView
                    currentUid={profile.uid}
                    users={adminUsers}
                    loading={adminLoading}
                    onRefresh={handleRefreshAdminUsers}
                    onToggleUserStatus={handleToggleUserStatus}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>

      {/* Mobile Thumb-Zone Bottom Tab Bar (60px, total sticky <= 15% of 844px) */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[60px] bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        {(
          [
            { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
            { id: 'daily-ledger', label: 'দৈনিক খাতা', icon: BookOpen },
            { id: 'new-income', label: 'নতুন আয়', icon: PlusCircle },
            { id: 'reports', label: 'রিপোর্ট', icon: BarChart3 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[#0f3d2e] font-bold' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Entry Add/Edit Modal */}
      {entryModalState.open && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <EntryFormView
            key={`modal-${entryModalState.editingEntry?.id ?? 'new'}-${entryModalState.type}-${entryModalState.date}-${entryModalState.serialNo ?? 0}`}
            isModal
            initialType={entryModalState.type}
            initialDate={entryModalState.date}
            initialSerial={entryModalState.serialNo}
            editingEntry={entryModalState.editingEntry}
            existingEntries={entries}
            onSave={handleSaveEntry}
            onCancel={() =>
              setEntryModalState((s) => ({ ...s, open: false, editingEntry: null }))
            }
          />
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="no-print fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">লেনদেন মুছে ফেলবেন?</h3>
            <p className="text-sm text-slate-600">
              &ldquo;{deleteTarget.description}&rdquo; ({formatBDT(deleteTarget.amount)}) মুছে ফেললে এটি স্থায়ীভাবে বাদ যাবে এবং ক্যাশ হিসাব স্বয়ংক্রিয়ভাবে সমন্বয় হবে।
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-700 text-white text-sm font-semibold hover:bg-rose-800 cursor-pointer"
              >
                মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Banner */}
      {toastMsg && (
        <div
          role="status"
          className="no-print fixed bottom-20 lg:bottom-6 right-4 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl text-sm font-medium shadow-lg"
        >
          {toastMsg}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
