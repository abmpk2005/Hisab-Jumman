'use client';

import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { EntryType, LedgerEntry } from '@/lib/types';
import { formatBDT, formatBengaliDate, padTwo, toBengaliDigits } from '@/lib/bengali';

export default function TransactionsView({
  entries,
  onQuickAdd,
  onEditEntry,
  onDeleteEntry,
}: {
  entries: LedgerEntry[];
  onQuickAdd: (type: EntryType) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries
      .filter((e) => {
        if (typeFilter !== 'all' && e.type !== typeFilter) return false;
        if (fromDate && e.date < fromDate) return false;
        if (toDate && e.date > toDate) return false;
        if (q) {
          const hit =
            e.description.toLowerCase().includes(q) ||
            e.note.toLowerCase().includes(q) ||
            e.date.includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.serialNo - a.serialNo;
      });
  }, [entries, search, typeFilter, fromDate, toDate]);

  const totalInc = filtered
    .filter((e) => e.type === 'income')
    .reduce((acc, e) => acc + e.amount, 0);
  const totalExp = filtered
    .filter((e) => e.type === 'expense')
    .reduce((acc, e) => acc + e.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">সকল লেনদেন</h1>
          <p className="text-sm text-slate-500 mt-1">
            মোট {toBengaliDigits(filtered.length)}টি লেনদেন · আয় {formatBDT(totalInc)} · ব্যয় {formatBDT(totalExp)}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onQuickAdd('income')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0f3d2e] text-white text-sm font-semibold hover:bg-emerald-900 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            আয়
          </button>
          <button
            type="button"
            onClick={() => onQuickAdd('expense')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-700 text-white text-sm font-semibold hover:bg-rose-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            ব্যয়
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            aria-label="লেনদেন খুঁজুন"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="বিবরণ বা নোট লিখে খুঁজুন..."
            className="w-full min-h-[44px] pl-10 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-emerald-700"
          />
        </div>

        <div className="md:col-span-3 flex items-center p-1 bg-slate-100 rounded-xl">
          {(
            [
              { id: 'all', label: 'সব' },
              { id: 'income', label: 'আয়' },
              { id: 'expense', label: 'ব্যয়' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer ${
                typeFilter === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="md:col-span-4 grid grid-cols-2 gap-2">
          <input
            type="date"
            aria-label="শুরুর তারিখ"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="min-h-[44px] px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
          />
          <input
            type="date"
            aria-label="শেষের তারিখ"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="min-h-[44px] px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <p className="text-sm font-medium text-slate-600">কোনো লেনদেন পাওয়া যায়নি।</p>
            <p className="text-xs text-slate-400">ফিল্টার পরিবর্তন করুন অথবা নতুন এন্ট্রি যোগ করুন।</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-4">ধরন</th>
                  <th className="py-3 px-4">ক্রম</th>
                  <th className="py-3 px-4">বিবরণ ও নোট</th>
                  <th className="py-3 px-4 text-right">টাকা</th>
                  <th className="py-3 px-4 text-right">পদক্ষেপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {formatBengaliDate(entry.date)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-semibold">
                      <span className={entry.type === 'income' ? 'text-emerald-700' : 'text-rose-700'}>
                        {entry.type === 'income' ? 'আয়' : 'ব্যয়'}
                      </span>
                    </td>
                    <td className="py-3 px-4 tabular-nums text-slate-500">
                      {toBengaliDigits(padTwo(entry.serialNo))}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{entry.description}</p>
                      {entry.note && <p className="text-xs text-slate-500 mt-0.5">{entry.note}</p>}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap ${
                        entry.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {entry.type === 'income' ? '+' : '-'} {formatBDT(entry.amount)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditEntry(entry)}
                          aria-label={`${entry.description} সম্পাদনা`}
                          className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry)}
                          aria-label={`${entry.description} মুছুন`}
                          className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
