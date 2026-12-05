import { expect, test } from '@playwright/test';

test('administrator creates an edition with two sports, schedules a fixture, and publishes both', async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('college-cup-demo-session')) {
      localStorage.setItem('college-cup-demo-session', 'signed-out');
    }
  });
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('admin@example.invalid');
  await page.getByLabel('Password', { exact: true }).fill('collegecup-demo');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('link', { name: /Competition management/ }).click();
  await page.getByRole('link', { name: 'Competitions', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Demo Sports Festival' })).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: 'New competition' }).click();
  await page.getByRole('button', { name: 'Competition series', exact: true }).click();
  await page.getByRole('option', { name: 'Demo Sports Festival', exact: true }).click();
  await page.getByLabel('Edition key').fill('mock-browser-edition');
  await page.getByLabel('Title · English').fill('Browser Test Cup');
  await page.getByLabel('Title · Chinese').fill('浏览器测试杯');
  await page.getByRole('button', { name: 'Add sport or division' }).click();
  await page.getByRole('button', { name: 'Add sport or division' }).click();
  await page.getByRole('button', { name: 'Sport for slot 2' }).click();
  await page.getByRole('option', { name: 'Badminton', exact: true }).click();
  await page.getByRole('button', { name: 'Save competition' }).click();
  const edition = page.getByRole('row', { name: /Browser Test Cup/ });
  await expect(edition).toContainText('Draft');
  await edition.getByRole('link', { name: 'Fixtures' }).click();
  await page.getByRole('button', { name: 'New fixture' }).click();
  await page.getByLabel('Fixture key').fill('browser-test-fixture');
  await page.getByRole('button', { name: 'Home college' }).click();
  await page.getByRole('option', { name: 'Shaw', exact: true }).click();
  await page.getByRole('button', { name: 'Away college' }).click();
  await expect(page.getByRole('option', { name: 'Shaw', exact: true })).toHaveCount(0);
  await page.getByRole('option', { name: 'Muse', exact: true }).click();
  await page.getByLabel('Scheduled time (campus time)', { exact: true }).fill('2026-12-02T14:00');
  await page.getByRole('button', { name: 'Save fixture' }).click();
  await expect(page.getByRole('row', { name: /browser-test-fixture/ })).toContainText('Draft');
  await page.getByRole('link', { name: 'Competition management', exact: true }).click();
  await edition.getByRole('button', { name: 'Publish', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
  await expect(edition).toContainText('Published');
  await edition.getByRole('link', { name: 'Fixtures' }).click();
  const match = page.getByRole('row', { name: /browser-test-fixture/ });
  await match.getByRole('button', { name: 'Publish', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click();
  await expect(match).toContainText('Published');
  await page.getByRole('link', { name: 'Competition management', exact: true }).click();
  await page.getByRole('link', { name: 'Competitions', exact: true }).click();
  await page.getByRole('link', { name: 'Browser Test Cup', exact: true }).click();
  await expect(page.getByRole('radio', { name: /Badminton/ })).toBeVisible();
  await page.getByRole('link', { name: /Shaw.*Muse/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Shaw versus Muse');
});

test('guest can browse published sports on mobile while student admin routes are guarded', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (!localStorage.getItem('college-cup-demo-session')) {
      localStorage.setItem('college-cup-demo-session', 'signed-out');
    }
  });
  await page.goto('/competitions');
  await expect(page.getByRole('link', { name: 'Demo Sports Festival' })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
  await page.goto('/admin/competitions');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Email', { exact: true }).fill('student@example.invalid');
  await page.getByLabel('Password', { exact: true }).fill('collegecup-demo');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto('/admin/matches');
  await expect(page).toHaveURL(/\/home$/);
});
