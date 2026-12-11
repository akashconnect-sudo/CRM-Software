import { test, expect } from '@playwright/test';

/**
 * Visual baselines scaffold (@visual).
 * Generate / refresh: npx playwright test e2e/visual.scaffold.spec.js --project=chromium --update-snapshots
 * Excluded from default `npm run test:e2e` via --grep-invert @visual.
 */
test.describe('Visual baselines scaffold @visual', () => {
  test('login page screenshot', async ({ page }) => {
    await page.goto('/login', { waitUntil: 'networkidle' });
    await expect(page.locator('#auth-email')).toBeVisible();
    await expect(page).toHaveScreenshot('login.png', {
      maxDiffPixelRatio: 0.05,
      fullPage: true,
    });
  });
});
