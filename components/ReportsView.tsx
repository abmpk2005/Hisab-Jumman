'use client';

import React, { useState } from 'react';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import {
  AnnualSummary,
  DayLedgerSummary,
  MonthLedgerSummary,
} from '@/lib/types';
import {
  BENGALI_MONTHS,
  formatBDT,
  formatBengaliDate,
  padTwo,
  toBengaliDigits,
} from '@/lib/bengali';
import { downloadExcelReport, downloadPdfReport } from '@/lib/exporters';

export default function ReportsView({
  userName,
  monthLedger,
  selectedDayNumber,
  annualSummary,
  onSelectDay,
}: {
  userName: string;
  monthLedger: MonthLedgerSummary;
  selectedDayNumber: number;
  annualSummary: AnnualSummary;
  onSelectDay: (day: number) => void;
}) {
  const [reportMode, setReportMode] = useState<'daily' | 'monthly' | 'five-day' | 'annual'>('monthly');
  const [busyPdf, setBusyPdf] = useState(false);

  const selectedDay: DayLedgerSummary =
    monthLedger.days[selectedDayNumber - 1] ?? monthLedger.days[0];
  const monthName = BENGALI_MONTHS[monthLedger.month - 1] ?? '';
  const yearBn = toBengaliDigits(monthLedger.year);

  const handleDownloadPdf = async () => {
    if (busyPdf) return;
    setBusyPdf(true);
    try {
      await downloadPdfReport({
        mode: reportMode === 'five-day' ? 'monthly' : reportMode,
        userName,
        monthLedger,
        selectedDay,
        annualSummary,
      });
    } finally {
      setBusyPdf(false);
    }
  };

  const handleDownloadExcel = () => {
    downloadExcelReport({
      userName,
      monthLedger,
      annualSummary,
    });
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Controls (Hidden on Print) */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">রিপোর্ট ও ডাউনলোড</h1>
          <p className="text-sm text-slate-500 mt-1">
            দৈনিক, মাসিক ও বার্ষিক হিসাব রিপোর্ট দেখুন, PDF/Excel ডাউনলোড বা প্রিন্ট করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busyPdf}
            onClick={handleDownloadPdf}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0f3d2e] text-white text-sm font-semibold hover:bg-emerald-900 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <FileDown className="w-4 h-4" />
            <span>{busyPdf ? 'তৈরি হচ্ছে...' : 'PDF ডাউনলোড'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadExcel}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 inline-flex items-center gap-2 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel ডাউনলোড</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-sm font-semibold hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>প্রিন্ট করুন</span>
          </button>
        </div>
      </div>

      {/* Report Mode Switcher */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl">
          {(
            [
              { id: 'daily', label: 'দৈনিক রিপোর্ট' },
              { id: 'monthly', label: 'মাসিক রিপোর্ট' },
              { id: 'five-day', label: '৫-দিন শীট' },
              { id: 'annual', label: 'বার্ষিক রিপোর্ট' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setReportMode(t.id)}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-semibold cursor-pointer ${
                reportMode === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {reportMode === 'daily' && (
          <div className="flex items-center gap-2">
            <label htmlFor="report-day-select" className="text-sm font-medium text-slate-700">
              দিন নির্বাচন:
            </label>
            <select
              id="report-day-select"
              value={selectedDay.day}
              onChange={(e) => onSelectDay(Number(e.target.value))}
              className="min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm"
            >
              {monthLedger.days.map((d) => (
                <option key={d.day} value={d.day}>
                  দিন {toBengaliDigits(padTwo(d.day))} ({formatBengaliDate(d.date)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Printable Official Report Sheet */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="bg-[#0f3d2e] text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">দৈনিক আয়-ব্যয় হিসাব-জোম্মান</h2>
            <p className="text-sm text-emerald-200 mt-0.5">
              {reportMode === 'daily' &&
                `দৈনিক রিপোর্ট · দিন ${toBengaliDigits(padTwo(selectedDay.day))} · ${formatBengaliDate(selectedDay.date)}`}
              {(reportMode === 'monthly' || reportMode === 'five-day') && `মাসিক রিপোর্ট · ${monthName} ${yearBn}`}
              {reportMode === 'annual' && `বার্ষিক রিপোর্ট · ${yearBn} ইং`}
            </p>
          </div>
          <div className="text-sm sm:text-right">
            <p className="font-semibold">ব্যবহারকারী: {userName}</p>
            <p className="text-xs text-emerald-200 mt-0.5">
              মাস/বছর: {monthName} {yearBn}
            </p>
          </div>
        </div>

        {/* Summary KPIs inside Report */}
        {reportMode === 'daily' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">প্রারম্ভিক ক্যাশ</p>
                <p className="text-lg font-bold tabular-nums mt-1">{formatBDT(selectedDay.openingCash)}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">মোট আয় (ক্যাশ সহ)</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
                  {formatBDT(selectedDay.totalIncome)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">মোট ব্যয়</p>
                <p className="text-lg font-bold text-rose-700 tabular-nums mt-1">
                  {formatBDT(selectedDay.totalExpense)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs text-emerald-800">বর্তমান জমা</p>
                <p className="text-lg font-bold text-emerald-950 tabular-nums mt-1">
                  {formatBDT(selectedDay.closingBalance)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-bold text-emerald-900 mb-2">আয়ের বিস্তারিত বিবরণ</h3>
                <table className="w-full text-sm border border-slate-200">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="p-2 text-left border-b">ক্রম</th>
                      <th className="p-2 text-left border-b">বিবরণ</th>
                      <th className="p-2 text-right border-b">টাকা</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDay.incomes.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-4 text-center text-slate-400 text-xs">
                          কোনো আয় নেই
                        </td>
                      </tr>
                    ) : (
                      selectedDay.incomes.map((i) => (
                        <tr key={i.id} className="border-b border-slate-100">
                          <td className="p-2 tabular-nums">{toBengaliDigits(i.serialNo)}</td>
                          <td className="p-2">{i.description}</td>
                          <td className="p-2 text-right font-semibold tabular-nums text-emerald-700">
                            {formatBDT(i.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div>
                <h3 className="text-sm font-bold text-rose-900 mb-2">ব্যয়ের বিস্তারিত বিবরণ</h3>
                <table className="w-full text-sm border border-slate-200">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="p-2 text-left border-b">ক্রম</th>
                      <th className="p-2 text-left border-b">বিবরণ</th>
                      <th className="p-2 text-right border-b">টাকা</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDay.expenses.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="p-4 text-center text-slate-400 text-xs">
                          কোনো ব্যয় নেই
                        </td>
                      </tr>
                    ) : (
                      selectedDay.expenses.map((e) => (
                        <tr key={e.id} className="border-b border-slate-100">
                          <td className="p-2 tabular-nums">{toBengaliDigits(e.serialNo)}</td>
                          <td className="p-2">{e.description}</td>
                          <td className="p-2 text-right font-semibold tabular-nums text-rose-700">
                            {formatBDT(e.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {reportMode === 'monthly' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">মাসের প্রারম্ভিক ক্যাশ</p>
                <p className="text-lg font-bold tabular-nums mt-1">{formatBDT(monthLedger.openingCash)}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">পুরো মাসের মোট আয়</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
                  {formatBDT(monthLedger.totalIncomeOnly)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">পুরো মাসের মোট ব্যয়</p>
                <p className="text-lg font-bold text-rose-700 tabular-nums mt-1">
                  {formatBDT(monthLedger.totalExpense)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs text-emerald-800">বর্তমান জমা</p>
                <p className="text-lg font-bold text-emerald-950 tabular-nums mt-1">
                  {formatBDT(monthLedger.closingBalance)}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border border-slate-200">
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="p-2.5 text-left border-b">দিন</th>
                    <th className="p-2.5 text-left border-b">তারিখ</th>
                    <th className="p-2.5 text-right border-b">প্রারম্ভিক</th>
                    <th className="p-2.5 text-right border-b">আজকের আয়</th>
                    <th className="p-2.5 text-right border-b">মোট আয়</th>
                    <th className="p-2.5 text-right border-b">মোট ব্যয়</th>
                    <th className="p-2.5 text-right border-b">বর্তমান জমা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthLedger.days.map((d) => (
                    <tr key={d.day}>
                      <td className="p-2.5 tabular-nums font-medium">{toBengaliDigits(padTwo(d.day))}</td>
                      <td className="p-2.5 whitespace-nowrap">{formatBengaliDate(d.date)}</td>
                      <td className="p-2.5 text-right tabular-nums">{formatBDT(d.openingCash)}</td>
                      <td className="p-2.5 text-right tabular-nums text-emerald-700">{formatBDT(d.todayIncome)}</td>
                      <td className="p-2.5 text-right tabular-nums font-medium">{formatBDT(d.totalIncome)}</td>
                      <td className="p-2.5 text-right tabular-nums text-rose-700">{formatBDT(d.totalExpense)}</td>
                      <td className="p-2.5 text-right tabular-nums font-bold">{formatBDT(d.closingBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {reportMode === 'five-day' && (
          <div className="space-y-6">
            {Array.from({ length: Math.ceil(monthLedger.days.length / 5) }).map((_, pageIdx) => {
              const band = monthLedger.days.slice(pageIdx * 5, pageIdx * 5 + 5);
              return (
                <div key={pageIdx} className="overflow-x-auto print-break-inside-avoid">
                  <div className="grid grid-cols-5 gap-2 min-w-[820px]">
                    {band.map((d) => {
                      const combined = [
                        ...d.incomes.map((i) => ({ label: `[আয়] ${i.description}`, amount: i.amount })),
                        ...d.expenses.map((e) => ({ label: e.description, amount: e.amount })),
                      ];
                      return (
                        <div key={d.day} className="border border-slate-300 text-[11px]">
                          <div className="bg-slate-900 text-amber-300 font-bold text-center py-1">
                            দৈনিক আয়-ব্যয় রিপোর্ট
                          </div>
                          <div className="bg-amber-100 font-bold text-center py-0.5 border-b border-slate-300">
                            দিন : {toBengaliDigits(padTwo(d.day))}
                          </div>
                          <div className="px-1.5 py-1 border-b border-slate-300 tabular-nums space-y-0.5">
                            <div className="flex justify-between">
                              <span>ক্যাশ :-</span>
                              <span>{formatBDT(d.openingCash)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>আজকের আয় :-</span>
                              <span>{formatBDT(d.todayIncome)}</span>
                            </div>
                            <div className="text-[10px] text-center text-slate-600">
                              তারিখ :- {formatBengaliDate(d.date)}
                            </div>
                          </div>
                          {Array.from({ length: Math.max(15, combined.length) }).map((__, rIdx) => {
                            const row = combined[rIdx];
                            return (
                              <div key={rIdx} className="grid grid-cols-12 border-b border-slate-200 px-1 py-0.5">
                                <span className="col-span-2 text-slate-500 tabular-nums">{toBengaliDigits(rIdx + 1)}</span>
                                <span className="col-span-6 truncate">{row?.label ?? ''}</span>
                                <span className="col-span-4 text-right tabular-nums">
                                  {row ? toBengaliDigits(row.amount) : ''}
                                </span>
                              </div>
                            );
                          })}
                          <div className="bg-emerald-50 p-1.5 font-semibold tabular-nums space-y-0.5">
                            <div className="flex justify-between">
                              <span>মোট আয় :-</span>
                              <span>{formatBDT(d.totalIncome)}</span>
                            </div>
                            <div className="flex justify-between text-rose-700">
                              <span>মোট ব্যয় :-</span>
                              <span>{formatBDT(d.totalExpense)}</span>
                            </div>
                            <div className="flex justify-between font-bold border-t border-emerald-200 pt-0.5">
                              <span>বর্তমান জমা :-</span>
                              <span>{formatBDT(d.closingBalance)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {reportMode === 'annual' && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">বছরের প্রারম্ভিক জমা</p>
                <p className="text-lg font-bold tabular-nums mt-1">{formatBDT(annualSummary.yearOpeningCash)}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">বার্ষিক মোট আয়</p>
                <p className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
                  {formatBDT(annualSummary.totalIncome)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-xs text-slate-500">বার্ষিক মোট ব্যয়</p>
                <p className="text-lg font-bold text-rose-700 tabular-nums mt-1">
                  {formatBDT(annualSummary.totalExpense)}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <p className="text-xs text-emerald-800">বছর শেষে জমা</p>
                <p className="text-lg font-bold text-emerald-950 tabular-nums mt-1">
                  {formatBDT(annualSummary.yearClosingBalance)}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border border-slate-200">
                <thead className="bg-slate-50 text-xs text-slate-600">
                  <tr>
                    <th className="p-2.5 text-left border-b">মাস</th>
                    <th className="p-2.5 text-right border-b">প্রারম্ভিক জমা</th>
                    <th className="p-2.5 text-right border-b">মোট আয়</th>
                    <th className="p-2.5 text-right border-b">মোট ব্যয়</th>
                    <th className="p-2.5 text-right border-b">মাস শেষে জমা</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {annualSummary.months.map((row) => (
                    <tr key={row.monthKey}>
                      <td className="p-2.5 font-semibold">{row.monthNameBn}</td>
                      <td className="p-2.5 text-right tabular-nums">{formatBDT(row.openingCash)}</td>
                      <td className="p-2.5 text-right tabular-nums text-emerald-700">{formatBDT(row.totalIncome)}</td>
                      <td className="p-2.5 text-right tabular-nums text-rose-700">{formatBDT(row.totalExpense)}</td>
                      <td className="p-2.5 text-right tabular-nums font-bold">{formatBDT(row.closingBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
