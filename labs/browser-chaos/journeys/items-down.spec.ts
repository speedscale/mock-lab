import { test, expect } from '@playwright/test';

// Chaos rule "items-down": every attempt at GET /items answers 503.
test.use({ extraHTTPHeaders: { 'X-Chaos-Scenario': 'items-down' } });

test('shopper sees an error and a way to retry when the items are down', async ({ page }) => {
  await page.goto('/');

  await test.step('load the items while the API is down', async () => {
    await page.getByRole('button', { name: 'Load items' }).click();
    await expect(page.getByRole('alert')).toHaveText("We couldn't load the items (status 503).");
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Items' }).getByRole('listitem')).toHaveCount(0);
  });

  await test.step('the side panel still loads', async () => {
    await expect(page.getByRole('list', { name: 'Recommendations' }).getByRole('listitem')).toHaveText(['plum']);
  });
});
