import { expect, test } from '@playwright/test';
import { loginAs } from './helpers';

test.describe('demo login', () => {
  test('Staff: dashboard, 403 on an admin page, reload keeps the session, switch mode', async ({
    page,
  }) => {
    await loginAs(page, 'staff');

    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav.getByRole('link', { name: 'My leave' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Employees' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Audit logs' })).toHaveCount(0);

    // An admin URL opened directly shows the 403 screen (the URL stays).
    await page.goto('/audit-logs');
    await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
    await expect(page).toHaveURL(/\/audit-logs$/);

    // A reload restores the demo session from localStorage.
    await page.goto('/dashboard');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Account menu for Jordan Lee' })).toBeVisible();

    // Switch mode: confirm → signed out → login page; the workspace now requires a login.
    await page.getByRole('button', { name: 'Account menu for Jordan Lee' }).click();
    await page.getByRole('menuitem', { name: 'Switch mode' }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Sign out and switch' })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible();

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard$/);
  });

  test('after sign-in the user returns to ?next=', async ({ page }) => {
    await page.goto('/leave');
    await expect(page).toHaveURL(/\/login\?next=%2Fleave$/);
    await page.getByRole('button', { name: 'Sign in as Sam Patel (Manager)' }).click();
    await expect(page).toHaveURL(/\/leave$/);
  });
});
