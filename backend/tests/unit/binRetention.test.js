import { describe, it, expect } from 'vitest';
import {
  binExpiresAt,
  daysUntilPurge,
  resolveRetentionDays,
} from '../../src/utils/binRetention.js';

describe('Bin retention (UTC, 30 days default)', () => {
  it('defaults retention to 30 days', () => {
    expect(resolveRetentionDays('')).toBe(30);
    expect(resolveRetentionDays('30')).toBe(30);
  });

  it('binExpiresAt adds 30 UTC days', () => {
    const deletedAt = new Date(Date.UTC(2026, 0, 1, 12, 0, 0));
    const expires = binExpiresAt(deletedAt, 30);
    expect(expires.toISOString()).toBe('2026-01-31T12:00:00.000Z');
  });

  it('daysUntilPurge uses ceil remaining whole days', () => {
    const deletedAt = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
    const now = new Date(Date.UTC(2026, 0, 11, 0, 0, 0));
    expect(daysUntilPurge(deletedAt, now, 30)).toBe(20);
  });

  it('daysUntilPurge never goes negative after expiry', () => {
    const deletedAt = new Date(Date.UTC(2025, 0, 1));
    const now = new Date(Date.UTC(2026, 6, 1));
    expect(daysUntilPurge(deletedAt, now, 30)).toBe(0);
  });
});
