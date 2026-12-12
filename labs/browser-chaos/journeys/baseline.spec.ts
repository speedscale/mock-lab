import { test, expect } from '@playwright/test';

// No chaos rule matches this scenario, so every call gets its recorded answer.
test.use({ extraHTTPHeaders: { 'X-Chaos-Scenario': 'none' } });

test('shopper loads the items and recommendations', async ({ page }) => {
  await page.goto('/');

  await test.step('load the items', async () => {
    await page.getByRole('button', { name: 'Load items' }).click();
    await expect(page.getByRole('list', { name: 'Items' }).getByRole('listitem')).toHaveText(['apple $1.25', 'pear $2.50']);
    await expect(page.getByText('Loaded 2 items', { exact: true })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Recommendations' }).getByRole('listitem')).toHaveText(['plum']);
  });
});
