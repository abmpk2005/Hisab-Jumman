import { LedgerEntry, MonthLedgerConfig, UserProfile } from './types';

export function buildPreviewSeedState(year: number, month: number): {
  profile: UserProfile;
  months: MonthLedgerConfig[];
  entries: LedgerEntry[];
  usersForAdmin: UserProfile[];
} {
  const pad = (n: number) => String(n).padStart(2, '0');
  const monthKey = `${year}-${pad(month)}`;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonthKey = `${prevYear}-${pad(prevMonth)}`;

  const profile: UserProfile = {
    uid: 'preview_admin_user',
    name: 'জোম্মান ট্রেডার্স (নমুনা হিসাব)',
    email: 'abm.pk2005@gmail.com',
    phone: '01711223344',
    role: 'admin',
    status: 'active',
    defaultOpeningCash: 15000,
  };

  const months: MonthLedgerConfig[] = [
    {
      userId: profile.uid,
      monthKey: prevMonthKey,
      year: prevYear,
      month: prevMonth,
      openingCash: 15000,
      carryForwardEnabled: true,
      note: 'পূর্ববর্তী মাসের প্রারম্ভিক ক্যাশ',
    },
    {
      userId: profile.uid,
      monthKey,
      year,
      month,
      openingCash: 15000,
      carryForwardEnabled: true,
      note: 'আগের মাসের সমাপনী জমা স্বয়ংক্রিয়ভাবে বহন করা হয়েছে',
    },
  ];

  const entries: LedgerEntry[] = [
    {
      id: 'seed_prev_1',
      userId: profile.uid,
      date: `${prevMonthKey}-25`,
      monthKey: prevMonthKey,
      day: 25,
      type: 'income',
      serialNo: 1,
      description: 'বকেয়া বিল আদায়',
      amount: 12000,
      note: 'মাসিক কিস্তি',
      clientRequestId: 'seed_prev_1',
    },
    {
      id: 'seed_prev_2',
      userId: profile.uid,
      date: `${prevMonthKey}-26`,
      monthKey: prevMonthKey,
      day: 26,
      type: 'expense',
      serialNo: 1,
      description: 'দোকান ভাড়া পরিশোধ',
      amount: 7000,
      note: 'রসিদ নং ১০৪',
      clientRequestId: 'seed_prev_2',
    },
    {
      id: 'seed_1',
      userId: profile.uid,
      date: `${monthKey}-01`,
      monthKey,
      day: 1,
      type: 'income',
      serialNo: 1,
      description: 'নগদ বিক্রয়',
      amount: 14500,
      note: 'সকালের ক্যাশ মেমো',
      clientRequestId: 'seed_1',
    },
    {
      id: 'seed_2',
      userId: profile.uid,
      date: `${monthKey}-01`,
      monthKey,
      day: 1,
      type: 'expense',
      serialNo: 1,
      description: 'পাইকারি মালামাল ক্রয়',
      amount: 8200,
      note: 'চকবাজার চালান',
      clientRequestId: 'seed_2',
    },
    {
      id: 'seed_3',
      userId: profile.uid,
      date: `${monthKey}-01`,
      monthKey,
      day: 1,
      type: 'expense',
      serialNo: 2,
      description: 'পরিবহন ও ভ্যান ভাড়া',
      amount: 450,
      note: '',
      clientRequestId: 'seed_3',
    },
    {
      id: 'seed_4',
      userId: profile.uid,
      date: `${monthKey}-02`,
      monthKey,
      day: 2,
      type: 'income',
      serialNo: 1,
      description: 'খুচরা ও অনলাইন বিক্রয়',
      amount: 9800,
      note: 'বিকাশ পেমেন্ট',
      clientRequestId: 'seed_4',
    },
    {
      id: 'seed_5',
      userId: profile.uid,
      date: `${monthKey}-02`,
      monthKey,
      day: 2,
      type: 'expense',
      serialNo: 1,
      description: 'বিদ্যুৎ ও ইন্টারনেট বিল',
      amount: 1650,
      note: 'মাসিক বিল',
      clientRequestId: 'seed_5',
    },
    {
      id: 'seed_6',
      userId: profile.uid,
      date: `${monthKey}-03`,
      monthKey,
      day: 3,
      type: 'income',
      serialNo: 1,
      description: 'কর্পোরেট অর্ডার ডেলিভারি',
      amount: 18500,
      note: 'চালান #২১৮',
      clientRequestId: 'seed_6',
    },
    {
      id: 'seed_7',
      userId: profile.uid,
      date: `${monthKey}-03`,
      monthKey,
      day: 3,
      type: 'expense',
      serialNo: 1,
      description: 'কর্মচারী নাশতা ও যাতায়াত',
      amount: 620,
      note: '',
      clientRequestId: 'seed_7',
    },
    {
      id: 'seed_8',
      userId: profile.uid,
      date: `${monthKey}-06`,
      monthKey,
      day: 6,
      type: 'income',
      serialNo: 1,
      description: 'দৈনিক নগদ বিক্রয়',
      amount: 11200,
      note: 'কাউন্টার বিক্রয়',
      clientRequestId: 'seed_8',
    },
    {
      id: 'seed_9',
      userId: profile.uid,
      date: `${monthKey}-06`,
      monthKey,
      day: 6,
      type: 'expense',
      serialNo: 1,
      description: 'প্যাকেজিং ও কাগজ ক্রয়',
      amount: 1350,
      note: '',
      clientRequestId: 'seed_9',
    },
  ];

  const usersForAdmin: UserProfile[] = [
    profile,
    {
      uid: 'demo_user_2',
      name: 'রহিম স্টোর',
      email: 'rahim.store@example.com',
      phone: '01819001122',
      role: 'user',
      status: 'active',
      defaultOpeningCash: 5000,
    },
  ];

  return { profile, months, entries, usersForAdmin };
}
