import { expect, test } from '@playwright/test';

import { addToCart } from './_support/account';

test('shopper checks delivery and adds a mug to the cart', async ({ page }) => {
  await test.step('open the product', async () => {
    await addToCart(page, 'etcd Consensus Mug');
    await expect(page.getByTestId('price')).toHaveText('$16.00');
  });

  await test.step('estimate delivery to another ZIP', async () => {
    await page.getByLabel('ZIP code').fill('10001');
    await expect(page.getByTestId('arrives-by')).toHaveText(/Arrives by \w{3}, \w{3} \d{1,2}/);
  });

  await test.step('review the cart total', async () => {
    await page.getByRole('link', { name: 'View cart' }).click();
    await expect(page.getByRole('heading', { name: 'Your cart' })).toBeVisible();
    // $16.00 + $6.00 shipping + $1.28 tax
    await expect(page.getByTestId('cart-total')).toHaveText('Total $23.28');
  });
});
