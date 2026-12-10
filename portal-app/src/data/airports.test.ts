import { describe, expect, it } from 'vitest';
import { AIRPORTS, airportLabel, searchAirports } from './airports';

describe('airports', () => {
  it('has unique three-letter codes', () => {
    const codes = AIRPORTS.map((a) => a.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.every((c) => /^[A-Z]{3}$/.test(c))).toBe(true);
  });
  it('finds by code, city and airport name, exact code first', () => {
    expect(searchAirports('lhr')[0].code).toBe('LHR');
    expect(searchAirports('london').map((a) => a.code)).toEqual(expect.arrayContaining(['LHR', 'LGW', 'LCY']));
    expect(searchAirports('teterboro')[0].code).toBe('TEB');
    expect(searchAirports('zurich')[0].code).toBe('ZRH');
    expect(searchAirports('')).toEqual([]);
  });
  it('labels fit the 60-character field', () => {
    expect(airportLabel(AIRPORTS.find((a) => a.code === 'LHR')!)).toBe('LHR · Heathrow, London');
    expect(Math.max(...AIRPORTS.map((a) => airportLabel(a).length))).toBeLessThanOrEqual(60);
  });
});
