import { expect, test } from '@playwright/test';
test('navigates between foundation routes and switches language', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'COLLEGE CUP' })).toBeVisible();
  await page.getByRole('link', { name: 'Sign in', exact: true }).first().click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/events');
  await expect(page.getByRole('heading', { name: 'Events' })).toBeVisible();
  await page.getByRole('button', { name: '切换到中文' }).click();
  await expect(page.getByRole('heading', { name: '活动', exact: true })).toBeVisible();
});
test('all primary feature routes resolve', async ({ page }) => {
  for (const route of [
    '/rankings',
    '/colleges',
    '/home',
    '/login',
    '/register',
    '/onboarding',
    '/profile',
    '/my-impact',
    '/organizer',
    '/organizer/events/new',
    '/admin/events',
    '/admin',
    '/admin/standings',
    '/admin/moments',
    '/admin/users',
    '/dev/design-system',
  ]) {
    await page.goto(route);
    await expect(page.locator('body')).not.toContainText('404');
  }
});

test('campaign remains readable without horizontal overflow at target widths', async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'COLLEGE CUP' })).toBeVisible();
    await page.locator('#about').scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: 'MORE THAN A SCORE.' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow, `horizontal overflow at ${width}px`).toBe(false);
  }
});

test('electric title uses controlled charged motion and branching arcs', async ({ page }) => {
  await page.goto('/');
  const title = page.getByRole('heading', { name: 'COLLEGE CUP' });
  const before = await title.boundingBox();

  await title.hover();
  await expect(page.locator('.electric-title__arc--core').first()).toBeVisible();
  await expect(
    page.locator('.electric-title__arc--branch.electric-title__arc--core').first(),
  ).toBeVisible();
  await expect(title).toHaveClass(/is-charged/);
  await expect(title.locator('.campaign-title__text')).toHaveCSS(
    'animation-name',
    'charged-tension',
  );
  expect(await title.boundingBox()).toEqual(before);

  await page.mouse.move(0, 0);
  await expect(page.locator('.electric-title__arc--core')).toHaveCount(0, { timeout: 500 });
  await expect(title).not.toHaveClass(/is-charged/);
});

test('ambient crest energy pauses when the hero is offscreen', async ({ page }) => {
  await page.goto('/');
  const energy = page.locator('.campaign-hero__energy');
  await expect(energy).toHaveClass(/is-running/);
  await page.locator('#highlights').scrollIntoViewIfNeeded();
  await expect(energy).not.toHaveClass(/is-running/);
});

test('reduced motion preserves campaign content', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('heading', { name: 'COLLEGE CUP' }).hover();
  await page.waitForTimeout(200);
  await expect(page.locator('.electric-title__arc--core')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'COLLEGE CUP' })).not.toHaveClass(/is-charged/);
  await expect(page.locator('.campaign-hero__energy')).toHaveCSS('display', 'none');
  await page.locator('#highlights').scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading', { name: 'MOMENTS THAT STAY.' })).toBeVisible();
});
