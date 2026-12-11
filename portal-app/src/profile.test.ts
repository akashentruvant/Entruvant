import { describe, expect, it } from 'vitest';
import { atWork, cleanLabels, dayRange, hoursText, LINKEDIN, tenure } from './profile';

describe('profile helpers', () => {
  it('tidies labels', () => expect(cleanLabels([' English', 'English', '', 'Cantonese'], 8)).toEqual(['English', 'Cantonese']));
  it('names a run of days', () => {
    expect(dayRange([1, 2, 3, 4])).toBe('Mon to Thu');
    expect(dayRange([1, 3, 5])).toBe('Mon, Wed, Fri');
    expect(dayRange([])).toBe('');
  });
  it('knows working hours in the person’s own zone', () => {
    const c = { workDays: [1, 2, 3, 4, 5], workStart: '09:00', workEnd: '17:30', timezone: 'Asia/Hong_Kong' };
    expect(atWork(c, new Date('2027-01-11T02:00:00Z'))).toBe(true); // Monday 10:00 in Hong Kong
    expect(atWork(c, new Date('2027-01-11T12:00:00Z'))).toBe(false); // Monday 20:00
    expect(atWork(c, new Date('2027-01-09T02:00:00Z'))).toBe(false); // Saturday
    expect(atWork({ ...c, workDays: [] })).toBeNull();
  });
  it('counts years and months', () => {
    expect(tenure('2025-08-01', new Date('2026-12-11T00:00:00Z'))).toBe('1 year 4 months');
    expect(tenure('2026-12-01', new Date('2026-12-11T00:00:00Z'))).toBe('Joined this month');
    expect(tenure('2999-01-01')).toBe('');
  });
  it('accepts only LinkedIn profile links', () => {
    expect(LINKEDIN.test('https://www.linkedin.com/in/some-one')).toBe(true);
    expect(LINKEDIN.test('https://linkedin.com.evil.example/in/x')).toBe(false);
    expect(LINKEDIN.test('http://www.linkedin.com/in/someone')).toBe(false);
  });
  it('writes hours plainly', () => expect(hoursText('09:00', '17:30')).toBe('9:00 to 17:30'));
});
