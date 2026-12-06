import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAnnualSummary,
  computeMonthlyLedger,
  detectDuplicateEntry,
  getDaysInMonth,
  parseAndValidateBackup,
  resolveMonthOpeningCashMap,
  validateEntryInput,
} from './accounting';
import { LedgerEntry, MonthLedgerConfig } from './types';

test('accurately resolves 28, 29, 30, and 31-day months including leap years', () => {
  assert.equal(getDaysInMonth(2024, 2), 29);
  assert.equal(getDaysInMonth(2026, 2), 28);
  assert.equal(getDaysInMonth(2000, 2), 29);
  assert.equal(getDaysInMonth(1900, 2), 28);
  assert.equal(getDaysInMonth(2026, 4), 30);
  assert.equal(getDaysInMonth(2026, 1), 31);
});

test('cascades daily opening cash, income, expense, and closing balance sequentially', () => {
  const entries: LedgerEntry[] = [
    {
      id: 'e1',
      userId: 'u1',
      date: '2026-02-01',
      monthKey: '2026-02',
      day: 1,
      type: 'income',
      serialNo: 1,
      description: 'বিক্রয়',
      amount: 5000,
      note: '',
      clientRequestId: 'r1',
    },
    {
      id: 'e2',
      userId: 'u1',
      date: '2026-02-01',
      monthKey: '2026-02',
      day: 1,
      type: 'expense',
      serialNo: 1,
      description: 'বাজার',
      amount: 1200,
      note: '',
      clientRequestId: 'r2',
    },
    {
      id: 'e3',
      userId: 'u1',
      date: '2026-02-02',
      monthKey: '2026-02',
      day: 2,
      type: 'expense',
      serialNo: 1,
      description: 'ভাড়া',
      amount: 800,
      note: '',
      clientRequestId: 'r3',
    },
  ];

  const summary = computeMonthlyLedger({
    year: 2026,
    month: 2,
    openingCash: 1000,
    entries,
  });

  assert.equal(summary.daysInMonth, 28);
  // Day 1: opening 1000 + income 5000 = 6000; expense 1200 => closing 4800
  assert.equal(summary.days[0].openingCash, 1000);
  assert.equal(summary.days[0].todayIncome, 5000);
  assert.equal(summary.days[0].totalIncome, 6000);
  assert.equal(summary.days[0].totalExpense, 1200);
  assert.equal(summary.days[0].closingBalance, 4800);

  // Day 2: opening 4800 + income 0 = 4800; expense 800 => closing 4000
  assert.equal(summary.days[1].openingCash, 4800);
  assert.equal(summary.days[1].closingBalance, 4000);

  // Day 28 preserves closing balance 4000
  assert.equal(summary.days[27].closingBalance, 4000);
  assert.equal(summary.totalIncomeOnly, 5000);
  assert.equal(summary.totalExpense, 2000);
  assert.equal(summary.closingBalance, 4000);
});

test('supports more than 15 income and 15 expense entries on a single day', () => {
  const entries: LedgerEntry[] = [];
  for (let i = 1; i <= 18; i++) {
    entries.push({
      id: `inc_${i}`,
      userId: 'u1',
      date: '2026-03-05',
      monthKey: '2026-03',
      day: 5,
      type: 'income',
      serialNo: i,
      description: `আয় ${i}`,
      amount: 100,
      note: '',
      clientRequestId: `ri_${i}`,
    });
    entries.push({
      id: `exp_${i}`,
      userId: 'u1',
      date: '2026-03-05',
      monthKey: '2026-03',
      day: 5,
      type: 'expense',
      serialNo: i,
      description: `ব্যয় ${i}`,
      amount: 40,
      note: '',
      clientRequestId: `re_${i}`,
    });
  }

  const summary = computeMonthlyLedger({
    year: 2026,
    month: 3,
    openingCash: 500,
    entries,
  });

  const day5 = summary.days[4];
  assert.equal(day5.incomes.length, 18);
  assert.equal(day5.expenses.length, 18);
  assert.equal(day5.todayIncome, 1800);
  assert.equal(day5.totalIncome, 2300);
  assert.equal(day5.totalExpense, 720);
  assert.equal(day5.closingBalance, 1580);
});

test('carries closing balance across months and summarizes annual totals', () => {
  const monthConfigs: MonthLedgerConfig[] = [
    {
      userId: 'u1',
      monthKey: '2026-01',
      year: 2026,
      month: 1,
      openingCash: 2000,
      carryForwardEnabled: true,
      note: '',
    },
  ];
  const entries: LedgerEntry[] = [
    {
      id: 'j1',
      userId: 'u1',
      date: '2026-01-15',
      monthKey: '2026-01',
      day: 15,
      type: 'income',
      serialNo: 1,
      description: 'জানুয়ারি আয়',
      amount: 3000,
      note: '',
      clientRequestId: 'rj1',
    },
    {
      id: 'f1',
      userId: 'u1',
      date: '2026-02-04',
      monthKey: '2026-02',
      day: 4,
      type: 'expense',
      serialNo: 1,
      description: 'ফেব্রুয়ারি খরচ',
      amount: 1000,
      note: '',
      clientRequestId: 'rf1',
    },
  ];

  const openingMap = resolveMonthOpeningCashMap({
    targetYear: 2026,
    targetMonth: 3,
    monthConfigs,
    allEntries: entries,
    defaultOpeningCash: 0,
  });

  assert.equal(openingMap.get('2026-01'), 2000);
  assert.equal(openingMap.get('2026-02'), 5000);
  assert.equal(openingMap.get('2026-03'), 4000);

  const annual = computeAnnualSummary({
    year: 2026,
    monthConfigs,
    allEntries: entries,
    defaultOpeningCash: 0,
  });
  assert.equal(annual.totalIncome, 3000);
  assert.equal(annual.totalExpense, 1000);
  assert.equal(annual.yearClosingBalance, 4000);
});

test('prevents duplicate entry submission and validates blueprint bounds', () => {
  const existing: LedgerEntry[] = [
    {
      id: 'x1',
      userId: 'u1',
      date: '2026-12-06',
      monthKey: '2026-12',
      day: 6,
      type: 'expense',
      serialNo: 1,
      description: 'চা নাস্তা',
      amount: 150,
      note: '',
      clientRequestId: 'rx1',
    },
  ];

  const dup = detectDuplicateEntry(existing, {
    date: '2026-12-06',
    type: 'expense',
    description: ' চা নাস্তা ',
    amount: 150,
  });
  assert.ok(dup);

  const invalidDate = validateEntryInput({
    date: '2026-02-30',
    type: 'income',
    description: 'ভুল তারিখ',
    amountRaw: '100',
  });
  assert.equal(invalidDate.ok, false);

  const validBn = validateEntryInput({
    date: '2026-12-06',
    type: 'income',
    description: 'বিক্রয়',
    amountRaw: '২৫০০',
  });
  assert.equal(validBn.ok, true);
  if (validBn.ok) {
    assert.equal(validBn.data.amount, 2500);
  }
});

test('validates and sanitizes JSON backup import', () => {
  const backup = parseAndValidateBackup(
    JSON.stringify({
      appName: 'দৈনিক আয়-ব্যয় হিসাব-জোম্মান',
      version: 1,
      months: [
        { monthKey: '2026-12', openingCash: 5000, carryForwardEnabled: true, note: 'ঠিক' },
      ],
      entries: [
        {
          date: '2026-12-06',
          type: 'income',
          serialNo: 1,
          description: 'টেস্ট আয়',
          amount: 1200,
          note: '',
        },
        {
          date: '2026-02-31',
          type: 'expense',
          description: 'Invalid date should be skipped',
          amount: 50,
        },
      ],
    }),
  );
  assert.equal(backup.ok, true);
  if (backup.ok) {
    assert.equal(backup.payload.months.length, 1);
    assert.equal(backup.payload.entries.length, 1);
  }
});
