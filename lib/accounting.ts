import {
  AnnualMonthRow,
  AnnualSummary,
  BackupPayload,
  BLUEPRINT_LIMITS,
  DayLedgerSummary,
  EntryType,
  LedgerEntry,
  MonthLedgerConfig,
  MonthLedgerSummary,
} from './types';
import { BENGALI_MONTHS, padTwo, parseBengaliNumber } from './bengali';

export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function getDaysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if ([4, 6, 9, 11].includes(month)) {
    return 30;
  }
  return 31;
}

export function getMonthKey(year: number, month: number): string {
  return `${year}-${padTwo(month)}`;
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${padTwo(month)}-${padTwo(day)}`;
}

export function parseMonthKey(monthKey: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12) return null;
  return { year, month };
}

export function getPreviousMonth(year: number, month: number): { year: number; month: number; monthKey: string } {
  if (month === 1) {
    return { year: year - 1, month: 12, monthKey: getMonthKey(year - 1, 12) };
  }
  return { year, month: month - 1, monthKey: getMonthKey(year, month - 1) };
}

export function getNextMonth(year: number, month: number): { year: number; month: number; monthKey: string } {
  if (month === 12) {
    return { year: year + 1, month: 1, monthKey: getMonthKey(year + 1, 1) };
  }
  return { year, month: month + 1, monthKey: getMonthKey(year, month + 1) };
}

export function roundMoney(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

function sortEntriesForDay(a: LedgerEntry, b: LedgerEntry): number {
  if (a.serialNo !== b.serialNo) return a.serialNo - b.serialNo;
  const aTime = a.createdAt ?? '';
  const bTime = b.createdAt ?? '';
  if (aTime !== bTime) return aTime.localeCompare(bTime);
  return a.id.localeCompare(b.id);
}

export function computeMonthlyLedger(params: {
  year: number;
  month: number;
  openingCash: number;
  entries: LedgerEntry[];
}): MonthLedgerSummary {
  const { year, month, openingCash, entries } = params;
  const monthKey = getMonthKey(year, month);
  const daysInMonth = getDaysInMonth(year, month);

  const entriesByDay = new Map<number, LedgerEntry[]>();
  for (const entry of entries) {
    if (entry.monthKey !== monthKey) continue;
    if (entry.day < 1 || entry.day > daysInMonth) continue;
    const list = entriesByDay.get(entry.day) ?? [];
    list.push(entry);
    entriesByDay.set(entry.day, list);
  }

  const days: DayLedgerSummary[] = [];
  let runningOpening = roundMoney(openingCash);
  let totalIncomeOnly = 0;
  let totalExpense = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const dayEntries = (entriesByDay.get(day) ?? []).slice().sort(sortEntriesForDay);
    const incomes = dayEntries.filter((e) => e.type === 'income');
    const expenses = dayEntries.filter((e) => e.type === 'expense');

    const todayIncome = roundMoney(incomes.reduce((acc, item) => acc + item.amount, 0));
    const totalIncome = roundMoney(runningOpening + todayIncome);
    const dayExpense = roundMoney(expenses.reduce((acc, item) => acc + item.amount, 0));
    const closingBalance = roundMoney(totalIncome - dayExpense);

    days.push({
      day,
      date: formatIsoDate(year, month, day),
      openingCash: runningOpening,
      incomes,
      expenses,
      todayIncome,
      totalIncome,
      totalExpense: dayExpense,
      closingBalance,
    });

    totalIncomeOnly = roundMoney(totalIncomeOnly + todayIncome);
    totalExpense = roundMoney(totalExpense + dayExpense);
    runningOpening = closingBalance;
  }

  return {
    year,
    month,
    monthKey,
    daysInMonth,
    openingCash: roundMoney(openingCash),
    days,
    totalIncomeOnly,
    totalAvailableWithOpening: roundMoney(openingCash + totalIncomeOnly),
    totalExpense,
    closingBalance: runningOpening,
  };
}

/**
 * Resolves the effective opening cash for every month chronologically so that
 * when carryForwardEnabled is true (or no manual override exists), each month
 * automatically inherits the closing balance of the previous month.
 */
export function resolveMonthOpeningCashMap(params: {
  targetYear: number;
  targetMonth: number;
  monthConfigs: MonthLedgerConfig[];
  allEntries: LedgerEntry[];
  defaultOpeningCash: number;
}): Map<string, number> {
  const { targetYear, targetMonth, monthConfigs, allEntries, defaultOpeningCash } = params;
  const targetKey = getMonthKey(targetYear, targetMonth);

  const configMap = new Map<string, MonthLedgerConfig>();
  const allMonthKeys = new Set<string>([targetKey]);

  for (const cfg of monthConfigs) {
    configMap.set(cfg.monthKey, cfg);
    allMonthKeys.add(cfg.monthKey);
  }
  for (const entry of allEntries) {
    allMonthKeys.add(entry.monthKey);
  }

  const sortedKeys = Array.from(allMonthKeys).sort();
  const earliestKey = sortedKeys[0] ?? targetKey;
  const start = parseMonthKey(earliestKey) ?? { year: targetYear, month: targetMonth };
  const endKey = sortedKeys[sortedKeys.length - 1] ?? targetKey;
  const end = parseMonthKey(endKey) ?? { year: targetYear, month: targetMonth };

  // Build entry sum per monthKey (income - expense)
  const netDeltaByMonth = new Map<string, number>();
  for (const entry of allEntries) {
    const prev = netDeltaByMonth.get(entry.monthKey) ?? 0;
    const delta = entry.type === 'income' ? entry.amount : -entry.amount;
    netDeltaByMonth.set(entry.monthKey, roundMoney(prev + delta));
  }

  const openingCashMap = new Map<string, number>();
  let curYear = start.year;
  let curMonth = start.month;
  let previousClosing = roundMoney(defaultOpeningCash);
  let isFirstMonth = true;
  let safetyCounter = 0;

  while (
    (curYear < end.year || (curYear === end.year && curMonth <= end.month)) &&
    safetyCounter < 600
  ) {
    safetyCounter++;
    const key = getMonthKey(curYear, curMonth);
    const cfg = configMap.get(key);

    let effectiveOpening: number;
    if (cfg && !cfg.carryForwardEnabled) {
      effectiveOpening = roundMoney(cfg.openingCash);
    } else if (isFirstMonth && cfg) {
      effectiveOpening = roundMoney(cfg.openingCash);
    } else {
      effectiveOpening = previousClosing;
    }

    openingCashMap.set(key, effectiveOpening);
    const monthNet = netDeltaByMonth.get(key) ?? 0;
    previousClosing = roundMoney(effectiveOpening + monthNet);
    isFirstMonth = false;

    const next = getNextMonth(curYear, curMonth);
    curYear = next.year;
    curMonth = next.month;
  }

  return openingCashMap;
}

export function computeAnnualSummary(params: {
  year: number;
  monthConfigs: MonthLedgerConfig[];
  allEntries: LedgerEntry[];
  defaultOpeningCash: number;
}): AnnualSummary {
  const { year, monthConfigs, allEntries, defaultOpeningCash } = params;
  const openingMap = resolveMonthOpeningCashMap({
    targetYear: year,
    targetMonth: 12,
    monthConfigs,
    allEntries,
    defaultOpeningCash,
  });

  const months: AnnualMonthRow[] = [];
  let totalIncome = 0;
  let totalExpense = 0;

  for (let m = 1; m <= 12; m++) {
    const key = getMonthKey(year, m);
    const monthEntries = allEntries.filter((e) => e.monthKey === key);
    const openingCash = openingMap.get(key) ?? roundMoney(defaultOpeningCash);
    const ledger = computeMonthlyLedger({
      year,
      month: m,
      openingCash,
      entries: monthEntries,
    });

    months.push({
      month: m,
      monthKey: key,
      monthNameBn: BENGALI_MONTHS[m - 1],
      openingCash: ledger.openingCash,
      totalIncome: ledger.totalIncomeOnly,
      totalExpense: ledger.totalExpense,
      closingBalance: ledger.closingBalance,
      entryCount: monthEntries.length,
    });

    totalIncome = roundMoney(totalIncome + ledger.totalIncomeOnly);
    totalExpense = roundMoney(totalExpense + ledger.totalExpense);
  }

  return {
    year,
    months,
    yearOpeningCash: months[0]?.openingCash ?? roundMoney(defaultOpeningCash),
    totalIncome,
    totalExpense,
    yearClosingBalance: months[11]?.closingBalance ?? roundMoney(defaultOpeningCash),
  };
}

export function getNextSerialNo(entries: LedgerEntry[], date: string, type: EntryType): number {
  const sameDay = entries.filter((e) => e.date === date && e.type === type);
  if (sameDay.length === 0) return 1;
  const maxSerial = Math.max(...sameDay.map((e) => e.serialNo));
  return Math.min(999, maxSerial + 1);
}

export function detectDuplicateEntry(
  entries: LedgerEntry[],
  candidate: { date: string; type: EntryType; description: string; amount: number },
  excludeId?: string,
): LedgerEntry | null {
  const normDesc = candidate.description.trim().toLowerCase();
  const normAmount = roundMoney(candidate.amount);
  for (const existing of entries) {
    if (excludeId && existing.id === excludeId) continue;
    if (
      existing.date === candidate.date &&
      existing.type === candidate.type &&
      existing.description.trim().toLowerCase() === normDesc &&
      roundMoney(existing.amount) === normAmount
    ) {
      return existing;
    }
  }
  return null;
}

export function generateClientRequestId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `req_${Date.now()}_${rand}`.slice(0, BLUEPRINT_LIMITS.MAX_CLIENT_REQUEST_ID_LENGTH);
}

export interface ValidatedEntryPayload {
  date: string;
  monthKey: string;
  day: number;
  type: EntryType;
  serialNo: number;
  description: string;
  amount: number;
  note: string;
}

export function validateEntryInput(input: {
  date: string;
  type: EntryType;
  serialNo?: number;
  description: string;
  amountRaw: string | number;
  note?: string;
}): { ok: true; data: ValidatedEntryPayload } | { ok: false; error: string } {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.date.trim());
  if (!dateMatch) {
    return { ok: false, error: 'সঠিক তারিখ নির্বাচন করুন।' };
  }
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const maxDays = getDaysInMonth(year, month);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > maxDays) {
    return { ok: false, error: 'নির্বাচিত মাসের ক্যালেন্ডার অনুযায়ী তারিখটি সঠিক নয়।' };
  }

  const description = input.description.trim().slice(0, BLUEPRINT_LIMITS.MAX_DESCRIPTION_LENGTH);
  if (!description) {
    return { ok: false, error: 'বিবরণ অবশ্যই লিখতে হবে।' };
  }

  const amount = parseBengaliNumber(input.amountRaw, {
    allowZero: false,
    allowNegative: false,
    max: BLUEPRINT_LIMITS.MAX_AMOUNT,
  });
  if (amount === null) {
    return { ok: false, error: 'সঠিক টাকার পরিমাণ লিখুন (শূন্যের বেশি হতে হবে)।' };
  }

  const note = (input.note ?? '').trim().slice(0, BLUEPRINT_LIMITS.MAX_NOTE_LENGTH);
  const serialNo = Math.max(1, Math.min(999, Math.trunc(input.serialNo ?? 1)));

  return {
    ok: true,
    data: {
      date: formatIsoDate(year, month, day),
      monthKey: getMonthKey(year, month),
      day,
      type: input.type,
      serialNo,
      description,
      amount,
      note,
    },
  };
}

export function parseAndValidateBackup(rawJson: string):
  | { ok: true; payload: BackupPayload }
  | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<BackupPayload>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.entries)) {
      return { ok: false, error: 'ব্যাকআপ ফাইলটি সঠিক ফরম্যাটে নেই।' };
    }

    const sanitizedMonths: BackupPayload['months'] = [];
    if (Array.isArray(parsed.months)) {
      for (const m of parsed.months) {
        if (!m || typeof m.monthKey !== 'string') continue;
        const parsedKey = parseMonthKey(m.monthKey);
        if (!parsedKey) continue;
        const openingCash = Number(m.openingCash ?? 0);
        if (!Number.isFinite(openingCash) || Math.abs(openingCash) > BLUEPRINT_LIMITS.MAX_AMOUNT) continue;
        sanitizedMonths.push({
          monthKey: m.monthKey,
          year: parsedKey.year,
          month: parsedKey.month,
          openingCash: roundMoney(openingCash),
          carryForwardEnabled: Boolean(m.carryForwardEnabled ?? true),
          note: String(m.note ?? '').slice(0, BLUEPRINT_LIMITS.MAX_MONTH_NOTE_LENGTH),
        });
      }
    }

    const sanitizedEntries: BackupPayload['entries'] = [];
    for (const item of parsed.entries) {
      if (!item || typeof item.date !== 'string') continue;
      if (item.type !== 'income' && item.type !== 'expense') continue;
      const validated = validateEntryInput({
        date: item.date,
        type: item.type,
        serialNo: Number(item.serialNo ?? 1),
        description: String(item.description ?? ''),
        amountRaw: Number(item.amount ?? 0),
        note: String(item.note ?? ''),
      });
      if (!validated.ok) continue;
      const reqId =
        typeof item.clientRequestId === 'string' &&
        /^[a-zA-Z0-9_\-]+$/.test(item.clientRequestId) &&
        item.clientRequestId.length <= BLUEPRINT_LIMITS.MAX_CLIENT_REQUEST_ID_LENGTH
          ? item.clientRequestId
          : generateClientRequestId();
      sanitizedEntries.push({
        ...validated.data,
        clientRequestId: reqId,
      });
    }

    return {
      ok: true,
      payload: {
        appName: String(parsed.appName ?? 'দৈনিক আয়-ব্যয় হিসাব-জোম্মান'),
        exportedAt: String(parsed.exportedAt ?? new Date().toISOString()),
        version: Number(parsed.version ?? 1),
        profile: {
          name: String(parsed.profile?.name ?? '').slice(0, BLUEPRINT_LIMITS.MAX_NAME_LENGTH),
          phone: String(parsed.profile?.phone ?? '').slice(0, BLUEPRINT_LIMITS.MAX_PHONE_LENGTH),
          defaultOpeningCash: Number.isFinite(Number(parsed.profile?.defaultOpeningCash))
            ? Math.max(0, roundMoney(Number(parsed.profile?.defaultOpeningCash)))
            : 0,
        },
        months: sanitizedMonths,
        entries: sanitizedEntries,
      },
    };
  } catch {
    return { ok: false, error: 'JSON ফাইল পড়তে সমস্যা হয়েছে। সঠিক ব্যাকআপ ফাইল দিন।' };
  }
}
