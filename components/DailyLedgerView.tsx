'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Grid2x2,
  ListChecks,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  DayLedgerSummary,
  EntryType,
  LedgerEntry,
  MonthLedgerSummary,
} from '@/lib/types';
import {
  BENGALI_MONTHS,
  formatBDT,
  formatBengaliDate,
  formatBengaliLongDate,
  padTwo,
  toBengaliDigits,
} from '@/lib/bengali';

export default function DailyLedgerView({
  monthLedger,
  selectedDayNumber,
  onSelectDay,
  onAddEntryAtSlot,
  onEditEntry,
  onDeleteEntry,
}: {
  monthLedger: MonthLedgerSummary;
  selectedDayNumber: number;
  onSelectDay: (day: number) => void;
  onAddEntryAtSlot: (date: string, type: EntryType, serialNo: number) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
}) {
  const [viewMode, setViewMode] = useState<'single' | 'five-day'>('single');
  const [extraIncomeSlots, setExtraIncomeSlots] = useState(0);
  const [extraExpenseSlots, setExtraExpenseSlots] = useState(0);

  const safeDayIndex = Math.max(0, Math.min(monthLedger.days.length - 1, selectedDayNumber - 1));
  const currentDay: DayLedgerSummary = monthLedger.days[safeDayIndex] ?? monthLedger.days[0];

  const incomeSlotsCount = Math.max(
    BLUEPRINT_LIMITS.DEFAULT_DAILY_SLOTS + extraIncomeSlots,
    currentDay.incomes.length,
    ...currentDay.incomes.map((i) => i.serialNo),
  );

  const expenseSlotsCount = Math.max(
    BLUEPRINT_LIMITS.DEFAULT_DAILY_SLOTS + extraExpenseSlots,
    currentDay.expenses.length,
    ...currentDay.expenses.map((e) => e.serialNo),
  );

  // 5-day band containing selectedDayNumber (matches user's 5-day-per-page Excel layout)
  const bandStartIndex = Math.floor(safeDayIndex / 5) * 5;
  const fiveDayBand = useMemo(
    () => monthLedger.days.slice(bandStartIndex, bandStartIndex + 5),
    [monthLedger.days, bandStartIndex],
  );

  const renderSlotRows = (
    entries: LedgerEntry[],
    slotCount: number,
    type: EntryType,
  ) => {
    const bySerial = new Map<number, LedgerEntry>();
    const overflowEntries: LedgerEntry[] = [];

    for (const item of entries) {
      if (!bySerial.has(item.serialNo) && item.serialNo >= 1 && item.serialNo <= slotCount) {
        bySerial.set(item.serialNo, item);
      } else {
        overflowEntries.push(item);
      }
    }

    const rows: Array<{ slot: number; entry?: LedgerEntry }> = [];
    for (let s = 1; s <= slotCount; s++) {
      rows.push({ slot: s, entry: bySerial.get(s) });
    }
    for (const extra of overflowEntries) {
      rows.push({ slot: extra.serialNo, entry: extra });
    }

    return rows.map(({ slot, entry }, idx) => (
      <tr
        key={`${type}_${slot}_${entry?.id ?? idx}`}
        className="border-b border-slate-100 hover:bg-slate-50/80 transition-colors"
      >
        <td className="py-2.5 px-3 text-xs font-semibold text-slate-500 tabular-nums w-12">
          {toBengaliDigits(slot)}
        </td>
        <td className="py-2.5 px-3 text-sm">
          {entry ? (
            <div>
              <p className="font-medium text-slate-900">{entry.description}</p>
              {entry.note && <p className="text-xs text-slate-500 mt-0.5">{entry.note}</p>}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAddEntryAtSlot(currentDay.date, type, slot)}
              className="text-xs text-slate-400 hover:text-emerald-800 inline-flex items-center gap-1 min-h-[36px] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>সারি {toBengaliDigits(slot)}-এ যুক্ত করুন</span>
            </button>
          )}
        </td>
        <td className="py-2.5 px-3 text-right text-sm font-bold tabular-nums whitespace-nowrap">
          {entry ? (
            <span className={type === 'income' ? 'text-emerald-700' : 'text-rose-700'}>
              {formatBDT(entry.amount)}
            </span>
          ) : (
            <span className="text-slate-300">—</span>
          )}
        </td>
        <td className="py-2 px-2 text-right w-24">
          {entry && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onEditEntry(entry)}
                aria-label={`${entry.description} সম্পাদনা`}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteEntry(entry)}
                aria-label={`${entry.description} মুছুন`}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </td>
      </tr>
    ));
  };

  const monthName = BENGALI_MONTHS[monthLedger.month - 1] ?? '';

  return (
    <div className="space-y-5">
      {/* Top Bar: Day Navigation & View Mode Toggle */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            দৈনিক হিসাব · দিন {toBengaliDigits(padTwo(currentDay.day))}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {formatBengaliLongDate(currentDay.date)} · {monthName} {toBengaliDigits(monthLedger.year)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('single')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'single' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <ListChecks className="w-4 h-4" />
              একক দিন খাতা
            </button>
            <button
              type="button"
              onClick={() => setViewMode('five-day')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'five-day' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Grid2x2 className="w-4 h-4" />
              ৫-দিন এক্সেল শীট
            </button>
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={currentDay.day <= 1}
              onClick={() => onSelectDay(currentDay.day - 1)}
              aria-label="আগের দিন"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={currentDay.day >= monthLedger.daysInMonth}
              onClick={() => onSelectDay(currentDay.day + 1)}
              aria-label="পরের দিন"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Day Selector Strip (1..28/29/30/31) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2.5 overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {monthLedger.days.map((d) => {
            const active = d.day === currentDay.day;
            const hasActivity = d.incomes.length > 0 || d.expenses.length > 0;
            return (
              <button
                key={d.day}
                type="button"
                onClick={() => onSelectDay(d.day)}
                className={`min-w-[44px] min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-semibold tabular-nums transition-colors flex flex-col items-center justify-center cursor-pointer ${
                  active
                    ? 'bg-[#0f3d2e] text-white'
                    : hasActivity
                      ? 'bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                      : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{toBengaliDigits(padTwo(d.day))}</span>
              </button>
            );
          })}
        </div>
      </div>

      {viewMode === 'single' ? (
        <>
          {/* Exact Excel-Reference Daily Summary Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">আগের দিনের ক্যাশ</p>
              <p className="text-lg font-bold text-slate-900 tabular-nums mt-1">
                {formatBDT(currentDay.openingCash)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">আজকের আয়</p>
              <p className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
                {formatBDT(currentDay.todayIncome)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">মোট আয় (ক্যাশ + আয়)</p>
              <p className="text-lg font-bold text-slate-900 tabular-nums mt-1">
                {formatBDT(currentDay.totalIncome)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">মোট ব্যয়</p>
              <p className="text-lg font-bold text-rose-700 tabular-nums mt-1">
                {formatBDT(currentDay.totalExpense)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 bg-[#0f3d2e] text-white rounded-xl p-4">
              <p className="text-xs text-emerald-200">বর্তমান জমা</p>
              <p className="text-lg font-bold tabular-nums mt-1">
                {formatBDT(currentDay.closingBalance)}
              </p>
            </div>
          </div>

          {/* Side-by-side 15-row Income & Expense Ledgers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Income Table */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3.5 bg-emerald-900 text-white flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold">আয়ের বিবরণ (১৫+ সারি)</h2>
                  <p className="text-xs text-emerald-200 tabular-nums">
                    আজকের আয়: {formatBDT(currentDay.todayIncome)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAddEntryAtSlot(
                      currentDay.date,
                      'income',
                      currentDay.incomes.length + 1,
                    )
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white text-emerald-950 text-xs font-semibold hover:bg-emerald-50 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  নতুন আয়
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-3 w-16 whitespace-nowrap">ক্রঃ নং</th>
                      <th className="py-2.5 px-3">বিবরণ</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">টাকা</th>
                      <th className="py-2.5 px-2 text-right w-24 whitespace-nowrap">পদক্ষেপ</th>
                    </tr>
                  </thead>
                  <tbody>{renderSlotRows(currentDay.incomes, incomeSlotsCount, 'income')}</tbody>
                  <tfoot>
                    <tr className="bg-emerald-50/70 border-t border-slate-200 text-sm font-bold">
                      <td colSpan={2} className="py-3 px-3 text-slate-800">
                        মোট আয় (প্রারম্ভিক ক্যাশ সহ)
                      </td>
                      <td className="py-3 px-3 text-right text-emerald-800 tabular-nums">
                        {formatBDT(currentDay.totalIncome)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="p-3 border-t border-slate-100 flex justify-between items-center">
                <span className="text-xs text-slate-500">
                  মোট সারি: {toBengaliDigits(incomeSlotsCount)}টি
                </span>
                <button
                  type="button"
                  onClick={() => setExtraIncomeSlots((s) => s + 5)}
                  className="text-xs font-semibold text-emerald-800 hover:underline min-h-[36px] px-2 cursor-pointer"
                >
                  + আরও ৫টি সারি যোগ করুন
                </button>
              </div>
            </div>

            {/* Expense Table */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3.5 bg-slate-900 text-amber-300 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold">ব্যয়ের বিবরণ (১৫+ সারি)</h2>
                  <p className="text-xs text-slate-300 tabular-nums">
                    মোট ব্যয়: {formatBDT(currentDay.totalExpense)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAddEntryAtSlot(
                      currentDay.date,
                      'expense',
                      currentDay.expenses.length + 1,
                    )
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-300 text-slate-950 text-xs font-semibold hover:bg-amber-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  নতুন ব্যয়
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-3 w-16 whitespace-nowrap">ক্রঃ নং</th>
                      <th className="py-2.5 px-3">বিবরণ</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">টাকা</th>
                      <th className="py-2.5 px-2 text-right w-24 whitespace-nowrap">পদক্ষেপ</th>
                    </tr>
                  </thead>
                  <tbody>{renderSlotRows(currentDay.expenses, expenseSlotsCount, 'expense')}</tbody>
                  <tfoot>
                    <tr className="bg-rose-50/70 border-t border-slate-200 text-sm font-bold">
                      <td colSpan={2} className="py-3 px-3 text-slate-800">
                        মোট ব্যয়
                      </td>
                      <td className="py-3 px-3 text-right text-rose-800 tabular-nums">
                        {formatBDT(currentDay.totalExpense)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="p-3 border-t border-slate-100 flex justify-between items-center">
                <span className="text-xs text-slate-500">
                  মোট সারি: {toBengaliDigits(expenseSlotsCount)}টি
                </span>
                <button
                  type="button"
                  onClick={() => setExtraExpenseSlots((s) => s + 5)}
                  className="text-xs font-semibold text-slate-800 hover:underline min-h-[36px] px-2 cursor-pointer"
                >
                  + আরও ৫টি সারি যোগ করুন
                </button>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* 5-Day Excel Sheet View Matching User Reference */
        <div className="bg-white border border-slate-200 rounded-2xl p-4 overflow-x-auto">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-bold text-slate-900">
              ৫-দিনের পাশাপাশি এক্সেল কাঠামো (দিন {toBengaliDigits(padTwo(fiveDayBand[0]?.day ?? 1))} –{' '}
              {toBengaliDigits(padTwo(fiveDayBand[fiveDayBand.length - 1]?.day ?? 5))})
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={bandStartIndex === 0}
                onClick={() => onSelectDay(Math.max(1, bandStartIndex - 4))}
                className="min-h-[38px] px-3 py-1 rounded-lg border border-slate-300 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                আগের ৫ দিন
              </button>
              <button
                type="button"
                disabled={bandStartIndex + 5 >= monthLedger.days.length}
                onClick={() =>
                  onSelectDay(Math.min(monthLedger.days.length, bandStartIndex + 6))
                }
                className="min-h-[38px] px-3 py-1 rounded-lg border border-slate-300 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                পরের ৫ দিন
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 min-w-[980px]">
            {fiveDayBand.map((d) => {
              const combined = [
                ...d.incomes.map((inc) => ({ label: `[আয়] ${inc.description}`, amount: inc.amount, type: 'income' as const })),
                ...d.expenses.map((exp) => ({ label: exp.description, amount: exp.amount, type: 'expense' as const })),
              ];
              const rowLen = Math.max(15, combined.length);
              return (
                <div
                  key={d.day}
                  className="border border-slate-300 rounded-lg overflow-hidden flex flex-col text-xs"
                >
                  <div className="bg-slate-950 text-amber-300 font-bold text-center py-1.5 px-2">
                    দৈনিক আয়-ব্যয় রিপোর্ট
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectDay(d.day);
                      setViewMode('single');
                    }}
                    className="bg-amber-100 text-slate-900 font-bold text-center py-1 border-b border-slate-300 hover:bg-amber-200 cursor-pointer"
                  >
                    দিন : {toBengaliDigits(padTwo(d.day))}
                  </button>
                  <div className="px-2 py-1 space-y-0.5 bg-white border-b border-slate-300 tabular-nums">
                    <div className="flex justify-between">
                      <span>ক্যাশ :-</span>
                      <span className="font-semibold">{formatBDT(d.openingCash)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>আজকের আয় :-</span>
                      <span className="font-semibold text-emerald-700">{formatBDT(d.todayIncome)}</span>
                    </div>
                    <div className="text-[11px] text-slate-600 text-center pt-0.5">
                      তারিখ :- {formatBengaliDate(d.date)}
                    </div>
                  </div>
                  <div className="grid grid-cols-12 bg-slate-100 border-b border-slate-300 font-bold text-slate-800 py-1 px-1.5">
                    <span className="col-span-2">ক্রঃ</span>
                    <span className="col-span-6">বিবরণ</span>
                    <span className="col-span-4 text-right">টাকা</span>
                  </div>
                  <div className="divide-y divide-slate-200 flex-1 bg-white">
                    {Array.from({ length: rowLen }).map((_, idx) => {
                      const item = combined[idx];
                      return (
                        <div key={idx} className="grid grid-cols-12 px-1.5 py-1 min-h-[24px] items-center">
                          <span className="col-span-2 text-slate-500 tabular-nums">
                            {toBengaliDigits(idx + 1)}
                          </span>
                          <span className="col-span-6 truncate text-slate-800">
                            {item?.label ?? ''}
                          </span>
                          <span
                            className={`col-span-4 text-right tabular-nums font-medium ${
                              item?.type === 'income' ? 'text-emerald-700' : 'text-slate-900'
                            }`}
                          >
                            {item ? formatBDT(item.amount) : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <div className="bg-emerald-50 border-t border-slate-300 p-2 space-y-1 font-semibold tabular-nums">
                    <div className="flex justify-between text-slate-700">
                      <span>মোট আয় :-</span>
                      <span>{formatBDT(d.totalIncome)}</span>
                    </div>
                    <div className="flex justify-between text-rose-700">
                      <span>মোট ব্যয় :-</span>
                      <span>{formatBDT(d.totalExpense)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-950 font-bold pt-0.5 border-t border-emerald-200">
                      <span>বর্তমান জমা :-</span>
                      <span>{formatBDT(d.closingBalance)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
