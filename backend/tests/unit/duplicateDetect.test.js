import { describe, it, expect } from 'vitest';
import { detectDuplicatePhones } from '../../src/utils/duplicateDetect.js';

describe('detectDuplicatePhones', () => {
  it('flags duplicates inside the file', () => {
    const { unique, duplicates } = detectDuplicatePhones([
      { phone: '9000000001', rowNumber: 1 },
      { phone: '+91 90000 00001', rowNumber: 2 },
      { phone: '9000000002', rowNumber: 3 },
    ]);
    expect(unique).toHaveLength(2);
    expect(duplicates).toHaveLength(1);
    expect(duplicates[0].reason).toMatch(/file/i);
  });

  it('flags phones already in the database set', () => {
    const { unique, duplicates } = detectDuplicatePhones(
      [{ phone: '9000000099', rowNumber: 1 }],
      ['9000000099']
    );
    expect(unique).toHaveLength(0);
    expect(duplicates[0].reason).toMatch(/database/i);
  });
});
