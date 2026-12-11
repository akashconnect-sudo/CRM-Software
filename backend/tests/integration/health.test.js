import { describe, it, expect } from 'vitest';
import { api } from '../helpers/http.js';

describe('GET /api/health', () => {
  it('returns status, version, database, and redis without secrets', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.status).toBe('healthy');
    expect(res.body.service).toBe('pexbit-crm-api');
    expect(res.body.version).toBeTruthy();
    expect(res.body.database).toBe('connected');
    expect(['connected', 'disabled', 'error']).toContain(res.body.redis);
    expect(res.body).not.toHaveProperty('DATABASE_URL');
    expect(res.body).not.toHaveProperty('jwtSecret');
    expect(JSON.stringify(res.body)).not.toMatch(/postgres(ql)?:\/\//i);
    expect(JSON.stringify(res.body)).not.toMatch(/redis:\/\//i);
  });
});
