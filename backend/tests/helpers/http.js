import request from 'supertest';
import app from '../../src/app.js';

/** Supertest bound to the Express app (no listen required). */
export function api() {
  return request(app);
}

export async function loginAs(email, password) {
  const res = await api().post('/api/auth/login').send({ email, password });
  return res;
}

export function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}
