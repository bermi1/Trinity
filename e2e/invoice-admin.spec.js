import { test, expect } from '@playwright/test';
import { openAs, btn } from './helpers';

test('invoice administrative cost: 0/10/15%, a custom percentage, or a fixed amount', async ({ page }) => {
  await openAs(page, 'finance', 'invoices');
  await btn(page, 'New invoice').click();
  const ed = page.getByRole('dialog');
  await ed.getByLabel('Item 1').fill('Stage and sound');
  await ed.getByLabel('Rate 1').fill('1000000');
  const adm = ed.locator('.fh-sum > div', { hasText: 'Administrative cost' });
  await expect(adm).toContainText('150,000'); // 15% by default
  await adm.getByRole('button', { name: 'Custom %' }).click();
  await adm.getByLabel('Administrative cost percent').fill('12.5');
  await expect(adm.locator('b')).toHaveText('125,000');
  await adm.getByRole('button', { name: 'Fixed amount' }).click();
  await adm.getByLabel('Administrative cost amount').fill('200000');
  await expect(adm.locator('b')).toHaveText('200,000');
  await adm.getByRole('button', { name: '10%' }).click();
  await expect(adm.locator('b')).toHaveText('100,000');
});
