export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'disabled';
export type EntryType = 'income' | 'expense';

export type NavSection =
  | 'dashboard'
  | 'new-income'
  | 'new-expense'
  | 'daily-ledger'
  | 'monthly-ledger'
  | 'transactions'
  | 'reports'
  | 'profile'
  | 'backup'
  | 'admin';

export const BLUEPRINT_LIMITS = {
  MAX_ID_LENGTH: 128,
  MAX_NAME_LENGTH: 100,
  MAX_EMAIL_LENGTH: 150,
  MAX_PHONE_LENGTH: 30,
  MAX_DESCRIPTION_LENGTH: 200,
  MAX_NOTE_LENGTH: 400,
  MAX_MONTH_NOTE_LENGTH: 300,
  MAX_CLIENT_REQUEST_ID_LENGTH: 64,
  MAX_AMOUNT: 1_000_000_000,
  DEFAULT_DAILY_SLOTS: 15,
  DAYS_PER_PRINT_PAGE: 5,
} as const;

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  defaultOpeningCash: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface MonthLedgerConfig {
  userId: string;
  monthKey: string; // YYYY-MM
  year: number;
  month: number; // 1-12
  openingCash: number;
  carryForwardEnabled: boolean;
  note: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LedgerEntry {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  day: number; // 1-31
  type: EntryType;
  serialNo: number; // 1..15+
  description: string;
  amount: number;
  note: string;
  clientRequestId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface DayLedgerSummary {
  day: number;
  date: string; // YYYY-MM-DD
  openingCash: number; // আগের দিনের ক্যাশ / প্রারম্ভিক জমা
  incomes: LedgerEntry[];
  expenses: LedgerEntry[];
  todayIncome: number; // আজকের আয়
  totalIncome: number; // মোট আয় = openingCash + todayIncome
  totalExpense: number; // মোট ব্যয় = sum(expenses)
  closingBalance: number; // বর্তমান জমা = totalIncome - totalExpense
}

export interface MonthLedgerSummary {
  year: number;
  month: number;
  monthKey: string;
  daysInMonth: number;
  openingCash: number;
  days: DayLedgerSummary[];
  totalIncomeOnly: number; // পুরো মাসের মোট আয় (নতুন আয়)
  totalAvailableWithOpening: number; // প্রারম্ভিক জমা সহ মোট আয়
  totalExpense: number; // পুরো মাসের মোট ব্যয়
  closingBalance: number; // মাস শেষে বর্তমান জমা
}

export interface AnnualMonthRow {
  month: number;
  monthKey: string;
  monthNameBn: string;
  openingCash: number;
  totalIncome: number;
  totalExpense: number;
  closingBalance: number;
  entryCount: number;
}

export interface AnnualSummary {
  year: number;
  months: AnnualMonthRow[];
  yearOpeningCash: number;
  totalIncome: number;
  totalExpense: number;
  yearClosingBalance: number;
}

export interface BackupPayload {
  appName: string;
  exportedAt: string;
  version: number;
  profile: {
    name: string;
    phone: string;
    defaultOpeningCash: number;
  };
  months: Array<{
    monthKey: string;
    year: number;
    month: number;
    openingCash: number;
    carryForwardEnabled: boolean;
    note: string;
  }>;
  entries: Array<{
    date: string;
    monthKey: string;
    day: number;
    type: EntryType;
    serialNo: number;
    description: string;
    amount: number;
    note: string;
    clientRequestId: string;
  }>;
}
