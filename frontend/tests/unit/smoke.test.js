import { describe, it, expect } from 'vitest';

describe('Phase 1 smoke — frontend vitest', () => {
  it('runs in jsdom', () => {
    expect(typeof window).toBe('object');
    expect(document).toBeTruthy();
  });
});
