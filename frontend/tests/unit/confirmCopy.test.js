import { describe, it, expect } from 'vitest';
import { binDeleteConfirm, mentionsBinAndRetention } from '../../src/utils/confirmCopy';

describe('confirm / notify helpers', () => {
  it('delete confirm mentions Bin and 30 days', () => {
    const copy = binDeleteConfirm({ name: 'Test Customer 1' });
    expect(copy.title).toMatch(/Bin/i);
    expect(mentionsBinAndRetention(copy.body)).toBe(true);
    expect(copy.confirmLabel).toMatch(/Bin/i);
  });
});
