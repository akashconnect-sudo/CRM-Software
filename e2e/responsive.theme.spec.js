import { test, expect } from '@playwright/test';

test.describe('Responsive + theme', () => {
  test('login page fits mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login');
    await expect(page.locator('#auth-email')).toBeVisible();
    const box = await page.locator('body').boundingBox();
    expect(box?.width).toBeLessThanOrEqual(390);
  });

  test('theme toggle on login flips root class', async ({ page }) => {
    await page.goto('/login');
    const toggle = page.getByRole('button', { name: /Toggle theme/i });
    await expect(toggle).toBeVisible();
    const before = await page.locator('html').getAttribute('class');
    await toggle.click();
    const after = await page.locator('html').getAttribute('class');
    expect(after).not.toEqual(before);
    expect(after || '').toMatch(/light|dark/);
  });
});
