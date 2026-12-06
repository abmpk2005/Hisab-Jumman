'use client';

import React, { useState } from 'react';
import { Calendar, Check, Save } from 'lucide-react';
import { MonthLedgerConfig, MonthLedgerSummary } from '@/lib/types';
import {
  BENGALI_MONTHS,
  formatBDT,
  formatBengaliDate,
  padTwo,
  parseBengaliNumber,
  toBengaliDigits,
} from '@/lib/bengali';

export default function MonthlyLedgerView({
  selectedYear,
  selectedMonth,
  monthLedger,
  monthConfig,
  previousMonthClosing,
  onChangeMonthYear,
  onSaveMonthConfig,
  onSelectDayInLedger,
}: {
  selectedYear: number;
  selectedMonth: number;
  monthLedger: MonthLedgerSummary;
  monthConfig?: MonthLedgerConfig;
  previousMonthClosing: number;
  onChangeMonthYear: (year: number, month: number) => void;
  onSaveMonthConfig: (config: {
    openingCash: number;
    carryForwardEnabled: boolean;
    note: string;
  }) => Promise<void>;
  onSelectDayInLedger: (day: number) => void;
}) {
  const [carryForwardEnabled, setCarryForwardEnabled] = useState(
    monthConfig?.carryForwardEnabled ?? true,
  );
  const [openingInput, setOpeningInput] = useState(
    String(monthConfig ? monthConfig.openingCash : monthLedger.openingCash),
  );
  const [note, setNote] = useState(monthConfig?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrMsg('');
    setStatusMsg('');

    const parsedOpening = carryForwardEnabled
      ? previousMonthClosing
      : parseBengaliNumber(openingInput, { allowZero: true, allowNegative: true });

    if (parsedOpening === null) {
      setErrMsg('সঠিক প্রারম্ভিক ক্যাশ লিখুন (বাংলা বা ইংরেজি সংখ্যায়)।');
      return;
    }

    setBusy(true);
    try {
      await onSaveMonthConfig({
        openingCash: parsedOpening,
        carryForwardEnabled,
        note: note.trim(),
      });
      setStatusMsg('মাসিক প্রারম্ভিক হিসাব সংরক্ষিত হয়েছে।');
    } catch {
      setErrMsg('সংরক্ষণ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  };

  const years = Array.from({ length: 11 }, (_, idx) => 2022 + idx);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            মাসিক হিসাব · {BENGALI_MONTHS[selectedMonth - 1]} {toBengaliDigits(selectedYear)}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            মোট {toBengaliDigits(monthLedger.daysInMonth)} দিনের স্বয়ংক্রিয় ক্যালেন্ডার ও ক্যাশ সমন্বয়
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="মাস নির্বাচন করুন"
            value={selectedMonth}
            onChange={(e) => onChangeMonthYear(selectedYear, Number(e.target.value))}
            className="min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800"
          >
            {BENGALI_MONTHS.map((mName, idx) => (
              <option key={mName} value={idx + 1}>
                {mName}
              </option>
            ))}
          </select>

          <select
            aria-label="বছর নির্বাচন করুন"
            value={selectedYear}
            onChange={(e) => onChangeMonthYear(Number(e.target.value), selectedMonth)}
            className="min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {toBengaliDigits(y)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Month Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">মাসের প্রারম্ভিক ক্যাশ</p>
          <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">
            {formatBDT(monthLedger.openingCash)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">পুরো মাসের মোট আয়</p>
          <p className="text-xl font-bold text-emerald-700 tabular-nums mt-1">
            {formatBDT(monthLedger.totalIncomeOnly)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">পুরো মাসের মোট ব্যয়</p>
          <p className="text-xl font-bold text-rose-700 tabular-nums mt-1">
            {formatBDT(monthLedger.totalExpense)}
          </p>
        </div>
        <div className="bg-[#0f3d2e] text-white rounded-2xl p-4">
          <p className="text-xs text-emerald-200">মাস শেষে অবশিষ্ট জমা</p>
          <p className="text-xl font-bold tabular-nums mt-1">
            {formatBDT(monthLedger.closingBalance)}
          </p>
        </div>
      </div>

      {/* Carry-forward & Opening Cash Control */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-700" />
              পূর্ববর্তী মাসের হিসাব বহন ও প্রারম্ভিক ক্যাশ
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              আগের মাসের সমাপনী জমা: <strong className="text-slate-800">{formatBDT(previousMonthClosing)}</strong>
            </p>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={carryForwardEnabled}
              onChange={(e) => setCarryForwardEnabled(e.target.checked)}
              className="w-4 h-4 accent-emerald-800"
            />
            <span>আগের মাসের জমা স্বয়ংক্রিয়ভাবে বহন করুন</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="month-opening" className="block text-xs font-medium text-slate-600 mb-1.5">
              ১লা তারিখের প্রারম্ভিক ক্যাশ (৳)
            </label>
            <input
              id="month-opening"
              type="text"
              disabled={carryForwardEnabled}
              value={carryForwardEnabled ? toBengaliDigits(previousMonthClosing) : openingInput}
              onChange={(e) => setOpeningInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 bg-white disabled:bg-slate-100 border border-slate-300 rounded-xl text-sm font-semibold tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="month-note" className="block text-xs font-medium text-slate-600 mb-1.5">
              মাসিক নোট (ঐচ্ছিক)
            </label>
            <input
              id="month-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="মাসের মন্তব্য লিখুন"
              className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0f3d2e] text-white text-sm font-semibold hover:bg-emerald-900 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{busy ? 'সংরক্ষণ হচ্ছে...' : 'প্রারম্ভিক ক্যাশ সংরক্ষণ'}</span>
          </button>
        </div>

        {statusMsg && (
          <p className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1.5">
            <Check className="w-4 h-4" />
            {statusMsg}
          </p>
        )}
        {errMsg && <p className="text-xs text-rose-700 font-medium">{errMsg}</p>}
      </form>

      {/* Complete 28/29/30/31 Day Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            দিনভিত্তিক হিসাব তালিকা (ক্লিক করে বিস্তারিত দেখুন)
          </h2>
          <span className="text-xs text-slate-500">
            মোট {toBengaliDigits(monthLedger.daysInMonth)} দিন
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">দিন</th>
                <th className="py-3 px-4">তারিখ</th>
                <th className="py-3 px-4 text-right">প্রারম্ভিক ক্যাশ</th>
                <th className="py-3 px-4 text-right">আজকের আয়</th>
                <th className="py-3 px-4 text-right">মোট আয়</th>
                <th className="py-3 px-4 text-right">মোট ব্যয়</th>
                <th className="py-3 px-4 text-right">বর্তমান জমা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {monthLedger.days.map((d) => {
                const hasTx = d.incomes.length > 0 || d.expenses.length > 0;
                return (
                  <tr
                    key={d.day}
                    className={`hover:bg-emerald-50/50 transition-colors ${
                      hasTx ? 'bg-white' : 'bg-slate-50/40'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-semibold">
                      <button
                        type="button"
                        onClick={() => onSelectDayInLedger(d.day)}
                        className="text-emerald-800 hover:underline tabular-nums cursor-pointer min-h-[36px]"
                      >
                        দিন {toBengaliDigits(padTwo(d.day))}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                      {formatBengaliDate(d.date)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                      {formatBDT(d.openingCash)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-emerald-700 font-medium">
                      {formatBDT(d.todayIncome)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-slate-900 font-semibold">
                      {formatBDT(d.totalIncome)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-rose-700 font-medium">
                      {formatBDT(d.totalExpense)}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums font-bold text-slate-900">
                      {formatBDT(d.closingBalance)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
