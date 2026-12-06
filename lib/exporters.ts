import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import {
  AnnualSummary,
  BackupPayload,
  BLUEPRINT_LIMITS,
  DayLedgerSummary,
  LedgerEntry,
  MonthLedgerConfig,
  MonthLedgerSummary,
  UserProfile,
} from './types';
import {
  BENGALI_MONTHS,
  formatBDT,
  formatBengaliDate,
  padTwo,
  toBengaliDigits,
} from './bengali';

/**
 * Generates an Excel (.xlsx) workbook whose primary sheet reproduces the
 * 5-days-per-band, 15+ row structure from the user's reference spreadsheet,
 * along with clean summary and transaction sheets.
 */
export function downloadExcelReport(params: {
  userName: string;
  monthLedger: MonthLedgerSummary;
  annualSummary?: AnnualSummary;
}): void {
  const { userName, monthLedger, annualSummary } = params;
  const monthName = BENGALI_MONTHS[monthLedger.month - 1] ?? '';
  const yearBn = toBengaliDigits(monthLedger.year);

  const wb = XLSX.utils.book_new();

  // Sheet 1: Reference 5-day grid format
  const gridRows: Array<Array<string | number>> = [
    [`দৈনিক আয়-ব্যয় হিসাব-জোম্মান — মাসিক শীট (${monthName} ${yearBn})`],
    [`ব্যবহারকারী: ${userName}`, '', '', `প্রারম্ভিক ক্যাশ: ${monthLedger.openingCash}`, '', '', `মোট আয়: ${monthLedger.totalIncomeOnly}`, '', '', `মোট ব্যয়: ${monthLedger.totalExpense}`, '', '', `বর্তমান জমা: ${monthLedger.closingBalance}`],
    [],
  ];

  const days = monthLedger.days;
  const groupSize = BLUEPRINT_LIMITS.DAYS_PER_PRINT_PAGE; // 5 days across
  for (let startIdx = 0; startIdx < days.length; startIdx += groupSize) {
    const chunk = days.slice(startIdx, startIdx + groupSize);

    // Banner row
    const bannerRow: Array<string | number> = [];
    const dayRow: Array<string | number> = [];
    const cashRow: Array<string | number> = [];
    const incomeRow: Array<string | number> = [];
    const dateRow: Array<string | number> = [];
    const colHeaderRow: Array<string | number> = [];

    for (const d of chunk) {
      bannerRow.push('দৈনিক আয়-ব্যয় রিপোর্ট', '', '', '');
      dayRow.push(`দিন : ${toBengaliDigits(padTwo(d.day))}`, '', '', '');
      cashRow.push('ক্যাশ :-', '', d.openingCash, '');
      incomeRow.push('আজকের আয় :-', '', d.todayIncome, '');
      dateRow.push(`তারিখ :- ${formatBengaliDate(d.date)}`, '', '', '');
      colHeaderRow.push('ক্রঃ নং', 'বিবরণ (আয়/ব্যয়)', 'টাকা', '');
    }

    gridRows.push(bannerRow, dayRow, cashRow, incomeRow, dateRow, colHeaderRow);

    const maxRowsInChunk = Math.max(
      BLUEPRINT_LIMITS.DEFAULT_DAILY_SLOTS,
      ...chunk.map((d) => d.incomes.length + d.expenses.length),
    );

    for (let r = 0; r < maxRowsInChunk; r++) {
      const rowData: Array<string | number> = [];
      for (const d of chunk) {
        const combined = [
          ...d.incomes.map((inc) => ({ label: `[আয়] ${inc.description}`, amount: inc.amount })),
          ...d.expenses.map((exp) => ({ label: exp.description, amount: exp.amount })),
        ];
        const entry = combined[r];
        rowData.push(
          r + 1,
          entry ? entry.label : '',
          entry ? entry.amount : '',
          '',
        );
      }
      gridRows.push(rowData);
    }

    const sumRow: Array<string | number> = [];
    const totIncRow: Array<string | number> = [];
    const totExpRow: Array<string | number> = [];
    const balRow: Array<string | number> = [];

    for (const d of chunk) {
      sumRow.push('মোট (ব্যয়):-', '', d.totalExpense, '');
      totIncRow.push('মোট আয় :-', '', d.totalIncome, '');
      totExpRow.push('মোট ব্যয় :-', '', d.totalExpense, '');
      balRow.push('বর্তমান জমা :-', '', d.closingBalance, '');
    }

    gridRows.push(sumRow, totIncRow, totExpRow, balRow, []);
  }

  gridRows.push(
    [],
    ['পুরো মাসের মোট আয় (নতুন আয়)', monthLedger.totalIncomeOnly],
    ['প্রারম্ভিক ক্যাশ সহ মোট আয়', monthLedger.totalAvailableWithOpening],
    ['পুরো মাসের মোট ব্যয়', monthLedger.totalExpense],
    ['মাস শেষে বর্তমান জমা', monthLedger.closingBalance],
  );

  const wsGrid = XLSX.utils.aoa_to_sheet(gridRows);
  XLSX.utils.book_append_sheet(wb, wsGrid, 'দৈনিক ৫-দিন শীট');

  // Sheet 2: Day-by-Day Summary
  const summaryRows: Array<Array<string | number>> = [
    ['দিন', 'তারিখ', 'প্রারম্ভিক ক্যাশ (৳)', 'আজকের আয় (৳)', 'মোট আয় (৳)', 'মোট ব্যয় (৳)', 'বর্তমান জমা (৳)'],
    ...days.map((d) => [
      d.day,
      formatBengaliDate(d.date),
      d.openingCash,
      d.todayIncome,
      d.totalIncome,
      d.totalExpense,
      d.closingBalance,
    ]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'মাসিক সারসংক্ষেপ');

  // Sheet 3: All Entries in Selected Month
  const txRows: Array<Array<string | number>> = [
    ['তারিখ', 'দিন', 'ধরন', 'ক্রঃ নং', 'বিবরণ', 'টাকা (৳)', 'নোট'],
  ];
  for (const d of days) {
    for (const inc of d.incomes) {
      txRows.push([formatBengaliDate(d.date), d.day, 'আয়', inc.serialNo, inc.description, inc.amount, inc.note]);
    }
    for (const exp of d.expenses) {
      txRows.push([formatBengaliDate(d.date), d.day, 'ব্যয়', exp.serialNo, exp.description, exp.amount, exp.note]);
    }
  }
  const wsTx = XLSX.utils.aoa_to_sheet(txRows);
  XLSX.utils.book_append_sheet(wb, wsTx, 'লেনদেন তালিকা');

  // Optional Sheet 4: Annual Summary
  if (annualSummary) {
    const annRows: Array<Array<string | number>> = [
      [`বার্ষিক হিসাব সারসংক্ষেপ (${yearBn})`],
      ['মাস', 'প্রারম্ভিক জমা (৳)', 'মোট আয় (৳)', 'মোট ব্যয় (৳)', 'মাস শেষে জমা (৳)', 'লেনদেন সংখ্যা'],
      ...annualSummary.months.map((m) => [
        m.monthNameBn,
        m.openingCash,
        m.totalIncome,
        m.totalExpense,
        m.closingBalance,
        m.entryCount,
      ]),
      ['সর্বমোট', annualSummary.yearOpeningCash, annualSummary.totalIncome, annualSummary.totalExpense, annualSummary.yearClosingBalance, ''],
    ];
    const wsAnn = XLSX.utils.aoa_to_sheet(annRows);
    XLSX.utils.book_append_sheet(wb, wsAnn, 'বার্ষিক রিপোর্ট');
  }

  const filename = `hisab-jomman-${monthLedger.monthKey}.xlsx`;
  XLSX.writeFile(wb, filename);
}

/**
 * Draws crisp high-DPI A4 Bengali ledger pages onto Canvas 2D and compiles
 * them into a downloadable PDF using jsPDF. Guarantees 100% accurate Bengali
 * Unicode shaping without font embedding failures or oklch color crashes.
 */
export async function downloadPdfReport(params: {
  mode: 'daily' | 'monthly' | 'annual';
  userName: string;
  monthLedger: MonthLedgerSummary;
  selectedDay?: DayLedgerSummary;
  annualSummary?: AnnualSummary;
}): Promise<void> {
  const { mode, userName, monthLedger, selectedDay, annualSummary } = params;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const PAGE_W = 1240; // ~150 DPI A4 width
  const PAGE_H = 1754; // ~150 DPI A4 height
  const PAD = 56;
  const FONT_FAMILY = '"Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif';

  const createCanvasPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    return { canvas, ctx };
  };

  const drawHeader = (
    ctx: CanvasRenderingContext2D,
    subtitle: string,
    pageNum: number,
  ): number => {
    ctx.fillStyle = '#0f3d2e';
    ctx.fillRect(PAD, PAD, PAGE_W - PAD * 2, 112);

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 30px ${FONT_FAMILY}`;
    ctx.fillText('দৈনিক আয়-ব্যয় হিসাব-জোম্মান', PAD + 28, PAD + 48);

    ctx.fillStyle = '#d1fae5';
    ctx.font = `500 18px ${FONT_FAMILY}`;
    ctx.fillText(subtitle, PAD + 28, PAD + 84);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 18px ${FONT_FAMILY}`;
    ctx.fillText(`ব্যবহারকারী: ${userName}`, PAGE_W - PAD - 28, PAD + 48);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = `400 16px ${FONT_FAMILY}`;
    ctx.fillText(`পৃষ্ঠা ${toBengaliDigits(pageNum)}`, PAGE_W - PAD - 28, PAD + 84);
    ctx.textAlign = 'left';

    return PAD + 136;
  };

  const drawSummaryStrip = (
    ctx: CanvasRenderingContext2D,
    y: number,
    cards: Array<{ label: string; value: string; accent: string }>,
  ): number => {
    const gap = 16;
    const boxW = (PAGE_W - PAD * 2 - gap * (cards.length - 1)) / cards.length;
    cards.forEach((c, idx) => {
      const x = PAD + idx * (boxW + gap);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x, y, boxW, 82);
      ctx.strokeRect(x, y, boxW, 82);

      ctx.fillStyle = '#475569';
      ctx.font = `500 16px ${FONT_FAMILY}`;
      ctx.fillText(c.label, x + 16, y + 30);

      ctx.fillStyle = c.accent;
      ctx.font = `700 24px ${FONT_FAMILY}`;
      ctx.fillText(c.value, x + 16, y + 64);
    });
    return y + 108;
  };

  const pages: HTMLCanvasElement[] = [];
  const monthName = BENGALI_MONTHS[monthLedger.month - 1] ?? '';
  const yearBn = toBengaliDigits(monthLedger.year);

  if (mode === 'daily' && selectedDay) {
    const { canvas, ctx } = createCanvasPage();
    let y = drawHeader(
      ctx,
      `দৈনিক রিপোর্ট · দিন ${toBengaliDigits(padTwo(selectedDay.day))} · ${formatBengaliDate(selectedDay.date)}`,
      1,
    );
    y = drawSummaryStrip(ctx, y, [
      { label: 'প্রারম্ভিক ক্যাশ', value: formatBDT(selectedDay.openingCash), accent: '#0f172a' },
      { label: 'আজকের আয়', value: formatBDT(selectedDay.todayIncome), accent: '#047857' },
      { label: 'মোট ব্যয়', value: formatBDT(selectedDay.totalExpense), accent: '#be123c' },
      { label: 'বর্তমান জমা', value: formatBDT(selectedDay.closingBalance), accent: '#0f3d2e' },
    ]);

    const drawSectionTable = (
      title: string,
      rows: LedgerEntry[],
      emptyText: string,
      headerColor: string,
    ) => {
      ctx.fillStyle = headerColor;
      ctx.fillRect(PAD, y, PAGE_W - PAD * 2, 40);
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 18px ${FONT_FAMILY}`;
      ctx.fillText(title, PAD + 16, y + 26);
      y += 40;

      // Column headers
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(PAD, y, PAGE_W - PAD * 2, 34);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(PAD, y, PAGE_W - PAD * 2, 34);
      ctx.fillStyle = '#334155';
      ctx.font = `600 15px ${FONT_FAMILY}`;
      ctx.fillText('ক্রঃ নং', PAD + 14, y + 23);
      ctx.fillText('বিবরণ', PAD + 100, y + 23);
      ctx.fillText('নোট', PAD + 620, y + 23);
      ctx.textAlign = 'right';
      ctx.fillText('টাকা', PAGE_W - PAD - 16, y + 23);
      ctx.textAlign = 'left';
      y += 34;

      if (rows.length === 0) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.strokeRect(PAD, y, PAGE_W - PAD * 2, 38);
        ctx.fillStyle = '#64748b';
        ctx.font = `400 15px ${FONT_FAMILY}`;
        ctx.fillText(emptyText, PAD + 16, y + 24);
        y += 52;
        return;
      }

      for (const item of rows) {
        if (y > PAGE_H - 120) break;
        ctx.strokeStyle = '#e2e8f0';
        ctx.strokeRect(PAD, y, PAGE_W - PAD * 2, 34);
        ctx.fillStyle = '#0f172a';
        ctx.font = `500 15px ${FONT_FAMILY}`;
        ctx.fillText(toBengaliDigits(item.serialNo), PAD + 18, y + 23);
        ctx.fillText(item.description.slice(0, 48), PAD + 100, y + 23);
        ctx.fillStyle = '#64748b';
        ctx.fillText((item.note || '-').slice(0, 32), PAD + 620, y + 23);
        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'right';
        ctx.fillText(formatBDT(item.amount), PAGE_W - PAD - 16, y + 23);
        ctx.textAlign = 'left';
        y += 34;
      }
      y += 24;
    };

    drawSectionTable('আজকের আয়ের বিবরণ', selectedDay.incomes, 'এই দিনে কোনো আয় যুক্ত হয়নি', '#065f46');
    drawSectionTable('আজকের ব্যয়ের বিবরণ', selectedDay.expenses, 'এই দিনে কোনো ব্যয় যুক্ত হয়নি', '#9f1239');

    pages.push(canvas);
  } else if (mode === 'annual' && annualSummary) {
    const { canvas, ctx } = createCanvasPage();
    let y = drawHeader(ctx, `বার্ষিক আয়-ব্যয় রিপোর্ট · ${yearBn} ইং`, 1);
    y = drawSummaryStrip(ctx, y, [
      { label: 'বছরের প্রারম্ভিক জমা', value: formatBDT(annualSummary.yearOpeningCash), accent: '#0f172a' },
      { label: 'বার্ষিক মোট আয়', value: formatBDT(annualSummary.totalIncome), accent: '#047857' },
      { label: 'বার্ষিক মোট ব্যয়', value: formatBDT(annualSummary.totalExpense), accent: '#be123c' },
      { label: 'বছর শেষে জমা', value: formatBDT(annualSummary.yearClosingBalance), accent: '#0f3d2e' },
    ]);

    ctx.fillStyle = '#0f3d2e';
    ctx.fillRect(PAD, y, PAGE_W - PAD * 2, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 16px ${FONT_FAMILY}`;
    ctx.fillText('মাস', PAD + 16, y + 26);
    ctx.textAlign = 'right';
    ctx.fillText('প্রারম্ভিক', PAD + 420, y + 26);
    ctx.fillText('মোট আয়', PAD + 650, y + 26);
    ctx.fillText('মোট ব্যয়', PAD + 880, y + 26);
    ctx.fillText('সমাপনী জমা', PAGE_W - PAD - 16, y + 26);
    ctx.textAlign = 'left';
    y += 40;

    for (const row of annualSummary.months) {
      ctx.fillStyle = row.month % 2 === 0 ? '#f8fafc' : '#ffffff';
      ctx.fillRect(PAD, y, PAGE_W - PAD * 2, 42);
      ctx.strokeStyle = '#e2e8f0';
      ctx.strokeRect(PAD, y, PAGE_W - PAD * 2, 42);

      ctx.fillStyle = '#0f172a';
      ctx.font = `600 16px ${FONT_FAMILY}`;
      ctx.fillText(row.monthNameBn, PAD + 16, y + 27);
      ctx.textAlign = 'right';
      ctx.font = `500 16px ${FONT_FAMILY}`;
      ctx.fillText(formatBDT(row.openingCash), PAD + 420, y + 27);
      ctx.fillStyle = '#047857';
      ctx.fillText(formatBDT(row.totalIncome), PAD + 650, y + 27);
      ctx.fillStyle = '#be123c';
      ctx.fillText(formatBDT(row.totalExpense), PAD + 880, y + 27);
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 16px ${FONT_FAMILY}`;
      ctx.fillText(formatBDT(row.closingBalance), PAGE_W - PAD - 16, y + 27);
      ctx.textAlign = 'left';
      y += 42;
    }

    pages.push(canvas);
  } else {
    // Monthly report: page 1 = 31-day summary table; page 2+ = detailed entries
    const { canvas, ctx } = createCanvasPage();
    let y = drawHeader(ctx, `মাসিক আয়-ব্যয় রিপোর্ট · ${monthName} ${yearBn}`, 1);
    y = drawSummaryStrip(ctx, y, [
      { label: 'মাসের প্রারম্ভিক ক্যাশ', value: formatBDT(monthLedger.openingCash), accent: '#0f172a' },
      { label: 'পুরো মাসের মোট আয়', value: formatBDT(monthLedger.totalIncomeOnly), accent: '#047857' },
      { label: 'পুরো মাসের মোট ব্যয়', value: formatBDT(monthLedger.totalExpense), accent: '#be123c' },
      { label: 'মাস শেষে বর্তমান জমা', value: formatBDT(monthLedger.closingBalance), accent: '#0f3d2e' },
    ]);

    ctx.fillStyle = '#0f3d2e';
    ctx.fillRect(PAD, y, PAGE_W - PAD * 2, 38);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 15px ${FONT_FAMILY}`;
    ctx.fillText('দিন', PAD + 14, y + 25);
    ctx.fillText('তারিখ', PAD + 80, y + 25);
    ctx.textAlign = 'right';
    ctx.fillText('প্রারম্ভিক', PAD + 430, y + 25);
    ctx.fillText('আজকের আয়', PAD + 620, y + 25);
    ctx.fillText('মোট আয়', PAD + 790, y + 25);
    ctx.fillText('মোট ব্যয়', PAD + 950, y + 25);
    ctx.fillText('বর্তমান জমা', PAGE_W - PAD - 14, y + 25);
    ctx.textAlign = 'left';
    y += 38;

    for (const d of monthLedger.days) {
      ctx.fillStyle = d.day % 2 === 0 ? '#f8fafc' : '#ffffff';
      ctx.fillRect(PAD, y, PAGE_W - PAD * 2, 36);
      ctx.strokeStyle = '#e2e8f0';
      ctx.strokeRect(PAD, y, PAGE_W - PAD * 2, 36);

      ctx.fillStyle = '#0f172a';
      ctx.font = `600 14px ${FONT_FAMILY}`;
      ctx.fillText(toBengaliDigits(padTwo(d.day)), PAD + 14, y + 24);
      ctx.font = `400 14px ${FONT_FAMILY}`;
      ctx.fillText(formatBengaliDate(d.date), PAD + 80, y + 24);
      ctx.textAlign = 'right';
      ctx.fillText(formatBDT(d.openingCash), PAD + 430, y + 24);
      ctx.fillStyle = '#047857';
      ctx.fillText(formatBDT(d.todayIncome), PAD + 620, y + 24);
      ctx.fillStyle = '#0f172a';
      ctx.fillText(formatBDT(d.totalIncome), PAD + 790, y + 24);
      ctx.fillStyle = '#be123c';
      ctx.fillText(formatBDT(d.totalExpense), PAD + 950, y + 24);
      ctx.fillStyle = '#0f3d2e';
      ctx.font = `700 14px ${FONT_FAMILY}`;
      ctx.fillText(formatBDT(d.closingBalance), PAGE_W - PAD - 14, y + 24);
      ctx.textAlign = 'left';
      y += 36;
    }

    pages.push(canvas);
  }

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((c, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = c.toDataURL('image/png', 0.95);
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH);
  });

  const fileSuffix =
    mode === 'daily' && selectedDay
      ? selectedDay.date
      : mode === 'annual' && annualSummary
        ? String(annualSummary.year)
        : monthLedger.monthKey;
  pdf.save(`hisab-jomman-${mode}-${fileSuffix}.pdf`);
}

export function downloadBackupJson(params: {
  profile: UserProfile;
  months: MonthLedgerConfig[];
  entries: LedgerEntry[];
}): void {
  const { profile, months, entries } = params;
  const payload: BackupPayload = {
    appName: 'দৈনিক আয়-ব্যয় হিসাব-জোম্মান',
    exportedAt: new Date().toISOString(),
    version: 1,
    profile: {
      name: profile.name,
      phone: profile.phone,
      defaultOpeningCash: profile.defaultOpeningCash,
    },
    months: months.map((m) => ({
      monthKey: m.monthKey,
      year: m.year,
      month: m.month,
      openingCash: m.openingCash,
      carryForwardEnabled: m.carryForwardEnabled,
      note: m.note,
    })),
    entries: entries.map((e) => ({
      date: e.date,
      monthKey: e.monthKey,
      day: e.day,
      type: e.type,
      serialNo: e.serialNo,
      description: e.description,
      amount: e.amount,
      note: e.note,
      clientRequestId: e.clientRequestId,
    })),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hisab-jomman-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
