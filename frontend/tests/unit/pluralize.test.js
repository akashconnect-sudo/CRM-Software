import { describe, it, expect } from 'vitest';
import { pluralize, openLeadLabel } from '../../src/utils/pluralize';

describe('pluralize', () => {
  it('uses singular for 1', () => {
    expect(openLeadLabel(1)).toBe('1 open lead');
    expect(pluralize(1, 'item')).toBe('1 item');
  });

  it('uses plural for 0 and many', () => {
    expect(openLeadLabel(0)).toBe('0 open leads');
    expect(openLeadLabel(3)).toBe('3 open leads');
  });
});
