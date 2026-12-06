const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

export const BENGALI_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
] as const;

export const BENGALI_MONTHS_SHORT = [
  'জানু',
  'ফেব্রু',
  'মার্চ',
  'এপ্রি',
  'মে',
  'জুন',
  'জুলা',
  'আগ',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
] as const;

export const BENGALI_WEEKDAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
] as const;

export function toBengaliDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)] ?? digit);
}

export function toEnglishDigits(value: string): string {
  return value.replace(/[০-৯]/g, (ch) => {
    const idx = BN_DIGITS.indexOf(ch as (typeof BN_DIGITS)[number]);
    return idx >= 0 ? String(idx) : ch;
  });
}

export function parseBengaliNumber(
  raw: string | number,
  options: { allowZero?: boolean; allowNegative?: boolean; max?: number } = {},
): number | null {
  const { allowZero = false, allowNegative = false, max = 1_000_000_000 } = options;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    const rounded = Math.round(raw * 100) / 100;
    if (!allowNegative && rounded < 0) return null;
    if (!allowZero && rounded === 0) return null;
    if (Math.abs(rounded) > max) return null;
    return rounded;
  }

  const cleaned = toEnglishDigits(raw)
    .replace(/[৳,\s]/g, '')
    .trim();

  if (!cleaned) return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) {
    // Also permit more than 2 decimal digits and round cleanly if numeric
    if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  const rounded = Math.round(num * 100) / 100;
  if (!allowNegative && rounded < 0) return null;
  if (!allowZero && rounded === 0) return null;
  if (Math.abs(rounded) > max) return null;
  return rounded;
}

export function parseBengaliAmount(raw: string | number): number | null {
  return parseBengaliNumber(raw, { allowZero: false, allowNegative: false });
}

function formatSouthAsianGrouping(absValue: number, decimals: number): string {
  const fixed = absValue.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  if (intPart.length <= 3) {
    return decPart !== undefined ? `${intPart}.${decPart}` : intPart;
  }
  const lastThree = intPart.slice(-3);
  const remaining = intPart.slice(0, -3);
  const grouped = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const joined = `${grouped},${lastThree}`;
  return decPart !== undefined ? `${joined}.${decPart}` : joined;
}

export function formatBDT(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isNeg = safe < 0;
  const absVal = Math.abs(safe);
  const hasFraction = Math.round(absVal * 100) % 100 !== 0;
  const decimals = showDecimals || hasFraction ? 2 : 0;
  const formattedEn = formatSouthAsianGrouping(absVal, decimals);
  const formattedBn = toBengaliDigits(formattedEn);
  return `${isNeg ? '- ' : ''}৳ ${formattedBn}`;
}

export function formatBengaliInteger(value: number): string {
  const safe = Number.isFinite(value) ? Math.trunc(value) : 0;
  return toBengaliDigits(safe);
}

export function padTwo(num: number): string {
  return String(num).padStart(2, '0');
}

export function formatBengaliDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return toBengaliDigits(isoDate);
  const [, y, m, d] = match;
  return `${toBengaliDigits(d)}/${toBengaliDigits(m)}/${toBengaliDigits(y)} ইং`;
}

export function formatBengaliLongDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return toBengaliDigits(isoDate);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  const weekday = BENGALI_WEEKDAYS[dt.getUTCDay()] ?? '';
  const monthName = BENGALI_MONTHS[month - 1] ?? '';
  return `${toBengaliDigits(day)} ${monthName} ${toBengaliDigits(year)}${weekday ? ` (${weekday})` : ''}`;
}

export function getBengaliMonthName(month: number): string {
  return BENGALI_MONTHS[month - 1] ?? '';
}

export interface NormalizedIdentifier {
  kind: 'email' | 'phone' | 'invalid';
  normalized: string;
  authEmail: string;
  phone: string;
}

export function normalizeLoginIdentifier(raw: string): NormalizedIdentifier {
  const trimmed = toEnglishDigits(raw).trim();
  if (!trimmed) {
    return { kind: 'invalid', normalized: '', authEmail: '', phone: '' };
  }

  if (trimmed.includes('@')) {
    const lower = trimmed.toLowerCase();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lower);
    if (!emailOk || lower.length > 150) {
      return { kind: 'invalid', normalized: lower, authEmail: '', phone: '' };
    }
    return { kind: 'email', normalized: lower, authEmail: lower, phone: '' };
  }

  let digits = trimmed.replace(/[\s\-()+]/g, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    digits = digits.slice(2);
  }
  if (/^01[3-9]\d{8}$/.test(digits)) {
    return {
      kind: 'phone',
      normalized: digits,
      authEmail: `phone_${digits}@hisab-jomman.app`,
      phone: digits,
    };
  }

  return { kind: 'invalid', normalized: trimmed, authEmail: '', phone: '' };
}
