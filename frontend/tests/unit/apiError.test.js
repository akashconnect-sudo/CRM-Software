import { describe, it, expect } from 'vitest';
import { getApiErrorMessage } from '../../src/utils/apiError';

describe('getApiErrorMessage (notify-safe)', () => {
  it('never surfaces stack traces or SQL', () => {
    const msg = getApiErrorMessage({
      response: { status: 500, data: { message: 'prisma.sql SELECT * FROM leads' } },
    });
    expect(msg).not.toMatch(/prisma|SELECT|stack/i);
    expect(msg.length).toBeGreaterThan(5);
  });

  it('keeps friendly API messages', () => {
    expect(
      getApiErrorMessage({
        response: { status: 400, data: { message: 'Seat limit reached for this plan.' } },
      })
    ).toBe('Seat limit reached for this plan.');
  });

  it('handles network and timeout errors', () => {
    expect(getApiErrorMessage({ code: 'ECONNABORTED', message: 'timeout' })).toMatch(/too long/i);
    expect(getApiErrorMessage({ message: 'Network Error' })).toMatch(/reach the server/i);
  });

  it('maps common HTTP statuses', () => {
    expect(getApiErrorMessage({ response: { status: 401, data: {} } })).toMatch(/sign in/i);
    expect(getApiErrorMessage({ response: { status: 403, data: {} } })).toMatch(/permission/i);
    expect(getApiErrorMessage({ response: { status: 404, data: {} } })).toMatch(/could not find/i);
    expect(getApiErrorMessage({ response: { status: 429, data: {} } })).toMatch(/too many/i);
    expect(getApiErrorMessage({ response: { status: 503, data: {} } })).toMatch(/busy|try again/i);
  });

  it('uses fallback for empty/null errors', () => {
    expect(getApiErrorMessage(null, 'Custom fallback')).toBe('Custom fallback');
    expect(getApiErrorMessage({ response: { status: 400, data: null } })).toMatch(/went wrong/i);
  });

  it('parses string JSON response bodies', () => {
    expect(
      getApiErrorMessage({
        response: { status: 400, data: JSON.stringify({ message: 'Invalid phone number.' }) },
      })
    ).toBe('Invalid phone number.');
  });
});
