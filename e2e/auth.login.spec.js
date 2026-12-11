import { test, expect } from '@playwright/test';
import { loginAs, clearSession } from './helpers/auth.js';
import { loadE2eCredentials } from './helpers/credentials.js';

test.describe('Auth — sign in', () => {
  test('super admin reaches dashboard with password-only login', async ({ page }) => {
    const creds = loadE2eCredentials();
    await loginAs(page, {
      email: creds.companyA.adminEmail,
      password: creds.password,
    });
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  });

  test('wrong password stays on login with an error', async ({ page }) => {
    const creds = loadE2eCredentials();
    await clearSession(page);
    await page.locator('#auth-email').fill(creds.companyA.adminEmail);
    await page.locator('#password').fill('WrongPass999!');
    await page.getByRole('button', { name: /^Sign in$/i }).click();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.locator('.auth-form-error[role="alert"]')).toBeVisible({
      timeout: 10000,
    });
  });
});
