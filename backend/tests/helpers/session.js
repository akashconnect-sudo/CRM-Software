import jwt from 'jsonwebtoken';
import { api, authHeader } from './http.js';
import { createCompanyFactory } from '../factories/companyFactory.js';
import { createUserFactory } from '../factories/userFactory.js';
import { env } from '../../src/config/env.js';

const DEFAULT_PASSWORD = 'Test@1234A';

/** Sign an email-verified JWT (when AUTH_EMAIL_OTP_REQUIRED is on). */
export function mintEmailVerifyToken(email) {
  return jwt.sign(
    { purpose: 'email-verified', email: String(email).toLowerCase() },
    env.jwtSecret,
    { expiresIn: '15m' }
  );
}

export async function loginUser(email, password = DEFAULT_PASSWORD) {
  const body = { email, password };
  if (env.authEmailOtpRequired) {
    body.emailVerifyToken = mintEmailVerifyToken(email);
  }
  const res = await api().post('/api/auth/login').send(body);
  return res;
}

/**
 * Create a company + users for each requested role preset.
 * @returns {{ company, users: Record<string, any>, tokens: Record<string, string>, password }}
 */
export async function seedTenant(
  presets = ['SUPER_ADMIN', 'MANAGER', 'SALES_EXECUTIVE'],
  overrides = {}
) {
  const company = await createCompanyFactory(overrides.company || {});
  const users = {};
  const tokens = {};
  for (const preset of presets) {
    const user = await createUserFactory(company.id, preset, {
      password: DEFAULT_PASSWORD,
      ...(overrides.users?.[preset] || {}),
    });
    users[preset] = user;
    const login = await loginUser(user.email, DEFAULT_PASSWORD);
    if (login.status !== 200) {
      throw new Error(`Login failed for ${preset}: ${login.status} ${JSON.stringify(login.body)}`);
    }
    tokens[preset] = login.body.data.token;
  }
  return {
    company,
    users,
    tokens,
    password: DEFAULT_PASSWORD,
    auth: (preset) => authHeader(tokens[preset]),
  };
}

export { DEFAULT_PASSWORD, authHeader };
