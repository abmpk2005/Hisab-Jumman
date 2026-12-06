'use client';

import React, { useState } from 'react';
import { AlertTriangle, Check, Plus, Save, X } from 'lucide-react';
import { BLUEPRINT_LIMITS, EntryType, LedgerEntry } from '@/lib/types';
import {
  detectDuplicateEntry,
  generateClientRequestId,
  getNextSerialNo,
  validateEntryInput,
  ValidatedEntryPayload,
} from '@/lib/accounting';
import { formatBDT, formatBengaliDate, toBengaliDigits } from '@/lib/bengali';

const INCOME_PRESETS = [
  'নগদ বিক্রয়',
  'বকেয়া আদায়',
  'বিকাশ / নগদ পেমেন্ট',
  'সার্ভিস চার্জ',
  'অন্যান্য আয়',
];

const EXPENSE_PRESETS = [
  'মালামাল ক্রয়',
  'দোকান ভাড়া',
  'কর্মচারী বেতন',
  'পরিবহন ও ভাড়া',
  'বিদ্যুৎ ও ইন্টারনেট বিল',
  'বাজার ও নাশতা',
];

export default function EntryFormView({
  initialType,
  initialDate,
  initialSerial,
  editingEntry,
  existingEntries,
  onSave,
  onCancel,
  isModal = false,
}: {
  initialType: EntryType;
  initialDate: string;
  initialSerial?: number;
  editingEntry?: LedgerEntry | null;
  existingEntries: LedgerEntry[];
  onSave: (payload: ValidatedEntryPayload, options: { clientRequestId: string; editId?: string }) => Promise<void>;
  onCancel?: () => void;
  isModal?: boolean;
}) {
  const [type, setType] = useState<EntryType>(editingEntry?.type ?? initialType);
  const [date, setDate] = useState(editingEntry?.date ?? initialDate);
  const [serialRaw, setSerialRaw] = useState(
    String(
      editingEntry?.serialNo ??
        initialSerial ??
        getNextSerialNo(existingEntries, editingEntry?.date ?? initialDate, editingEntry?.type ?? initialType),
    ),
  );
  const [description, setDescription] = useState(editingEntry?.description ?? '');
  const [amountRaw, setAmountRaw] = useState(editingEntry ? String(editingEntry.amount) : '');
  const [note, setNote] = useState(editingEntry?.note ?? '');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [duplicateCandidate, setDuplicateCandidate] = useState<{
    existing: LedgerEntry;
    payload: ValidatedEntryPayload;
  } | null>(null);
  const [pendingClientId, setPendingClientId] = useState(() => generateClientRequestId());

  const executeSave = async (validated: ValidatedEntryPayload) => {
    if (busy) return;
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await onSave(validated, {
        clientRequestId: editingEntry?.clientRequestId ?? pendingClientId,
        editId: editingEntry?.id,
      });

      if (!editingEntry && !isModal) {
        setDescription('');
        setAmountRaw('');
        setNote('');
        setDuplicateCandidate(null);
        setPendingClientId(generateClientRequestId());
        setSerialRaw(String(validated.serialNo + 1));
        setSuccessMsg(
          `${validated.type === 'income' ? 'আয়' : 'ব্যয়'} সফলভাবে সংরক্ষিত হয়েছে (${formatBDT(validated.amount)})।`,
        );
      }
    } catch {
      setErrorMsg('এন্ট্রি সংরক্ষণে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setErrorMsg('');
    setSuccessMsg('');

    const parsedSerial = Number(serialRaw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))) || 1;
    const res = validateEntryInput({
      date,
      type,
      serialNo: parsedSerial,
      description,
      amountRaw,
      note,
    });

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    const dup = detectDuplicateEntry(existingEntries, res.data, editingEntry?.id);
    if (dup && !duplicateCandidate) {
      setDuplicateCandidate({ existing: dup, payload: res.data });
      return;
    }

    await executeSave(res.data);
  };

  const presets = type === 'income' ? INCOME_PRESETS : EXPENSE_PRESETS;

  return (
    <div className={`bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 ${isModal ? 'w-full max-w-lg shadow-xl' : 'max-w-2xl'}`}>
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {editingEntry
              ? 'লেনদেন সম্পাদনা করুন'
              : type === 'income'
                ? 'নতুন আয় যোগ করুন'
                : 'নতুন ব্যয় যোগ করুন'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            বাংলা (যেমন: ১২৫০) অথবা ইংরেজি (1250) যেকোনো সংখ্যায় টাকার পরিমাণ লিখতে পারবেন।
          </p>
        </div>
        {isModal && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            aria-label="ফর্ম বন্ধ করুন"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Type Switcher */}
      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl mb-5">
        <button
          type="button"
          onClick={() => {
            setType('income');
            if (!editingEntry) {
              setSerialRaw(String(getNextSerialNo(existingEntries, date, 'income')));
            }
          }}
          className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            type === 'income'
              ? 'bg-emerald-800 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          আয় (জমা)
        </button>
        <button
          type="button"
          onClick={() => {
            setType('expense');
            if (!editingEntry) {
              setSerialRaw(String(getNextSerialNo(existingEntries, date, 'expense')));
            }
          }}
          className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            type === 'expense'
              ? 'bg-rose-700 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ব্যয় (খরচ)
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div role="status" className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      {duplicateCandidate && (
        <div className="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-3">
          <div className="flex items-start gap-2.5 text-amber-900 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-700 mt-0.5" />
            <div>
              <p className="font-semibold">সতর্কতা: একই ধরনের এন্ট্রি ইতিমধ্যেই আছে</p>
              <p className="text-xs mt-1 text-amber-800">
                {formatBengaliDate(duplicateCandidate.existing.date)} তারিখে &ldquo;{duplicateCandidate.existing.description}&rdquo; ({formatBDT(duplicateCandidate.existing.amount)}) ইতিমধ্যে যুক্ত করা হয়েছে। এটি কি ভুলবশত দুবার যোগ হচ্ছে?
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => executeSave(duplicateCandidate.payload)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-amber-800 text-white text-xs font-semibold hover:bg-amber-900 cursor-pointer"
            >
              তবুও সংরক্ষণ করুন
            </button>
            <button
              type="button"
              onClick={() => setDuplicateCandidate(null)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 cursor-pointer"
            >
              বাতিল করুন
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="entry-date" className="block text-sm font-medium text-slate-700 mb-1.5">
              তারিখ
            </label>
            <input
              id="entry-date"
              type="date"
              value={date}
              onChange={(e) => {
                const newDate = e.target.value;
                setDate(newDate);
                if (!editingEntry && newDate) {
                  setSerialRaw(String(getNextSerialNo(existingEntries, newDate, type)));
                }
              }}
              className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              required
            />
          </div>

          <div>
            <label htmlFor="entry-serial" className="block text-sm font-medium text-slate-700 mb-1.5">
              ক্রমিক নম্বর (১–১৫+)
            </label>
            <input
              id="entry-serial"
              type="text"
              inputMode="numeric"
              value={serialRaw}
              onChange={(e) => setSerialRaw(e.target.value)}
              placeholder={toBengaliDigits(1)}
              className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="entry-description" className="block text-sm font-medium text-slate-700 mb-1.5">
            বিবরণ
          </label>
          <input
            id="entry-description"
            type="text"
            maxLength={BLUEPRINT_LIMITS.MAX_DESCRIPTION_LENGTH}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={type === 'income' ? 'যেমন: নগদ বিক্রয় বা বকেয়া আদায়' : 'যেমন: দোকান ভাড়া বা মালামাল ক্রয়'}
            className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
            required
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDescription(preset)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 transition-colors cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="entry-amount" className="block text-sm font-medium text-slate-700 mb-1.5">
            টাকার পরিমাণ (৳)
          </label>
          <input
            id="entry-amount"
            type="text"
            inputMode="decimal"
            value={amountRaw}
            onChange={(e) => setAmountRaw(e.target.value)}
            placeholder="যেমন: ১৫০০ বা 1500"
            className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-base font-semibold text-slate-900 tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
            required
          />
        </div>

        <div>
          <label htmlFor="entry-note" className="block text-sm font-medium text-slate-700 mb-1.5">
            নোট (ঐচ্ছিক)
          </label>
          <textarea
            id="entry-note"
            rows={2}
            maxLength={BLUEPRINT_LIMITS.MAX_NOTE_LENGTH}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="রসিদ নম্বর বা অতিরিক্ত তথ্য (যদি থাকে)"
            className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 focus:border-emerald-700"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
            >
              বাতিল
            </button>
          )}
          <button
            type="submit"
            disabled={busy}
            className={`min-h-[44px] px-5 py-2.5 rounded-xl text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 transition-colors cursor-pointer ${
              type === 'income'
                ? 'bg-[#0f3d2e] hover:bg-emerald-900'
                : 'bg-rose-700 hover:bg-rose-800'
            }`}
          >
            {editingEntry ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {busy
                ? 'সংরক্ষণ হচ্ছে...'
                : editingEntry
                  ? 'পরিবর্তন সংরক্ষণ করুন'
                  : type === 'income'
                    ? 'আয় সংরক্ষণ করুন'
                    : 'ব্যয় সংরক্ষণ করুন'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
