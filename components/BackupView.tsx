'use client';

import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, FileSpreadsheet, ShieldCheck, Upload } from 'lucide-react';
import {
  AnnualSummary,
  BackupPayload,
  LedgerEntry,
  MonthLedgerConfig,
  MonthLedgerSummary,
  UserProfile,
} from '@/lib/types';
import { parseAndValidateBackup } from '@/lib/accounting';
import { downloadBackupJson, downloadExcelReport } from '@/lib/exporters';
import { toBengaliDigits } from '@/lib/bengali';

export default function BackupView({
  profile,
  months,
  entries,
  monthLedger,
  annualSummary,
  onRestoreBackup,
}: {
  profile: UserProfile;
  months: MonthLedgerConfig[];
  entries: LedgerEntry[];
  monthLedger: MonthLedgerSummary;
  annualSummary: AnnualSummary;
  onRestoreBackup: (payload: BackupPayload) => Promise<{
    importedEntries: number;
    skippedDuplicates: number;
  }>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [resultMsg, setResultMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setResultMsg('');
    setErrorMsg('');

    try {
      const text = await file.text();
      const parsed = parseAndValidateBackup(text);
      if (!parsed.ok) {
        setErrorMsg(parsed.error);
        return;
      }
      setBusy(true);
      const res = await onRestoreBackup(parsed.payload);
      setResultMsg(
        `পুনরুদ্ধার সম্পন্ন: ${toBengaliDigits(res.importedEntries)}টি নতুন এন্ট্রি যুক্ত হয়েছে (${toBengaliDigits(res.skippedDuplicates)}টি ডুপ্লিকেট বাদ দেওয়া হয়েছে)।`,
      );
    } catch {
      setErrorMsg('ব্যাকআপ ফাইল পুনরুদ্ধারে সমস্যা হয়েছে।');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">ব্যাকআপ ও পুনরুদ্ধার</h1>
        <p className="text-sm text-slate-500 mt-1">
          আপনার ডিভাইসে অফলাইন ক্যাশ ও ক্লাউডে ডেটা সংরক্ষিত থাকে। অতিরিক্ত নিরাপত্তার জন্য যেকোনো সময় সম্পূর্ণ ব্যাকআপ ডাউনলোড বা পুনরুদ্ধার করুন।
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-900">সম্পূর্ণ হিসাব ব্যাকআপ নিন</h2>
            <p className="text-sm text-slate-600 mt-1">
              মোট {toBengaliDigits(entries.length)}টি লেনদেন এবং {toBengaliDigits(months.length)}টি মাসের প্রারম্ভিক ক্যাশ তথ্য সংরক্ষিত আছে।
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => downloadBackupJson({ profile, months, entries })}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0f3d2e] text-white text-sm font-semibold hover:bg-emerald-900 inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>ব্যাকআপ ডাউনলোড (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadExcelReport({
                userName: profile.name,
                monthLedger,
                annualSummary,
              })
            }
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            <span>Excel ব্যাকআপ (.xlsx)</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">ব্যাকআপ ফাইল থেকে পুনরুদ্ধার</h2>
          <p className="text-sm text-slate-600 mt-1">
            পূর্বে ডাউনলোড করা <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">.json</code> ব্যাকআপ ফাইল নির্বাচন করুন। ডুপ্লিকেট লেনদেন স্বয়ংক্রিয়ভাবে বাদ যাবে।
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
          id="backup-file-input"
        />

        <button
          type="button"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[44px] px-5 py-2.5 rounded-xl border border-emerald-800 text-emerald-900 text-sm font-semibold hover:bg-emerald-50 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Upload className="w-4 h-4" />
          <span>{busy ? 'পুনরুদ্ধার হচ্ছে...' : 'ব্যাকআপ ফাইল আপলোড করুন'}</span>
        </button>

        {resultMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{resultMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
            {errorMsg}
          </div>
        )}
      </div>
    </div>
  );
}
