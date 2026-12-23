import { expect, test } from '@playwright/test';

import { expectAvailable, expectTotal, scenarios } from './scenarios';

// One test per row of cart.csv. Add a row to test another product.
for (const s of scenarios('cart.csv')) {
  test(s.title, s.details, async ({ page }) => {
    const addToCart = page.getByRole('button', { name: `Add ${s.get('product')} to cart` });

    await test.step('find the product in its category', async () => {
      await page.goto('/catalog');
      await page.getByLabel('Category').selectOption({ label: s.get('category') });
      await expect(page.getByRole('link', { name: s.get('product') })).toBeVisible();
    });

    if (!(await expectAvailable(s, addToCart))) return;

    await test.step('add it to the cart', async () => {
      await addToCart.click();
      await page.getByRole('link', { name: /^Cart/ }).click();
      await page.getByLabel(`Quantity of ${s.get('product')}`).fill(s.get('quantity'));
    });

    await expectTotal(s, page.getByTestId('cart-total'));
  });
}
