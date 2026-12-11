import { test, expect } from '@playwright/test';
import { loginAs } from './helpers/auth.js';
import { loadE2eCredentials } from './helpers/credentials.js';

test.describe('Bin — per-company isolation + 30-day retention', () => {
  test('company A only sees its own Bin items and 30-day copy', async ({ page }) => {
    const creds = loadE2eCredentials();
    await loginAs(page, {
      email: creds.companyA.adminEmail,
      password: creds.password,
    });

    await page.goto('/bin');
    await expect(page).toHaveURL(/\/bin/);
    await expect(page.getByRole('heading', { name: 'Bin' })).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(/Items stay here for 30 days/i)).toBeVisible();

    await expect(page.getByText(creds.companyA.binCustomer)).toBeVisible();
    await expect(page.getByText(creds.companyB.binCustomer)).toHaveCount(0);
    await expect(page.getByText(/\d+\s+days?\s+left/i).first()).toBeVisible();
  });

  test('company B has its own Bin — does not see company A items', async ({ page }) => {
    const creds = loadE2eCredentials();
    await loginAs(page, {
      email: creds.companyB.adminEmail,
      password: creds.password,
    });

    await page.goto('/bin');
    await expect(page.getByRole('heading', { name: 'Bin' })).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(creds.companyB.binCustomer)).toBeVisible();
    await expect(page.getByText(creds.companyA.binCustomer)).toHaveCount(0);
    await expect(page.getByText(/Items stay here for 30 days/i)).toBeVisible();
  });

  test('move to Bin confirm mentions 30 days and toast fires', async ({ page }) => {
    const creds = loadE2eCredentials();
    await loginAs(page, {
      email: creds.companyA.adminEmail,
      password: creds.password,
    });

    const phone = `9${Date.now().toString().slice(-9)}`;
    await page.goto('/leads');
    await page.getByRole('button', { name: /Add Lead Manually/i }).click();
    await page.getByPlaceholder(/Customer Name/i).fill('E2E Fresh Lead');
    await page.getByPlaceholder(/Phone/i).fill(phone);
    await page.getByRole('button', { name: /Create Lead/i }).click();
    await expect(page.getByTestId('toast-success')).toBeVisible({ timeout: 15000 });

    const row = page.locator('tr', { hasText: 'E2E Fresh Lead' });
    await expect(row).toBeVisible({ timeout: 15000 });
    await row.getByRole('button', { name: /^Bin$/i }).click();

    const dialog = page.getByTestId('confirm-dialog');
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('confirm-body')).toContainText(/30 days/i);
    await page.getByTestId('confirm-ok').click();

    await expect(
      page.getByTestId('toast-success').filter({ hasText: /Moved to Bin/i })
    ).toBeVisible({ timeout: 15000 });
    await page.goto('/bin');
    await expect(page.getByText('E2E Fresh Lead')).toBeVisible({ timeout: 20000 });
  });
});
