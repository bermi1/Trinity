import { test, expect } from '@playwright/test';
import { openAs } from './helpers.js';

// The main address is the public website; the office system signs in at /office.
const site = page => expect(page.getByRole('heading', { name: /We build the/ })).toBeVisible();
const office = async page => { await expect(page).toHaveURL(/\/office/); await expect(page.locator('#root input').first()).toBeVisible(); };

test('the main address shows the website and its footer leads staff to /office', async ({ page }) => {
  await page.goto('/'); await site(page);
  await page.getByRole('link', { name: 'Staff sign in' }).click();
  await office(page);
});

test('older staff links at the main address still open the office system', async ({ page }) => {
  for (const u of ['/?go=float', '/?code=abc', '/#error_code=otp_expired&type=recovery']) { await page.goto('about:blank'); await page.goto(u); await office(page); }
  expect(page.url()).toContain('#error_code');
});

test('an office tab opened at the old address stays in the office system when it reloads', async ({ page }) => {
  await page.goto('/'); await site(page);
  await page.evaluate(() => history.replaceState({ tm: 1, depth: 0 }, ''));
  await page.reload(); await office(page);
});

test('the app installed from the main address opens the office system', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { value: true }); });
  await page.goto('/'); await office(page);
});

test('someone already signed in goes straight to the system, still signed in; after signing out they see the website', async ({ page }) => {
  await openAs(page, 'ceo', 'dashboard');
  await page.goto('/'); await expect(page).toHaveURL(/\/office/);
  await expect(page.locator('input[type=password]')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tm360')).auth)).toBe(true);
  await page.goto('/website/'); await site(page);
  await page.evaluate(() => localStorage.setItem('tm360', JSON.stringify({ auth: false, role: 'ceo' })));
  await page.goto('/'); await site(page);
});

test('offline, /office opens the office system and the main address the website', async ({ page, context }) => {
  await page.goto('/office'); await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); await office(page);
  await page.goto('/'); await site(page);
  await context.setOffline(true);
  await page.goto('/office'); await office(page);
  await page.goto('/'); await expect(page).toHaveTitle(/Events, exhibitions and branding/);
});
