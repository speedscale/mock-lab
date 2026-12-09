import { expect, test } from '@playwright/test';

import { addToCart, signIn } from './_support/account';

async function fillAddress(page: import('@playwright/test').Page) {
  await page.getByLabel('Street address').fill('500 Howard St');
  await page.getByLabel('City').fill('San Francisco');
  await page.getByLabel('ZIP code').fill('94105');
}

test('signed-in shopper buys a hoodie and sees it in their orders', async ({ page }) => {
  await test.step('sign in and fill the cart', async () => {
    await signIn(page);
    await addToCart(page, 'Kubernetes Hoodie');
    await page.getByRole('link', { name: 'View cart' }).click();
    await page.getByRole('button', { name: 'Check out' }).click();
  });

  let orderId = '';
  await test.step('place the order', async () => {
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await fillAddress(page);
    // $54.00, under the $75 free-shipping line so +$6.00, and +$4.32 tax
    await expect(page.getByTestId('order-total')).toHaveText('Order total $64.32');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByRole('heading', { name: 'Thanks for your order' })).toBeVisible();
    orderId = (await page.getByTestId('order-id').textContent()) ?? '';
    expect(orderId).toMatch(/^ORD-[0-9A-F]{8}$/);
  });

  await test.step('find it in the order history', async () => {
    await page.getByRole('link', { name: 'See all your orders' }).click();
    await expect(page.getByRole('table', { name: 'Orders' }).getByRole('row', { name: new RegExp(orderId) })).toContainText('1 × Kubernetes Hoodie');
  });
});

test('a declined card shows the processor\'s message', async ({ page }) => {
  await signIn(page);
  await addToCart(page, 'Cloud Native Sticker Pack');
  await page.goto('/checkout');
  await fillAddress(page);
  await page.getByLabel('Card').selectOption('tok_declined');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('alert')).toHaveText('Your card was declined.');
});
