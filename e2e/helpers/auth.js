import { expect } from '@playwright/test';
import { loadE2eCredentials } from './credentials.js';

/**
 * Sign in via the Login page (OTP disabled in .env.test).
 * Waits for setup-status so Sign in is enabled (default OTP flag is true until API responds).
 */
export async function loginAs(page, { email, password, companyName } = {}) {
  const creds = loadE2eCredentials();
  const userEmail = email || creds.companyA.adminEmail;
  const userPassword = password || creds.password;

  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('crm-remember-email');
    } catch {
      /* ignore */
    }
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /^Sign in$/i })).toBeEnabled({
    timeout: 20000,
  });

  await page.locator('#auth-email').fill(userEmail);
  if (companyName) {
    await page.locator('#companyName').fill(companyName);
  }
  await page.locator('#password').fill(userPassword);
  await page.getByRole('button', { name: /^Sign in$/i }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30000 });
  await expect
    .poll(async () => page.evaluate(() => Boolean(localStorage.getItem('token'))))
    .toBeTruthy();
}

export async function clearSession(page) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('crm-remember-email');
    } catch {
      /* ignore */
    }
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /^Sign in$/i })).toBeEnabled({
    timeout: 20000,
  });
}
