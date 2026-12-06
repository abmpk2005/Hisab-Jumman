'use client';

import React, { useState } from 'react';
import { DayLedgerSummary } from '@/lib/types';
import { formatBDT, formatBengaliDate, padTwo, toBengaliDigits } from '@/lib/bengali';

export default function IncomeExpenseChart({
  days,
  onSelectDay,
}: {
  days: DayLedgerSummary[];
  onSelectDay?: (day: number) => void;
}) {
  const [hoveredDay, setHoveredDay] = useState<DayLedgerSummary | null>(null);

  const maxVal = Math.max(
    1000,
    ...days.map((d) => Math.max(d.todayIncome, d.totalExpense)),
  );

  const activeDay =
    hoveredDay ??
    days.find((d) => d.todayIncome > 0 || d.totalExpense > 0) ??
    days[0] ??
    null;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">আয় ও ব্যয়ের গ্রাফ</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            প্রতিদিনের আয় (সবুজ) বনাম ব্যয় (লাল) তুলনা — যেকোনো দিনে ক্লিক বা মাউস রাখুন
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
            আয়
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-600 inline-block" />
            ব্যয়
          </span>
        </div>
      </div>

      {activeDay && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs sm:text-sm">
          <span className="font-semibold text-slate-800">
            দিন {toBengaliDigits(padTwo(activeDay.day))} · {formatBengaliDate(activeDay.date)}
          </span>
          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span className="text-emerald-700 font-semibold">
              আয়: {formatBDT(activeDay.todayIncome)}
            </span>
            <span className="text-rose-700 font-semibold">
              ব্যয়: {formatBDT(activeDay.totalExpense)}
            </span>
            <span className="text-slate-900 font-bold">
              জমা: {formatBDT(activeDay.closingBalance)}
            </span>
          </div>
        </div>
      )}

      <div className="w-full overflow-x-auto pb-1">
        <div className="min-w-[560px]">
          <div className="h-48 flex items-end gap-1 pt-4 border-b border-slate-200">
            {days.map((d) => {
              const incPct = Math.max(d.todayIncome > 0 ? 4 : 0, Math.round((d.todayIncome / maxVal) * 100));
              const expPct = Math.max(d.totalExpense > 0 ? 4 : 0, Math.round((d.totalExpense / maxVal) * 100));
              const isSelected = activeDay?.day === d.day;

              return (
                <button
                  key={d.day}
                  type="button"
                  onMouseEnter={() => setHoveredDay(d)}
                  onFocus={() => setHoveredDay(d)}
                  onClick={() => {
                    setHoveredDay(d);
                    onSelectDay?.(d.day);
                  }}
                  aria-label={`দিন ${toBengaliDigits(d.day)}: আয় ${formatBDT(d.todayIncome)}, ব্যয় ${formatBDT(d.totalExpense)}`}
                  className={`flex-1 h-full flex flex-col justify-end items-center gap-1 px-0.5 rounded-t-lg transition-colors cursor-pointer ${
                    isSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="w-full flex items-end justify-center gap-0.5 h-36">
                    <div
                      className="w-1/2 max-w-[8px] bg-emerald-600 rounded-t transition-all"
                      style={{ height: `${incPct}%` }}
                    />
                    <div
                      className="w-1/2 max-w-[8px] bg-rose-500 rounded-t transition-all"
                      style={{ height: `${expPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 tabular-nums pb-1">
                    {toBengaliDigits(d.day)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
