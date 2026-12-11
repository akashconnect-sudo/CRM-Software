import { describe, it, expect } from 'vitest';
import { cacheKey } from '../../src/utils/cache.js';
import { TEST_PHONE_PREFIX, nextTestPhone } from '../factories/phone.js';
import { createTemplateFactory } from '../factories/templateFactory.js';
import { ROLE_PRESETS } from '../factories/userFactory.js';

describe('Phase 1 smoke — pure helpers', () => {
  it('builds tenant-scoped cache keys', () => {
    expect(cacheKey('company-a', 'dashboard')).toBe('pexbit:company-a:dashboard:all');
    expect(() => cacheKey('', 'x')).toThrow();
  });

  it('uses reserved fake phone range', () => {
    const phone = nextTestPhone();
    expect(phone.startsWith(TEST_PHONE_PREFIX)).toBe(true);
    expect(phone).toHaveLength(10);
  });

  it('exposes role presets for all product roles', () => {
    expect(Object.keys(ROLE_PRESETS)).toEqual(
      expect.arrayContaining([
        'SUPER_ADMIN',
        'MANAGER',
        'TEAM_LEADER',
        'SALES_EXECUTIVE',
        'TELECALLER',
      ])
    );
  });

  it('builds fake message templates', () => {
    const tpl = createTemplateFactory({ channel: 'whatsapp' });
    expect(tpl.name).toContain('Test');
    expect(tpl.body).toContain('Pexbit');
  });
});
