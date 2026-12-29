import { expect, test } from '@playwright/test';

for (const [scenario, port, color, expected] of [
  ['browser mock only', 3011, 'blue', 'HTTP 503'],
  ['recorded server response', 3012, 'blue', '7'],
  ['unrecorded item', 3012, 'red', 'HTTP 404'],
] as const) {
  test(scenario, async ({ page }) => {
    const requests: string[] = [];
    await page.route('http://127.0.0.1:3011/stock/*', async route => {
      requests.push(route.request().url());
      await route.fulfill({ json: { available: 99 }, headers: { 'Access-Control-Allow-Origin': '*' } });
    });

    await page.goto(`http://127.0.0.1:${port}/${color}`);
    await expect(page.locator('#browser')).toHaveText('99');
    await expect(page.locator('#server')).toHaveText(expected);
    expect(requests).toEqual([`http://127.0.0.1:3011/stock/${color}`]);
  });
}
