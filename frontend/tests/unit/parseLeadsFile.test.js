import { describe, it, expect } from 'vitest';
import { parseLeadsFromFile } from '../../src/utils/parseLeadsFile';

function csvFile(text, name = 'leads.csv') {
  return new File([text], name, { type: 'text/csv' });
}

describe('parseLeadsFromFile', () => {
  it('parses CSV header rows into valid leads', async () => {
    const csv = [
      'Name,Phone,Email,City,Requirement',
      'Test Customer 1,9000000001,c1@pexbit.test,Test City,Need demo',
      'Test Customer 2,9000000002,c2@pexbit.test,Test City,Need quote',
    ].join('\n');
    const result = await parseLeadsFromFile(csvFile(csv));
    expect(result.total).toBe(2);
    expect(result.valid).toHaveLength(2);
    expect(result.valid[0].customerName).toBe('Test Customer 1');
    expect(result.valid[0].phone).toBe('9000000001');
  });

  it('marks invalid phones', async () => {
    const csv = ['Name,Phone', 'Bad Row,123'].join('\n');
    const result = await parseLeadsFromFile(csvFile(csv));
    expect(result.invalid).toHaveLength(1);
    expect(result.invalid[0].reason).toMatch(/phone/i);
  });

  it('returns empty for empty file body', async () => {
    const result = await parseLeadsFromFile(csvFile(''));
    expect(result.total).toBe(0);
  });

  it('derives name from email when name column is blank', async () => {
    const csv = ['Phone,Email', '9000000011,jane.doe@pexbit.test'].join('\n');
    const result = await parseLeadsFromFile(csvFile(csv));
    expect(result.valid[0].customerName).toMatch(/Jane/i);
  });

  it('skips blank rows and requires phone', async () => {
    const csv = ['Name,Phone', '', 'Test Customer NoPhone,'].join('\n');
    const result = await parseLeadsFromFile(csvFile(csv));
    expect(result.invalid.some((r) => /phone/i.test(r.reason))).toBe(true);
  });

  it('derives Lead #### name from phone when name and email are blank', async () => {
    const csv = ['Name,Phone', ',9000000012'].join('\n');
    const result = await parseLeadsFromFile(csvFile(csv));
    expect(result.valid[0].customerName).toBe('Lead 0012');
  });

  it('parses header-less positional CSV', async () => {
    const csv = 'Test Customer Pos,9000000013,pos@pexbit.test,Pune,Demo';
    const result = await parseLeadsFromFile(csvFile(csv));
    expect(result.valid[0].customerName).toBe('Test Customer Pos');
    expect(result.valid[0].phone).toBe('9000000013');
  });

  it('maps alternate headers (mobile, full name)', async () => {
    const csv = [
      'Full Name,Mobile Number,Mail',
      'Alt Customer,9000000014,alt@pexbit.test',
    ].join('\n');
    const result = await parseLeadsFromFile(csvFile(csv));
    expect(result.valid[0].customerName).toBe('Alt Customer');
    expect(result.valid[0].phone).toBe('9000000014');
    expect(result.valid[0].email).toBe('alt@pexbit.test');
  });
});
