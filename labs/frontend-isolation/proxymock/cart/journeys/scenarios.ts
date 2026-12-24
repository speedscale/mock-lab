// Runs one journey per row of a CSV file, and checks prices to the cent.
//
//   for (const s of scenarios('cart.csv')) {
//     test(s.title, s.details, async ({ page }) => {
//       await page.goto(`/product/${s.get('sku')}`);
//       if (!(await expectAvailable(s, page.getByRole('button', { name: 'Add to cart' })))) return;
//       await expectTotal(s, page.getByTestId('order-total'));
//     });
//   }
//
// The CSV sits beside this file and needs a Scenario column, whose values name
// the tests. This file needs only Playwright: edit it as you like.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, test, type Locator } from '@playwright/test';

const here = typeof __dirname === 'string' ? __dirname : moduleDir();

export interface Scenario {
  title: string;
  /** Marks the test with its scenario, for the report. */
  details: { annotation: { type: string; description: string }[] };
  /** A column's value. Throws when the file has no such column. */
  get(column: string): string;
  /** Whether the file has the column and the row has a value in it. */
  has(column: string): boolean;
}

/** The file's rows, one scenario each. */
export function scenarios(file: string): Scenario[] {
  const [header, ...rows] = parseCSV(readFileSync(path.resolve(here, file), 'utf8'));
  if (!header) throw new Error(`${file} is empty`);
  const columns = header.map(columnKey);
  const twice = columns.find((c, i) => c && columns.indexOf(c) !== i);
  if (twice) throw new Error(`${file} has the column ${header[columns.lastIndexOf(twice)]} twice`);
  if (!columns.includes('scenario')) throw new Error(`${file} needs a Scenario column that names each row`);
  const seen = new Set<string>();
  return rows.map((cells, i) => {
    if (cells.length > columns.length) throw new Error(`${file} row ${i + 2} has ${cells.length} values for ${columns.length} columns; put quotes around a value that has a comma`);
    const at = (column: string) => columns.indexOf(columnKey(column));
    const title = (cells[at('scenario')] ?? '').trim();
    if (!title) throw new Error(`${file} row ${i + 2} has no Scenario name`);
    if (seen.has(title)) throw new Error(`${file} has two scenarios named ${title}`);
    seen.add(title);
    const annotation = [{ type: 'speedscale:scenario', description: title }];
    const product = ['sku', 'productid', 'variantid'].find((c) => columns.includes(c) && cells[columns.indexOf(c)]?.trim());
    if (product) annotation.push({ type: 'speedscale:product', description: cells[columns.indexOf(product)].trim() });
    return {
      title,
      details: { annotation },
      get(column) {
        if (at(column) < 0) throw new Error(`${file} has no column ${column}; it has ${header.join(', ')}`);
        return (cells[at(column)] ?? '').trim();
      },
      has: (column) => at(column) >= 0 && (cells[at(column)] ?? '').trim() !== '',
    };
  });
}

/**
 * Checks that an element shows the scenario's total, to the cent: its
 * expected_total, else the one its unit_price, quantity, discount_pct,
 * shipping and tax add up to. A row with neither is not checked, and the
 * report says so.
 */
export async function expectTotal(s: Scenario, shown: Locator): Promise<void> {
  const want = expectedTotal(s);
  if (want === undefined) {
    record({ name: 'total', skipped: 'the scenario has no expected_total, and no unit_price and quantity to calculate it from' });
    return;
  }
  await expectMoney('total', shown, want);
}

/** Checks that an element shows the amount in a column, to the cent. */
export async function expectAmount(s: Scenario, column: string, shown: Locator): Promise<void> {
  if (!s.has(column)) {
    record({ name: column, skipped: `the scenario has no ${column}` });
    return;
  }
  await expectMoney(column, shown, cents(s.get(column)));
}

/**
 * Checks that a button is enabled or disabled, as the scenario's checkout
 * column says; enabled when it says nothing. Returns false when the button is
 * disabled as expected, so the journey can end there.
 */
export async function expectAvailable(s: Scenario, button: Locator, column = 'checkout'): Promise<boolean> {
  const want = s.has(column) ? s.get(column).toLowerCase() : 'enabled';
  if (want !== 'enabled' && want !== 'disabled') throw new Error(`${column} must be enabled or disabled, not ${want}`);
  // waits as a click would, so a renamed button fails as a lost element and
  // not as a wrong value
  const shown = () => button.waitFor({ timeout: 5000 });
  await check(column, want, async () => ((await button.isEnabled()) ? 'enabled' : 'disabled'), shown);
  return want === 'enabled';
}

/** The scenario's total in cents, or undefined when the row cannot say. */
export function expectedTotal(s: Scenario): number | undefined {
  if (s.has('expected_total')) return cents(s.get('expected_total'));
  if (!s.has('unit_price') || !s.has('quantity')) return undefined;
  const quantity = s.get('quantity');
  if (!/^\d+$/.test(quantity)) throw new Error(`quantity must be a whole number, not ${quantity}`);
  // the discount in hundredths of a percent, so 12.5% is exact too
  const off = s.has('discount_pct') ? decimal(s.get('discount_pct').replace(/%$/, ''), 2) : 0n;
  if (off < 0n || off > 10000n) throw new Error(`discount_pct must be from 0 to 100, not ${s.get('discount_pct')}`);
  const goods = decimal(money(s.get('unit_price')), 2) * BigInt(quantity) * (10000n - off);
  const discounted = (goods + 5000n) / 10000n; // half up
  return Number(discounted) + (s.has('shipping') ? cents(s.get('shipping')) : 0) + (s.has('tax') ? cents(s.get('tax')) : 0);
}

/** An amount as shown on a page or typed in a CSV, such as $1,234.50, in cents. */
export function cents(text: string): number {
  return Number(decimal(money(text), 2));
}

async function expectMoney(name: string, shown: Locator, want: number): Promise<void> {
  await check(name, dollars(want), async () => dollars(cents((await shown.innerText()).trim())), () => expect(shown).toBeVisible());
}

// check waits for the page to show want, and records what it showed.
async function check(name: string, want: string, read: () => Promise<string>, visible: () => Promise<void>): Promise<void> {
  let actual = '';
  try {
    await visible();
    await expect
      .poll(
        async () => {
          actual = await read().catch((e) => `unreadable: ${String(e.message).split('\n')[0]}`);
          return actual;
        },
        { message: `${name} should be ${want}`, timeout: 5000 },
      )
      .toBe(want);
  } finally {
    record({ name, expected: want, actual });
  }
}

function record(result: { name: string; expected?: string; actual?: string; skipped?: string }): void {
  test.info().annotations.push({ type: 'speedscale:check', description: JSON.stringify(result) });
}

function dollars(n: number): string {
  const digits = String(Math.abs(n)).padStart(3, '0');
  return `${n < 0 ? '-' : ''}${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

const AMOUNT = /[1-9]\d{0,2}(?:[.,' \u00a0\u202f]\d{3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?(?!\d)/g;

// money is the one amount in a text, without its currency and separators.
function money(text: string): string {
  const found = text.match(AMOUNT) ?? [];
  if (found.length !== 1) {
    // on one line, since what an element holds may span several
    const shown = text.replace(/\s+/g, ' ');
    throw new Error(found.length ? `"${shown}" has more than one number; check a smaller element` : `"${shown}" has no amount`);
  }
  const [, whole, decimals] = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(found[0])!;
  const minus = /[-\u2212]\s*[^\w\s]?\s*\d/.test(text) ? '-' : '';
  return minus + whole.replace(/\D/g, '') + (decimals ? '.' + decimals : '');
}

// decimal reads a number exactly, as a whole number of 10^-places.
function decimal(text: string, places: number): bigint {
  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text.trim());
  if (!m || (m[3] ?? '').length > places) throw new Error(`"${text}" is not a number with at most ${places} decimals`);
  const n = BigInt(m[2] + (m[3] ?? '').padEnd(places, '0'));
  return m[1] ? -n : n;
}

// moduleDir is this file's directory in a project of ES modules, which has no
// __dirname. A CommonJS project cannot parse import.meta, so it is read from
// a stack trace.
function moduleDir(): string {
  const at = /((?:file:|\/|[A-Za-z]:\\)[^()\n]*):\d+:\d+\)?$/m.exec(new Error().stack ?? '')?.[1];
  if (!at) throw new Error('cannot tell where the scenarios helper is');
  return path.dirname(at.startsWith('file:') ? fileURLToPath(at) : at);
}

const columnKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

// parseCSV reads quoted values, which may hold commas, quotes and new lines.
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  text = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') (cell += '"'), i++;
      else quoted = false;
    } else if (c === '"' && cell.trim() === '') (cell = ''), (quoted = true);
    else if (c === ',') row.push(cell), (cell = '');
    else if (c === '\n') row.push(cell), rows.push(row), (row = []), (cell = '');
    else cell += c;
  }
  if (quoted) throw new Error('a quoted value in the CSV is not closed');
  row.push(cell);
  rows.push(row);
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}
