import { test, expect } from '@playwright/test';

test.describe('Smoke', () => {
  test('login page loads against test stack', async ({ page }) => {
    const res = await page.goto('/login', { waitUntil: 'domcontentloaded' });
    expect(res?.ok() || res?.status() === 304).toBeTruthy();
    await expect(page.locator('#auth-email')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Sign in$/i })).toBeVisible();
  });
});
