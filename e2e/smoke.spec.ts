import { expect, test, type Locator, type Page } from '@playwright/test';
import { randomInt } from 'node:crypto';
import { gstinCheckCharacter } from '@procurement/shared';

// The happy path of the whole app, as the demo users would do it:
// purchase officer adds a vendor and an item → requester raises a requisition above the
// finance limit → R&D manager and finance approve it → purchase officer raises the order →
// the dashboard counts it as open.

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function randomLetters(count: number): string {
  return Array.from({ length: count }, () => LETTERS[randomInt(LETTERS.length)]).join('');
}

/** Codes, names and a valid GSTIN (state 27) that differ on every run. */
function newRun() {
  const id = `${Date.now().toString(36).toUpperCase().slice(-4)}${randomLetters(2)}`;
  const first14 = `27${randomLetters(5)}${String(randomInt(10_000)).padStart(4, '0')}P1Z`;
  return {
    vendorCode: `E2E-V-${id}`,
    vendorName: `Nilgiri Essential Oils ${id}`,
    gstin: `${first14}${gstinCheckCharacter(first14)}`,
    itemCode: `E2E-I-${id}`,
    itemName: `Rosehip seed oil ${id}`,
  };
}

function isoDateInDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(date.getFullYear())}-${month}-${day}`;
}

/** Picks the option whose text contains `text`, whatever else the label says. */
async function selectOptionContaining(select: Locator, text: string): Promise<void> {
  const value = await select.locator('option', { hasText: text }).first().getAttribute('value');
  expect(value, `option containing "${text}"`).toBeTruthy();
  await select.selectOption(value ?? '');
}

async function actAs(page: Page, name: string): Promise<void> {
  await page.goto('/');
  await selectOptionContaining(page.getByLabel('Acting as'), name);
  await expect(page.getByLabel('Acting as').locator('option:checked')).toContainText(name);
}

async function openPurchaseOrderCount(page: Page): Promise<number> {
  await page.goto('/');
  const tile = page.getByRole('heading', { name: 'Open purchase orders', exact: true });
  const value = tile.locator('xpath=following-sibling::p[1]');
  await expect(value).toHaveText(/^\d+$/);
  return Number(await value.textContent());
}

/** The number in the page title, once the saved document has loaded. */
async function documentNumber(page: Page, pattern: RegExp): Promise<string> {
  const title = page.getByRole('heading', { level: 1 });
  await expect(title).toHaveText(pattern);
  return (await title.textContent()) ?? '';
}

async function approveAs(page: Page, name: string, requisitionUrl: string): Promise<void> {
  await actAs(page, name);
  await page.goto(requisitionUrl);
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(dialog).toBeHidden();
}

test('vendor and item → requisition → two approvals → purchase order → dashboard', async ({
  page,
}) => {
  const run = newRun();
  await actAs(page, 'Vikram Singh');
  const openBefore = await openPurchaseOrderCount(page);

  await test.step('purchase officer adds a vendor', async () => {
    await page.goto('/vendors/new');
    await page.getByLabel('Vendor code').fill(run.vendorCode);
    await page.getByLabel('GSTIN').fill(run.gstin);
    await page.getByLabel('Vendor name').fill(run.vendorName);
    await page.getByLabel('Contact person').fill('Lakshmi Menon');
    await page.getByLabel('Email').fill('lakshmi.menon@example.com');
    await page.getByLabel('Phone').fill('+91 98765 40000');
    await page.getByLabel('Address').fill('Mettupalayam Road, Coimbatore');
    await page.getByRole('button', { name: 'Add vendor' }).click();
    await expect(page.getByText(`Vendor ${run.vendorCode} added`)).toBeVisible();
  });

  await test.step('purchase officer adds an item', async () => {
    await page.goto('/items/new');
    await page.getByLabel('Item code').fill(run.itemCode);
    await page.getByLabel('Item name').fill(run.itemName);
    await page.getByLabel('Estimated unit price (₹)').fill('1500');
    await page.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByText(`Item ${run.itemCode} added`)).toBeVisible();
  });

  let requisitionUrl = '';
  let requisitionNumber = '';
  await test.step('requester raises and submits a requisition above the finance limit', async () => {
    await actAs(page, 'Priya Sharma');
    await page.goto('/requisitions/new');
    await page.getByLabel('Required by').fill(isoDateInDays(14));
    await selectOptionContaining(page.getByLabel('Preferred vendor (optional)'), run.vendorCode);
    await page.getByLabel('Justification').fill('Rosehip oil for the new night serum pilot batch');
    await selectOptionContaining(page.getByLabel('Item, line 1'), run.itemName);
    await page.getByLabel('Quantity, line 1').fill('40');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await page.waitForURL(/\/requisitions\/[0-9a-f-]{36}$/);
    requisitionUrl = new URL(page.url()).pathname;
    requisitionNumber = await documentNumber(page, /^PR-\d{4}-\d{4}$/);

    await page.getByRole('button', { name: 'Submit for approval' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByText(`${requisitionNumber} submitted for approval`)).toBeVisible();
  });

  await test.step('R&D manager, then finance, approve it', async () => {
    await approveAs(page, 'Kavita Rao', requisitionUrl);
    await expect(
      page.getByRole('status').filter({ hasText: 'Waiting for finance approval' }),
    ).toBeVisible();
    await approveAs(page, 'Neha Gupta', requisitionUrl);
    await expect(
      page.getByRole('status').filter({ hasText: `${requisitionNumber} approved` }),
    ).toBeVisible();
  });

  let orderNumber = '';
  await test.step('purchase officer raises the purchase order', async () => {
    await actAs(page, 'Vikram Singh');
    await page.goto(requisitionUrl);
    await page.getByRole('link', { name: 'Create purchase order' }).click();
    await expect(page.getByLabel('Vendor').locator('option:checked')).toContainText(run.vendorCode);
    await page.getByLabel('Expected delivery (optional)').fill(isoDateInDays(10));
    await page.getByRole('button', { name: 'Raise purchase order' }).click();
    await page.waitForURL(/\/purchase-orders\/[0-9a-f-]{36}$/);
    orderNumber = await documentNumber(page, /^PO-\d{4}-\d{4}$/);
    await expect(page.getByText(`${orderNumber} raised and sent to`)).toBeVisible();
  });

  await test.step('the dashboard counts the new open order', async () => {
    expect(await openPurchaseOrderCount(page)).toBe(openBefore + 1);
  });
});
