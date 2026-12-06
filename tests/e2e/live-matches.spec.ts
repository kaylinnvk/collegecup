import { expect, test } from '@playwright/test';

test('historical matches remain visible when no live or upcoming match is available', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('college-cup-demo-session', 'student');
    localStorage.setItem('college-cup-dashboard-theme', 'light');
  });
  await page.goto('/home/matches');

  await expect(page.getByText('No matches match these filters.')).toHaveCount(0);
  await expect(page.getByText('No live matches right now')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Awaiting results/i })).toBeVisible();
  await expect(page.locator('.broadcast-match-card')).toHaveCount(3);

  const overflow = await page.evaluate(
    () => document.querySelector('.live-matches')!.scrollWidth > document.querySelector('.live-matches')!.clientWidth,
  );
  expect(overflow).toBe(false);
});
