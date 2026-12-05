import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export const PERSONAS = {
  admin: 'Sign in as Alex Morgan (Admin)',
  manager: 'Sign in as Sam Patel (Manager)',
  staff: 'Sign in as Jordan Lee (Staff)',
} as const;

/** Demo sign-in through the persona card; lands on the dashboard. */
export async function loginAs(page: Page, persona: keyof typeof PERSONAS): Promise<void> {
  await page.goto('/login');
  await page.getByRole('button', { name: PERSONAS[persona] }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible();
}
