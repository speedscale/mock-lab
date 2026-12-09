import { expect, test } from '@playwright/test';

test('shopper sees today\'s deal and picks on the home page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText(/Featured swag, 15% off today\s*Ends in \d+h \d+m/);
  await expect(page.getByRole('heading', { name: 'Picked for you' })).toBeVisible();
  await expect(page.locator('.grid .card')).toHaveCount(4);
});

test('shopper searches the catalog and pages through it', async ({ page }) => {
  await test.step('open the shop', async () => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Shop all swag' }).click();
    await expect(page.getByText('18 products')).toBeVisible();
    await expect(page.getByText('Page 1 of 3')).toBeVisible();
  });

  await test.step('page through the catalog', async () => {
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByText('Page 2 of 3')).toBeVisible();
    await expect(page.locator('.grid .card')).toHaveCount(8);
  });

  await test.step('search for hoodies', async () => {
    await page.getByLabel('Search products').fill('hoodie');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByText('2 products matching “hoodie”')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Kubernetes Hoodie' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'OpenTelemetry Zip Hoodie' })).toBeVisible();
  });

  await test.step('filter by category', async () => {
    await page.getByLabel('Search products').fill('');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByText('18 products')).toBeVisible();
    await page.getByLabel('Category').selectOption('drinkware');
    await expect(page.getByText('4 products')).toBeVisible();
  });
});
