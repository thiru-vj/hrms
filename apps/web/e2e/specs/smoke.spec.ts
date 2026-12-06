import { expect, test } from '@playwright/test';
import { PERSONAS, loginAs } from './helpers';

test.describe('smoke', () => {
  test('login page renders the demo personas', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveTitle(/Sign in/);
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Color theme' })).toBeVisible();
    for (const name of Object.values(PERSONAS)) {
      await expect(page.getByRole('button', { name })).toBeVisible();
    }
    await expect(page.getByText(/Demo data stays in your browser/)).toBeVisible();
  });

  test('root sends anonymous users to the login page', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();
  });

  test('workspace shell renders the landmarks and the active nav item', async ({ page }) => {
    await loginAs(page, 'admin');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Demo mode' })).toBeVisible();
  });

  test('theme choice persists across reloads', async ({ page }) => {
    await loginAs(page, 'staff');
    // The topbar theme switcher is a menu (the public pages keep the segmented control).
    await page.getByRole('banner').getByRole('button', { name: 'Theme', exact: true }).click();
    await page.getByRole('menuitemradio', { name: 'Dark theme' }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  });

  test('unknown routes show the 404 page', async ({ page }) => {
    const response = await page.goto('/does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  });
});
