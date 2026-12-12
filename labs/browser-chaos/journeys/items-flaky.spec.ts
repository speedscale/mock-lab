import { test, expect } from '@playwright/test';

// Chaos rule "items-flaky": the first attempt at GET /items answers 503, the retry is answered as recorded.
test.use({ extraHTTPHeaders: { 'X-Chaos-Scenario': 'items-flaky' } });

test('shopper gets the items after one failed attempt', async ({ page }) => {
  await page.goto('/');

  await test.step('load the items through a 503', async () => {
    await page.getByRole('button', { name: 'Load items' }).click();
    await expect(page.getByRole('list', { name: 'Items' }).getByRole('listitem')).toHaveText(['apple $1.25', 'pear $2.50']);
    await expect(page.getByText('Loaded 2 items after 2 attempts')).toBeVisible();
    await expect(page.getByRole('alert')).toBeEmpty();
  });
});
