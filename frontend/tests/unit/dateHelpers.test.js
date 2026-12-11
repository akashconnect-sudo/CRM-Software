import { describe, it, expect } from 'vitest';
import { isDueToday, isOverdue, startOfLocalDay } from '../../src/utils/dateHelpers';

describe('date helpers', () => {
  const noon = new Date(2026, 5, 15, 12, 0, 0);

  it('isDueToday for times on the same local day', () => {
    expect(isDueToday(new Date(2026, 5, 15, 8, 0, 0), noon)).toBe(true);
    expect(isDueToday(new Date(2026, 5, 15, 23, 30, 0), noon)).toBe(true);
  });

  it('isOverdue only before start of today', () => {
    expect(isOverdue(new Date(2026, 5, 14, 23, 59, 0), noon)).toBe(true);
    expect(isOverdue(new Date(2026, 5, 15, 0, 0, 0), noon)).toBe(false);
  });

  it('startOfLocalDay zeroes the clock', () => {
    const s = startOfLocalDay(noon);
    expect(s.getHours()).toBe(0);
    expect(s.getMinutes()).toBe(0);
  });
});
