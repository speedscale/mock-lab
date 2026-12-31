import { test, expect } from '@playwright/test';

// Chaos rule "recs-hang": GET /recommendations stalls for 8 seconds, then the connection closes.
test.use({ extraHTTPHeaders: { 'X-Chaos-Scenario': 'recs-hang' } });

test('shopper still gets the items when recommendations hang', async ({ page }) => {
  await page.goto('/');

  await test.step('load the items while the side panel hangs', async () => {
    await page.getByRole('button', { name: 'Load items' }).click();
    await expect(page.getByRole('list', { name: 'Items' }).getByRole('listitem')).toHaveText(['apple $1.25', 'pear $2.50']);
    await expect(page.getByText('Recommendations are unavailable right now.')).toBeVisible();
  });
});
