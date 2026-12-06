'use client';

import React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Edit3,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  DayLedgerSummary,
  EntryType,
  LedgerEntry,
  MonthLedgerSummary,
  NavSection,
} from '@/lib/types';
import {
  BENGALI_MONTHS,
  formatBDT,
  formatBengaliDate,
  padTwo,
  toBengaliDigits,
} from '@/lib/bengali';
import IncomeExpenseChart from './IncomeExpenseChart';

export default function DashboardView({
  userName,
  todayIso,
  todaySummary,
  monthLedger,
  recentEntries,
  onNavigate,
  onQuickAdd,
  onOpenDay,
  onEditEntry,
  onDeleteEntry,
}: {
  userName: string;
  todayIso: string;
  todaySummary: DayLedgerSummary;
  monthLedger: MonthLedgerSummary;
  recentEntries: LedgerEntry[];
  onNavigate: (section: NavSection) => void;
  onQuickAdd: (type: EntryType) => void;
  onOpenDay: (day: number) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
}) {
  const monthName = BENGALI_MONTHS[monthLedger.month - 1] ?? '';
  const yearBn = toBengaliDigits(monthLedger.year);

  const kpis = [
    {
      label: 'আজকের মোট আয়',
      value: formatBDT(todaySummary.todayIncome),
      sub: `প্রারম্ভিক ক্যাশ: ${formatBDT(todaySummary.openingCash)}`,
      icon: TrendingUp,
      tone: 'text-emerald-700',
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'আজকের মোট ব্যয়',
      value: formatBDT(todaySummary.totalExpense),
      sub: `${toBengaliDigits(todaySummary.expenses.length)}টি এন্ট্রি`,
      icon: TrendingDown,
      tone: 'text-rose-700',
      iconBg: 'bg-rose-50 text-rose-700',
    },
    {
      label: 'বর্তমান ক্যাশ / জমা',
      value: formatBDT(todaySummary.closingBalance),
      sub: `তারিখ: ${formatBengaliDate(todaySummary.date)}`,
      icon: Wallet,
      tone: todaySummary.closingBalance >= 0 ? 'text-slate-900' : 'text-rose-700',
      iconBg: 'bg-slate-100 text-slate-800',
    },
    {
      label: 'চলতি মাসের মোট আয়',
      value: formatBDT(monthLedger.totalIncomeOnly),
      sub: `${monthName} ${yearBn}`,
      icon: ArrowUpRight,
      tone: 'text-emerald-700',
      iconBg: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'চলতি মাসের মোট ব্যয়',
      value: formatBDT(monthLedger.totalExpense),
      sub: `${toBengaliDigits(monthLedger.daysInMonth)} দিনের হিসাব`,
      icon: ArrowDownRight,
      tone: 'text-rose-700',
      iconBg: 'bg-rose-50 text-rose-700',
    },
    {
      label: 'মাসের অবশিষ্ট টাকা',
      value: formatBDT(monthLedger.closingBalance),
      sub: `মাসের প্রারম্ভিক জমা: ${formatBDT(monthLedger.openingCash)}`,
      icon: CalendarDays,
      tone: monthLedger.closingBalance >= 0 ? 'text-emerald-900' : 'text-rose-700',
      iconBg: 'bg-emerald-100/70 text-emerald-900',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
            স্বাগতম, {userName}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {monthName} {yearBn} · আজ {formatBengaliDate(todayIso)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onQuickAdd('income')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0f3d2e] text-white text-sm font-semibold hover:bg-emerald-900 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            নতুন আয়
          </button>
          <button
            type="button"
            onClick={() => onQuickAdd('expense')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-700 text-white text-sm font-semibold hover:bg-rose-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            নতুন ব্যয়
          </button>
          <button
            type="button"
            onClick={() => onNavigate('daily-ledger')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            দৈনিক হিসাব খাতা
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white border border-slate-200 rounded-2xl p-5 flex items-start justify-between gap-3"
            >
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                <p className={`text-2xl font-bold tabular-nums tracking-tight ${kpi.tone}`}>
                  {kpi.value}
                </p>
                <p className="text-xs text-slate-500 truncate">{kpi.sub}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${kpi.iconBg}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7">
          <IncomeExpenseChart days={monthLedger.days} onSelectDay={onOpenDay} />
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">সাম্প্রতিক লেনদেন</h3>
              <p className="text-xs text-slate-500 mt-0.5">সর্বশেষ যুক্ত হওয়া আয় ও ব্যয়</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap cursor-pointer min-h-[36px] px-2"
            >
              সব দেখুন
            </button>
          </div>

          {recentEntries.length === 0 ? (
            <div className="py-10 text-center space-y-3 border border-dashed border-slate-200 rounded-xl">
              <p className="text-sm text-slate-500">এই মাসে এখনো কোনো লেনদেন যুক্ত হয়নি।</p>
              <button
                type="button"
                onClick={() => onQuickAdd('income')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0f3d2e] text-white text-xs font-semibold hover:bg-emerald-900 cursor-pointer"
              >
                প্রথম এন্ট্রি যুক্ত করুন
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentEntries.slice(0, 7).map((entry) => (
                <div
                  key={entry.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {entry.description}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span className={entry.type === 'income' ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                        {entry.type === 'income' ? 'আয়' : 'ব্যয়'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatBengaliDate(entry.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span>ক্রম {toBengaliDigits(padTwo(entry.serialNo))}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-sm font-bold tabular-nums mr-1 ${
                        entry.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {entry.type === 'income' ? '+' : '-'} {formatBDT(entry.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditEntry(entry)}
                      aria-label={`${entry.description} সম্পাদনা করুন`}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry)}
                      aria-label={`${entry.description} মুছুন`}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
