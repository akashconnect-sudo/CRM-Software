import { describe, it, expect } from 'vitest';
import { normalizePhone, isValidPhone } from '../../src/utils/phone.js';
import { normalizeIndianMobile, maskPhone, maskEmail } from '../../src/utils/maskContact.js';

describe('phone normalization & validation', () => {
  it('normalizePhone keeps last 10 digits', () => {
    expect(normalizePhone('+91 98765-43210')).toBe('9876543210');
    expect(normalizePhone('09876543210')).toBe('9876543210');
    expect(normalizePhone('')).toBe('');
    expect(normalizePhone(null)).toBe('');
  });

  it('isValidPhone requires 10 digits', () => {
    expect(isValidPhone('9876543210')).toBe(true);
    expect(isValidPhone('+91-9876543210')).toBe(true);
    expect(isValidPhone('12345')).toBe(false);
    expect(isValidPhone('')).toBe(false);
  });

  it('normalizeIndianMobile handles 10 / 91 / leading 0', () => {
    expect(normalizeIndianMobile('9876543210')).toBe('9876543210');
    expect(normalizeIndianMobile('919876543210')).toBe('9876543210');
    expect(normalizeIndianMobile('09876543210')).toBe('9876543210');
    expect(normalizeIndianMobile('123')).toBeNull();
  });

  it('masks phone and email for UI', () => {
    expect(maskPhone('9876543210')).toBe('+91 •••• ••3210');
    expect(maskEmail('alex@pexbit.test')).toBe('al•••@pexbit.test');
  });
});
