import { expect, test } from '@playwright/test';

const headed = process.env.PERIMETER_HEADED === '1';
const outage = process.env.PERIMETER_SCENARIO === 'outage';

test.use({
  headless: !headed,
  launchOptions: { slowMo: headed ? 450 : 0 },
});

test(outage ? 'blocks checkout when delivery is unavailable' : 'reviews an order using three services', async ({ page }) => {
  await test.step('Open order preview', async () => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Order preview' })).toBeVisible();
  });

  await test.step('Review order', async () => {
    await page.getByRole('button', { name: 'Review order' }).click();
    await expect(page.getByTestId('inventory')).toHaveText('24 in stock');
    await expect(page.getByTestId('pricing')).toHaveText('$129.00');
  });

  await test.step('Check delivery and checkout', async () => {
    const checkout = page.getByRole('button', { name: 'Continue to checkout' });
    if (outage) {
      await expect(page.getByTestId('delivery')).toHaveText('Delivery unavailable');
      await expect(checkout).toBeDisabled();
      await expect(page.getByRole('status')).toHaveText('Checkout is paused. Try reviewing your order again.');
    } else {
      await expect(page.getByTestId('delivery')).toHaveText('2 business days');
      await expect(checkout).toBeEnabled();
      await expect(page.getByRole('status')).toHaveText('Your order is ready for checkout.');
    }
  });

  if (process.env.PERIMETER_SCREENSHOT) {
    await page.screenshot({ path: process.env.PERIMETER_SCREENSHOT, fullPage: true });
  }
  if (headed) await page.waitForTimeout(4000);
});
