import { expect, Page } from '@playwright/test';

// The lab's demo account. The password is test data, not a secret.
export const alice = { email: 'alice@example.com', password: 'swag-demo-pass', firstName: 'Alice' };

export async function signIn(page: Page, next = '/') {
  await page.goto(`/signin?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Email').fill(alice.email);
  await page.getByLabel('Password').fill(alice.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: `Sign out ${alice.firstName}` })).toBeVisible();
  // Wait for the page signing in lands on, so its API calls finish before the next step.
  if (next === '/') await expect(page.getByRole('status')).toContainText('Ends in');
}

export async function addToCart(page: Page, productName: string) {
  await page.goto('/catalog');
  await page.getByLabel('Search products').fill(productName);
  await page.getByRole('button', { name: 'Search' }).click();
  await page.getByRole('link', { name: productName }).click();
  await expect(page.getByRole('heading', { name: productName })).toBeVisible();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('status')).toContainText('Added');
}
