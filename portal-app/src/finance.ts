// Finance maths (roadmap G1, G4, G6). Pure functions over the figures from finance_data(), shared by both backends and the screens.
//
// Revenue is recognised as the work is done:
//   by the hour: billable hours × the line's rate, in the month they were worked;
//   fixed fee:   the fee × the share of the line's planned hours worked that month, never more than the fee in all;
//   no line, or a line with no rate yet: billable hours × the default rate;
//   not charged: nothing.
// Cost is each person's cost an hour (overtime at its own rate when set), plus the month's overheads shared out by hours worked.
import type { FinanceData, QuoteLine, Stage } from './data/types';

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function lineTotal(l: Pick<QuoteLine, 'billing' | 'hours' | 'rate' | 'fixedAmount' | 'discountPct'>): number {
  const base = l.billing === 'fixed' ? l.fixedAmount : l.billing === 'tm' ? l.hours * l.rate : 0;
  return round2(base * (1 - (l.discountPct || 0) / 100));
}

export function quoteTotal(lines: QuoteLine[], discountPct: number): number {
  return round2(lines.reduce((n, l) => n + lineTotal(l), 0) * (1 - (discountPct || 0) / 100));
}

/** The largest discount on a quote, overall or on any line: what the approval policy looks at. */
export const maxDiscount = (lines: QuoteLine[], discountPct: number) => Math.max(discountPct || 0, ...lines.map((l) => l.discountPct || 0));

/** The firm's base currency: what new rates, quotes, budgets and expense claims start in. Finance settings can still override it. */
export const BASE_CURRENCY = 'USD';

export const money = (n: number | undefined, currency = BASE_CURRENCY, whole = false) =>
  n === undefined || Number.isNaN(n) ? '–' : new Intl.NumberFormat('en-GB', { style: 'currency', currency, currencyDisplay: currency === BASE_CURRENCY ? 'narrowSymbol' : 'symbol', maximumFractionDigits: whole ? 0 : 2, minimumFractionDigits: whole ? 0 : 2 }).format(n);

export const monthOf = (d: string) => d.slice(0, 7) + '-01';
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let y = +from.slice(0, 4), m = +from.slice(5, 7);
  const ey = +to.slice(0, 4), em = +to.slice(5, 7);
  while (y < ey || (y === ey && m <= em)) { out.push(`${y}-${String(m).padStart(2, '0')}-01`); m++; if (m > 12) { m = 1; y++; } }
  return out;
}
export const addMonths = (month: string, n: number) => {
  const y = +month.slice(0, 4), m = +month.slice(5, 7) - 1 + n;
  return `${y + Math.floor(m / 12)}-${String(((m % 12) + 12) % 12 + 1).padStart(2, '0')}-01`;
};

export interface PL { revenue: number; cost: number; overhead: number; hours: number; billable: number }
const zero = (): PL => ({ revenue: 0, cost: 0, overhead: 0, hours: 0, billable: 0 });
const add = (a: PL, b: Partial<PL>) => { for (const k of Object.keys(b) as (keyof PL)[]) a[k] += b[k] ?? 0; };
export const profit = (p: PL) => round2(p.revenue - p.cost - p.overhead);
export const margin = (p: PL) => (p.revenue > 0 ? Math.round((profit(p) / p.revenue) * 1000) / 10 : undefined);

export interface Analysis {
  months: string[];
  byMonth: Record<string, PL>;
  byFamily: { familyId: string; name: string; total: PL; byStage: Partial<Record<Stage, PL>> }[];
  /** Time for the firm itself (sales, admin, training...): cost with no revenue. */
  firm: PL;
  byPerson: { userId: string; name: string; hours: number; cost: number; missingRate: boolean }[];
  total: PL;
  /** People with time but no cost rate: their time counts as costing nothing until one is set. */
  missingCosts: string[];
  /** Plan lines with billable time but no rate of their own: billed at the default rate. */
  defaultRated: number;
}

/** Cost an hour for a person in a month: the latest rate that starts on or before it. */
export function costRate(d: FinanceData, userId: string, month: string, overtime: boolean): number | undefined {
  const r = d.costs.filter((c) => c.userId === userId && c.from <= month.slice(0, 7) + '-31').sort((a, b) => b.from.localeCompare(a.from))[0];
  if (!r) return undefined;
  return overtime && r.overtimeHour !== undefined ? r.overtimeHour : r.costHour;
}

export const overheadFor = (d: FinanceData, month: string) => d.overheads.find((o) => o.month === month)?.amount ?? d.settings.overheadMonth;

/** Revenue recognised per time row, in order, so a fixed fee never goes past its total. Rows are from every month to date. */
function recognise(d: FinanceData) {
  const lines = new Map(d.lines.map((l) => [l.id, l]));
  const done = new Map<string, number>(); // fixed-fee revenue recognised so far, per line
  const rows = [...d.time].sort((a, b) => a.month.localeCompare(b.month));
  return rows.map((t) => {
    let revenue = 0;
    if (t.familyId && t.billable) {
      const l = t.lineId ? lines.get(t.lineId) : undefined;
      if (!l || !l.hasRate) revenue = t.hours * d.settings.defaultRate;
      else if (l.billing === 'tm') revenue = t.hours * (l.rate ?? 0);
      else if (l.billing === 'fixed') {
        const so = done.get(l.id) ?? 0;
        const share = l.allocated > 0 ? (l.fixedAmount * t.hours) / l.allocated : l.fixedAmount;
        revenue = Math.max(0, Math.min(share, l.fixedAmount - so));
        done.set(l.id, so + revenue);
      }
    }
    return { t, revenue: round2(revenue) };
  });
}

export function analyse(d: FinanceData, from: string, to: string): Analysis {
  // The firm's books start with the first month anyone recorded time or set overheads: no overheads before it.
  const first = [...d.time.map((t) => t.month), ...d.overheads.map((o) => o.month)].sort()[0];
  const start = first && first > monthOf(from) && first <= monthOf(to) ? first : monthOf(from);
  const months = monthsBetween(start, monthOf(to));
  const inRange = (m: string) => m >= months[0] && m <= months[months.length - 1];
  const fam = new Map(d.families.map((f) => [f.id, f]));
  const lineStage = new Map(d.lines.map((l) => [l.id, l.stage]));
  const byMonth: Record<string, PL> = Object.fromEntries(months.map((m) => [m, zero()]));
  const byFamily = new Map<string, Analysis['byFamily'][number]>();
  const byPerson = new Map<string, Analysis['byPerson'][number]>();
  const firm = zero(), total = zero();
  const missing = new Set<string>();
  const hoursInMonth: Record<string, { all: number; fam: Map<string, number> }> = {};
  let defaultRated = 0;
  const linesById = new Map(d.lines.map((l) => [l.id, l]));

  for (const { t, revenue } of recognise(d)) {
    if (!inRange(t.month)) continue;
    const rate = costRate(d, t.userId, t.month, t.overtime);
    if (rate === undefined) missing.add(t.userId);
    const cost = round2(t.hours * (rate ?? 0));
    const part: Partial<PL> = { revenue, cost, hours: t.hours, billable: t.billable ? t.hours : 0 };
    add(byMonth[t.month], part); add(total, part);
    const p = byPerson.get(t.userId) ?? { userId: t.userId, name: d.people.find((x) => x.id === t.userId)?.name ?? d.costs.find((c) => c.userId === t.userId)?.name ?? 'Former member of staff', hours: 0, cost: 0, missingRate: false };
    p.hours += t.hours; p.cost = round2(p.cost + cost); p.missingRate = p.missingRate || rate === undefined; byPerson.set(t.userId, p);
    const h = (hoursInMonth[t.month] ??= { all: 0, fam: new Map() });
    h.all += t.hours;
    if (t.familyId) {
      const f = byFamily.get(t.familyId) ?? { familyId: t.familyId, name: fam.get(t.familyId)?.name ?? 'A family no longer in the portal', total: zero(), byStage: {} };
      add(f.total, part);
      const st = (t.lineId && lineStage.get(t.lineId)) || fam.get(t.familyId)?.stage;
      if (st) add((f.byStage[st] ??= zero()), part);
      byFamily.set(t.familyId, f);
      h.fam.set(t.familyId, (h.fam.get(t.familyId) ?? 0) + t.hours);
      if (t.billable && (!t.lineId || !linesById.get(t.lineId)?.hasRate)) defaultRated += t.hours;
    } else add(firm, part);
  }
  // Overheads, shared by hours worked that month; a month with no hours keeps them with the firm.
  for (const m of months) {
    const oh = overheadFor(d, m);
    byMonth[m].overhead += oh; total.overhead += oh;
    const h = hoursInMonth[m];
    if (!h || h.all === 0) { firm.overhead += oh; continue; }
    let given = 0;
    for (const [fid, hrs] of h.fam) { const share = round2((oh * hrs) / h.all); byFamily.get(fid)!.total.overhead += share; given += share; }
    firm.overhead += round2(oh - given);
  }
  for (const pl of [total, firm, ...Object.values(byMonth), ...[...byFamily.values()].map((f) => f.total)]) for (const k of Object.keys(pl) as (keyof PL)[]) pl[k] = round2(pl[k]);
  return {
    months, byMonth, firm, total, defaultRated: round2(defaultRated),
    byFamily: [...byFamily.values()].sort((a, b) => b.total.revenue - a.total.revenue || a.name.localeCompare(b.name)),
    byPerson: [...byPerson.values()].sort((a, b) => b.hours - a.hours),
    missingCosts: [...missing].map((id) => d.people.find((p) => p.id === id)?.name ?? 'Former member of staff'),
  };
}

export interface Forecast {
  months: string[];
  /** Contracted work still to do, by family and month: what accepted proposals and plans have left. */
  families: { familyId: string; name: string; remaining: number; byMonth: Record<string, number>; booked: boolean }[];
  byMonth: Record<string, number>;
  /** Proposals sent and waiting for an answer: not counted in the months, shown beside them. */
  waiting: { name: string; total: number; sentAt?: string }[];
  remaining: number;
}

/** Revenue still to come from what is agreed, spread over the months ahead: by booked time where there is any, otherwise evenly. */
export function forecast(d: FinanceData, today: string, ahead = 6): Forecast {
  const start = addMonths(monthOf(today), 1);
  const months = Array.from({ length: ahead }, (_, i) => addMonths(start, i));
  const done = new Map<string, number>();
  const used = new Map<string, number>();
  for (const { t, revenue } of recognise(d)) {
    if (t.lineId) { done.set(t.lineId, (done.get(t.lineId) ?? 0) + revenue); if (t.billable) used.set(t.lineId, (used.get(t.lineId) ?? 0) + t.hours); }
  }
  const remainingBy = new Map<string, number>();
  for (const l of d.lines) {
    if (!l.hasRate || l.billing === 'nonbillable') continue;
    const left = l.billing === 'fixed' ? l.fixedAmount - (done.get(l.id) ?? 0) : Math.max(0, l.allocated - (used.get(l.id) ?? 0)) * (l.rate ?? 0);
    if (left > 0.005) remainingBy.set(l.familyId, (remainingBy.get(l.familyId) ?? 0) + left);
  }
  /** Booked weekday hours for a family in a month. */
  const booked = (fid: string, m: string) => {
    const end = addMonths(m, 1);
    let n = 0;
    for (const b of d.bookings.filter((x) => x.familyId === fid && x.starts < end && x.ends >= m)) {
      for (let t = Date.parse(b.starts > m ? b.starts : m), z = Date.parse(b.ends); t <= z && t < Date.parse(end); t += 864e5) {
        const wd = new Date(t).getUTCDay();
        if (wd !== 0 && wd !== 6) n += b.hoursDay;
      }
    }
    return n;
  };
  const byMonth: Record<string, number> = Object.fromEntries(months.map((m) => [m, 0]));
  const families: Forecast['families'] = [];
  for (const [fid, remaining] of remainingBy) {
    const hrs = months.map((m) => booked(fid, m));
    const sum = hrs.reduce((a, b) => a + b, 0);
    const per: Record<string, number> = {};
    months.forEach((m, i) => { per[m] = round2(sum > 0 ? (remaining * hrs[i]) / sum : remaining / months.length); byMonth[m] = round2(byMonth[m] + per[m]); });
    families.push({ familyId: fid, name: d.families.find((f) => f.id === fid)?.name ?? '', remaining: round2(remaining), byMonth: per, booked: sum > 0 });
  }
  return {
    months, byMonth, families: families.sort((a, b) => b.remaining - a.remaining),
    waiting: d.quotes.filter((q) => q.status === 'sent').map((q) => ({ name: q.name, total: q.total, sentAt: q.sentAt })),
    remaining: round2(families.reduce((n, f) => n + f.remaining, 0)),
  };
}

/** A CSV of issued invoices in the columns most accounts systems import (one row per invoice line). */
export function invoicesCsv(rows: { ref: string; contact: string; date: string; due: string; description: string; quantity: number; unit: number; vat: number }[]): string {
  const esc = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const head = ['ContactName', 'InvoiceNumber', 'InvoiceDate', 'DueDate', 'Description', 'Quantity', 'UnitAmount', 'TaxRate'];
  return [head.join(','), ...rows.map((r) => [r.contact, r.ref, r.date, r.due, r.description, r.quantity, r.unit.toFixed(2), `${r.vat}%`].map(esc).join(','))].join('\n');
}
