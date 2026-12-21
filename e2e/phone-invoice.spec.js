import { test, expect } from '@playwright/test';
import fs from 'fs';
import { openAs } from './helpers';

// On a phone, one tap on an invoice downloads a real PDF file named by its TMS number and client.
test('phone: Download PDF saves the invoice in one tap', async ({ page }) => {
  await openAs(page, 'finance', 'invoices');
  const row = page.locator('[data-invoice]').first();
  await row.locator('.fh-inv-row').click();
  const dl = row.locator('[data-download]');
  await expect(dl).toBeVisible();
  const [f] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), dl.click()]);
  expect(f.suggestedFilename()).toMatch(/^[A-Z]+-?\d+ .+\.pdf$/);
  const p = await f.path();
  const buf = fs.readFileSync(p);
  expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(buf.length).toBeGreaterThan(20000);
  if (process.env.SAVE_PDF) fs.copyFileSync(p, process.env.SAVE_PDF);
  await expect(page.getByText(/Downloaded · /).last()).toBeVisible();
});
