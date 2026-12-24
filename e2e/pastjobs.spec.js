import { test, expect } from '@playwright/test';
import { openAs, watchErrors, saved, fillModal } from './helpers';

const S = process.env.SHOTS;
test('the PA adds a past job with its PO, and stamps a job that did not happen', async ({ page }) => {
  test.setTimeout(30000);
  const errors = watchErrors(page);
  await openAs(page, 'pa', 'projects');
  await page.getByRole('button', { name: 'Add past job' }).click();
  if (S) { await page.waitForTimeout(500); await page.screenshot({ path: S + '/p1.png' }); }
  await fillModal(page, { Client: '+ New client' });
  await fillModal(page, { 'New client · company name': 'Azam Media', 'Job name': 'Branch opening', 'Date the job was done': '2026-01-15', 'PO number': '4500070001', 'PO date': '2026-01-10' });
  if (S) await page.screenshot({ path: S + '/p2.png' });
  await page.getByRole('button', { name: 'Save past job' }).click();
  await expect(page.getByText('Branch opening').first()).toBeAttached();
  const d = await saved(page);
  expect(d.projects[0]).toMatchObject({ flow: 'closed', st: 'done', past: true, po: { no: '4500070001' } });
  if (S) { await page.waitForTimeout(400); await page.screenshot({ path: S + '/p3.png' }); }
  await page.getByText('Branch opening').locator('visible=true').first().click();
  await page.getByRole('button', { name: 'This job did not happen' }).click();
  await page.getByRole('radio', { name: 'Went to another company' }).click();
  if (S) await page.screenshot({ path: S + '/p4.png' });
  await page.locator('.pm-manage').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Bring it back' })).toBeVisible();
  if (S) await page.screenshot({ path: S + '/p5.png', fullPage: true });
  expect(errors).toEqual([]);
});
