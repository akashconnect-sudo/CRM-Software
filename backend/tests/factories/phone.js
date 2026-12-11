/** Reserved fake phone range for tests (never real customer numbers). */
export const TEST_PHONE_PREFIX = '90000';

let seq = 0;

/** Returns a unique 10-digit Indian-format fake phone in 90000xxxxx. */
export function nextTestPhone() {
  seq = (seq + 1) % 100000;
  return `${TEST_PHONE_PREFIX}${String(seq).padStart(5, '0')}`;
}

export function resetPhoneSeq(n = 0) {
  seq = n;
}
