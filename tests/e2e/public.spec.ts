import { expect, test, type Page } from '@playwright/test';

async function asGuest(page: Page) {
  await page.addInitScript(() => {
    if (!localStorage.getItem('college-cup-demo-session')) {
      localStorage.setItem('college-cup-demo-session', 'signed-out');
    }
  });
}

test('public pages do not overflow horizontally at target widths', async ({ page }) => {
  await asGuest(page);
  for (const viewport of [
    { width: 320, height: 800 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    for (const route of [
      '/competitions',
      '/highlights',
      '/competitions/demo-competition-sports-festival',
    ]) {
      await page.goto(route);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `${route} overflows at ${viewport.width}px`).toBe(false);
    }
  }
});

test('guest sees a sign-in entry on public pages and a dashboard link once signed in', async ({
  page,
}) => {
  await asGuest(page);
  await page.goto('/competitions');
  const signIn = page.getByRole('link', { name: 'Sign in', exact: true }).first();
  await expect(signIn).toBeVisible();
  await signIn.click();
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel('Email', { exact: true }).fill('student@example.invalid');
  await page.getByLabel('Password', { exact: true }).fill('collegecup-demo');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto('/competitions');
  await expect(page.getByRole('link', { name: 'Dashboard', exact: true }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in', exact: true })).toHaveCount(0);
});

test('guest on a phone browses events, a competition and a match, then a photo', async ({
  page,
}) => {
  await asGuest(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/colleges');

  // Sign-in stays reachable in the header without opening the menu.
  await expect(page.getByRole('link', { name: 'Sign in', exact: true }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Open menu' }).click();
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Competitions' })
    .click();
  await expect(page).toHaveURL(/\/competitions$/);

  await page.getByRole('link', { name: 'Demo Sports Festival' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Demo Sports Festival' })).toBeVisible();
  await page
    .getByRole('link', { name: / versus / })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('versus');

  await page.goto('/highlights');
  await page
    .getByRole('button', { name: /^View .* photo$/ })
    .first()
    .click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('img')).toBeVisible();
  await dialog.getByRole('button', { name: 'Next photo' }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('photo derivatives stay light enough for the first mobile load', async ({ page }) => {
  await asGuest(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const imageBytes: number[] = [];
  page.on('response', (response) => {
    if (!/\/images\/highlights\/.*\.webp$/.test(response.url())) return;
    const length = Number(response.headers()['content-length'] ?? 0);
    imageBytes.push(length);
  });
  await page.goto('/highlights');
  await page.locator('.highlight-tile img').first().scrollIntoViewIfNeeded();
  await page.waitForLoadState('networkidle');
  expect(imageBytes.length).toBeGreaterThan(0);
  for (const bytes of imageBytes) expect(bytes).toBeLessThan(250 * 1024);
});

test('events and highlights render in Chinese', async ({ page }) => {
  await asGuest(page);
  await page.goto('/competitions');
  await page.getByRole('button', { name: '切换到中文' }).click();
  await expect(page.getByRole('heading', { level: 2, name: '赛事' })).toBeVisible();
  await expect(page.getByRole('link', { name: '模拟体育节' })).toBeVisible();
  await page.goto('/highlights');
  await expect(page.getByRole('radio', { name: '篮球' })).toBeVisible();
});
