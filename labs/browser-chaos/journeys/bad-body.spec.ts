import { test, expect } from '@playwright/test';

// Chaos rule "bad-body": GET /items answers 200 with a body that is not valid JSON.
test.use({ extraHTTPHeaders: { 'X-Chaos-Scenario': 'bad-body' } });

test('shopper sees a readable error when the item list is garbled', async ({ page }) => {
  await page.goto('/');

  await test.step('load a garbled item list', async () => {
    await page.getByRole('button', { name: 'Load items' }).click();
    await expect(page.getByRole('alert')).toHaveText("The shop sent a response we couldn't read.");
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
});
