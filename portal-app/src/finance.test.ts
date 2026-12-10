import { describe, expect, it } from 'vitest';
import { addMonths, analyse, forecast, invoicesCsv, lineTotal, margin, maxDiscount, monthsBetween, profit, quoteTotal } from './finance';
import type { FinanceData, QuoteLine } from './data/types';

const line = (x: Partial<QuoteLine>): QuoteLine => ({ stage: 'discovery', item: 'Discovery', billing: 'fixed', hours: 0, rate: 0, fixedAmount: 0, discountPct: 0, perYear: false, note: '', ...x });

describe('quotes', () => {
  it('adds up fixed fees, hours at a rate, and nothing for work not charged, with discounts', () => {
    const ls = [line({ fixedAmount: 9000 }), line({ billing: 'tm', hours: 10, rate: 200, discountPct: 10 }), line({ billing: 'nonbillable', hours: 5, rate: 300 })];
    expect(lineTotal(ls[1])).toBe(1800);
    expect(quoteTotal(ls, 0)).toBe(10800);
    expect(quoteTotal(ls, 15)).toBe(9180);
    expect(maxDiscount(ls, 5)).toBe(10);
  });
});

const base = (): FinanceData => ({
  settings: { currency: 'GBP', defaultRate: 100, overheadMonth: 1000, vatRate: 20, paymentDays: 30, discountNeedsOpsOver: 10, invoiceApprovedTimeOnly: false, budgetWarnPct: 80 },
  families: [{ id: 'f1', name: 'Family one', stage: 'discovery' }],
  lines: [
    { id: 'fix', familyId: 'f1', stage: 'discovery', item: 'Discovery', allocated: 10, billing: 'fixed', fixedAmount: 5000, hasRate: true },
    { id: 'tm', familyId: 'f1', stage: 'cornerstone', item: 'Cornerstone', allocated: 20, billing: 'tm', rate: 200, fixedAmount: 0, hasRate: true },
  ],
  time: [
    { familyId: 'f1', lineId: 'fix', userId: 'u1', month: '2027-01-01', overtime: false, billable: true, hours: 4 },
    { familyId: 'f1', lineId: 'fix', userId: 'u1', month: '2027-02-01', overtime: false, billable: true, hours: 8 },
    { familyId: 'f1', lineId: 'tm', userId: 'u1', month: '2027-02-01', overtime: true, billable: true, hours: 5 },
    { familyId: 'f1', userId: 'u2', month: '2027-02-01', overtime: false, billable: true, hours: 2 },
    { userId: 'u2', month: '2027-02-01', overtime: false, billable: false, hours: 3 },
  ],
  costs: [{ userId: 'u1', name: 'One', from: '2026-01-01', costHour: 50, overtimeHour: 75 }],
  overheads: [{ month: '2027-02-01', amount: 2000, note: '' }],
  bookings: [], quotes: [{ id: 'q', name: 'Prospect', status: 'sent', total: 12000 }], invoices: [],
  people: [{ id: 'u1', name: 'One' }, { id: 'u2', name: 'Two' }],
});

describe('revenue, cost and profit', () => {
  it('recognises a fixed fee by hours worked, never past the fee', () => {
    const a = analyse(base(), '2027-01-01', '2027-02-28');
    expect(a.byMonth['2027-01-01'].revenue).toBe(2000);      // 4 of 10 hours
    // February: the fixed fee's last 3000 (8 hours would be 4000), 5 × 200 by the hour, 2 hours at the default rate.
    expect(a.byMonth['2027-02-01'].revenue).toBe(3000 + 1000 + 200);
    expect(a.total.revenue).toBe(6200);
  });
  it('costs time at each person’s rate, overtime at its own, and flags people with no rate', () => {
    const a = analyse(base(), '2027-02-01', '2027-02-28');
    expect(a.byMonth['2027-02-01'].cost).toBe(8 * 50 + 5 * 75);
    expect(a.missingCosts).toEqual(['Two']);
    expect(a.defaultRated).toBe(2);
  });
  it('shares the month’s overheads by hours, the firm keeping its own share', () => {
    const a = analyse(base(), '2027-02-01', '2027-02-28');
    expect(a.total.overhead).toBe(2000);
    expect(a.byFamily[0].total.overhead).toBe(round(2000 * 15 / 18));
    expect(a.firm.overhead).toBe(round(2000 - 2000 * 15 / 18));
    expect(profit(a.total)).toBe(4200 - 775 - 2000);
    expect(margin(a.total)).toBe(33.9);
  });
  it('splits a family by stage', () => {
    const a = analyse(base(), '2027-01-01', '2027-02-28');
    expect(a.byFamily[0].byStage.cornerstone?.revenue).toBe(1000);
  });
});
const round = (n: number) => Math.round(n * 100) / 100;

describe('forecast', () => {
  it('spreads what is left evenly when nothing is booked, and lists proposals waiting', () => {
    const f = forecast(base(), '2027-02-15', 4);
    expect(f.months[0]).toBe('2027-03-01');
    expect(f.remaining).toBe(15 * 200);          // the fixed fee is done; 15 hours by the hour are left
    expect(f.byMonth['2027-03-01']).toBe(750);
    expect(f.waiting).toEqual([{ name: 'Prospect', total: 12000, sentAt: undefined }]);
  });
  it('follows booked time where there is some', () => {
    const d = base();
    d.bookings = [{ familyId: 'f1', starts: '2027-04-05', ends: '2027-04-09', hoursDay: 3 }];
    const f = forecast(d, '2027-02-15', 4);
    expect(f.byMonth['2027-04-01']).toBe(3000);
    expect(f.byMonth['2027-03-01']).toBe(0);
    expect(f.families[0].booked).toBe(true);
  });
});

describe('months and export', () => {
  it('walks months across a year end', () => {
    expect(monthsBetween('2026-11-01', '2027-02-01')).toEqual(['2026-11-01', '2026-12-01', '2027-01-01', '2027-02-01']);
    expect(addMonths('2026-12-01', 1)).toBe('2027-01-01');
    expect(addMonths('2027-01-01', -1)).toBe('2026-12-01');
  });
  it('writes a CSV the accounts system can import, quoting commas', () => {
    const csv = invoicesCsv([{ ref: 'INV-1', contact: 'Family, one', date: '2027-02-01', due: '2027-03-03', description: 'Discovery', quantity: 1, unit: 4250, vat: 20 }]);
    expect(csv.split('\n')[1]).toBe('"Family, one",INV-1,2027-02-01,2027-03-03,Discovery,1,4250.00,20%');
  });
});

describe('books start', () => {
  it('charges no overheads before the first recorded month', async () => {
    const { analyse } = await import('./finance');
    const d = { settings: { currency: 'GBP', defaultRate: 300, overheadMonth: 1000, vatRate: 20, paymentDays: 30, discountNeedsOpsOver: 10, invoiceApprovedTimeOnly: false, budgetWarnPct: 80 },
      families: [], lines: [], time: [{ userId: 'u', month: '2026-11-01', overtime: false, billable: false, hours: 1 }], costs: [], overheads: [], bookings: [], quotes: [], invoices: [], people: [] } as never;
    const a = analyse(d, '2026-01-01', '2026-12-10');
    expect(a.months).toEqual(['2026-11-01', '2026-12-01']);
    expect(a.total.overhead).toBe(2000);
  });
});

