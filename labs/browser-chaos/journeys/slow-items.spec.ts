import { test, expect } from '@playwright/test';

// Chaos rule "slow-items": GET /items takes 3 seconds longer than recorded.
test.use({ extraHTTPHeaders: { 'X-Chaos-Scenario': 'slow-items' } });

test('shopper is told when the item list is slow', async ({ page }) => {
  await page.goto('/');

  await test.step('load the items on a slow API', async () => {
    await page.getByRole('button', { name: 'Load items' }).click();
    await expect(page.getByText('The shop is slow right now. Still loading…')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Items' }).getByRole('listitem')).toHaveText(['apple $1.25', 'pear $2.50'], { timeout: 10_000 });
    await expect(page.getByText('The shop is slow right now. Still loading…')).toBeHidden();
  });
});
