import { expect, test } from '@playwright/test';

test('mock account signs in, survives reload, and signs out of protected routes', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('college-cup-demo-session')) {
      localStorage.setItem('college-cup-demo-session', 'signed-out');
    }
  });
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('student@example.invalid');
  await page.getByLabel('Password', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('check your credentials');
  await page.getByLabel('Password', { exact: true }).fill('collegecup-demo');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto('/profile');
  await expect(page.getByLabel('Display name')).toHaveValue('Demo Student');
  await page.reload();
  await expect(page.getByLabel('Display name')).toHaveValue('Demo Student');
  await page.goto('/admin/users');
  await expect(page).toHaveURL(/\/home$/);
  await page.goto('/profile');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/profile');
  await expect(page).toHaveURL(/\/login$/);
});

test('mock affiliation stays pending until an administrator reviews it', async ({ page }) => {
  await page.goto('/profile');
  await expect(page.getByText('Verified college · Shaw')).toBeVisible();
  await page.getByRole('button', { name: 'Choose a college' }).click();
  await page.getByRole('option', { name: 'Muse', exact: true }).click();
  await page.getByRole('button', { name: 'Request affiliation' }).click();
  await expect(page.getByText('Awaiting review · Muse')).toBeVisible();
  await expect(page.getByText('Verified college · Shaw')).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('link', { name: 'Sign in', exact: true }).first().click();
  await page.getByLabel('Email', { exact: true }).fill('admin@example.invalid');
  await page.getByLabel('Password', { exact: true }).fill('collegecup-demo');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.locator('a[href="/admin/users"]').click();
  await expect(page.getByRole('heading', { name: 'Demo Student' })).toBeVisible();
  await page.getByLabel('Reason for decision').fill('Reviewed simulated evidence');
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Decision saved.');
  await expect(page.getByRole('heading', { name: 'No pending requests' })).toBeVisible();
});
