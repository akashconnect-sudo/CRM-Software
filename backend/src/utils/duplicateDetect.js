import { normalizePhone } from './phone.js';

/**
 * Detect duplicate phones within a row list and against an existing Set of normalized phones.
 * @param {Array<{ phone?: string, rowNumber?: number }>} rows
 * @param {Iterable<string>} [existingNormalizedPhones]
 * @returns {{ unique: typeof rows, duplicates: Array<{ row: object, reason: string }> }}
 */
export function detectDuplicatePhones(rows, existingNormalizedPhones = []) {
  const existing = new Set(
    [...existingNormalizedPhones].map((p) => normalizePhone(p)).filter((p) => p.length >= 10)
  );
  const seenInFile = new Set();
  const unique = [];
  const duplicates = [];

  for (const row of rows || []) {
    const normalized = normalizePhone(row?.phone);
    if (!normalized || normalized.length < 10) {
      unique.push(row);
      continue;
    }
    // In-file duplicates first (before treating as a DB collision).
    if (seenInFile.has(normalized)) {
      duplicates.push({ row, reason: 'Duplicate phone in file' });
      continue;
    }
    if (existing.has(normalized)) {
      duplicates.push({ row, reason: 'Phone already exists in database' });
      continue;
    }
    seenInFile.add(normalized);
    unique.push(row);
  }

  return { unique, duplicates };
}
