import { test, expect } from '@playwright/test';

// Chaos rule "null-price": GET /items answers 200, with the first item's price set to null.
test.use({ extraHTTPHeaders: { 'X-Chaos-Scenario': 'null-price' } });

test('shopper sees "Price unavailable" for an item with no price', async ({ page }) => {
  await page.goto('/');

  await test.step('load an item list with a missing price', async () => {
    await page.getByRole('button', { name: 'Load items' }).click();
    await expect(page.getByRole('list', { name: 'Items' }).getByRole('listitem')).toHaveText(['apple Price unavailable', 'pear $2.50']);
  });
});
