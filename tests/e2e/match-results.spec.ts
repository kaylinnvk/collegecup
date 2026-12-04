import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, role: 'admin' | 'student') {
  await page.addInitScript(() => {
    if (!localStorage.getItem('college-cup-demo-session')) {
      localStorage.setItem('college-cup-demo-session', 'signed-out');
    }
  });
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(`${role}@example.invalid`);
  await page.getByLabel('Password', { exact: true }).fill('collegecup-demo');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(role === 'admin' ? /\/admin$/ : /\/home$/);
}

async function confirm(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true }).click();
}

test('administrator filters results, saves, publishes, corrects, and suspends the pinned release', async ({
  page,
}) => {
  await signIn(page, 'admin');
  await page.getByRole('link', { name: /Match results/ }).click();
  await expect(page.getByRole('row', { name: /demo-fixture/ })).toContainText('Fixture ineligible');
  await page.getByRole('button', { name: 'Sport', exact: true }).click();
  await page.getByRole('option', { name: 'Badminton', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'No fixtures match these filters' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Sport', exact: true }).click();
  await page.getByRole('option', { name: 'Basketball', exact: true }).click();
  await page.getByLabel('Search college names or fixture ID').fill('demo-fixture');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page
    .getByRole('row', { name: /demo-fixture/ })
    .getByRole('link')
    .click();
  await expect(page.getByRole('heading', { name: 'Score profiles' })).toBeVisible();
  await page.getByRole('link', { name: 'Manage fixtures', exact: true }).click();
  const fixture = page.getByRole('row', { name: /demo-fixture/ });
  await fixture.getByRole('button', { name: 'Mark live', exact: true }).click();
  await confirm(page);
  await expect(fixture).toContainText('Live');
  await fixture.getByRole('link', { name: 'Manage result' }).click();

  await page.getByLabel('Home score').fill('7');
  await page.getByLabel('Away score').fill('3');
  await page.getByRole('button', { name: 'Review provisional score' }).click();
  await expect(page.getByRole('dialog')).toContainText('7 – 3');
  await expect(page.getByText('Revision 1 saved.')).toHaveCount(0);
  await confirm(page);
  await expect(page.getByText('Revision 1 saved.')).toBeVisible();
  await expect(page.getByRole('row', { name: /1 · Current.*7 – 3/ })).toContainText('Provisional');

  await page.getByRole('link', { name: 'Manage fixtures', exact: true }).click();
  await fixture.getByRole('button', { name: 'Mark completed', exact: true }).click();
  await confirm(page);
  await expect(fixture).toContainText('Completed');
  await fixture.getByRole('link', { name: 'Manage result' }).click();
  await page.getByRole('button', { name: 'Publish final result' }).click();
  await expect(page.getByRole('dialog')).toContainText('7 – 3');
  await confirm(page);
  await expect(page.getByText('Revision 2 saved.')).toBeVisible();

  await page.getByRole('button', { name: 'Correct published result' }).click();
  await page.getByLabel('Home score').fill('8');
  await page.getByLabel('Correction reason').fill('Review confirmed a score of eight.');
  await page.getByRole('button', { name: 'Review correction' }).click();
  await expect(page.getByRole('dialog')).toContainText('7 – 3');
  await expect(page.getByRole('dialog')).toContainText('8 – 3');
  await confirm(page);
  await expect(page.getByText('Revision 3 saved.')).toBeVisible();
  await expect(page.getByRole('row', { name: /3 · Current.*8 – 3/ })).toContainText(
    'Review confirmed',
  );
  await expect(page.getByRole('row', { name: /^2 7 – 3/ })).toContainText('Published');

  const replacement = page.getByRole('heading', { name: 'Profile version 2' }).locator('..');
  await replacement.getByRole('button', { name: 'Activate profile' }).click();
  await confirm(page);
  await expect(replacement.getByRole('button', { name: 'Deactivate profile' })).toBeVisible();
  const pinned = page.getByRole('heading', { name: 'Profile version 1' }).locator('..');
  await expect(pinned).toContainText('Pinned to slot');
  await pinned.getByRole('button', { name: 'Suspend profile' }).click();
  await page.getByLabel('Suspension reason').fill('Simulation maintenance');
  await confirm(page);
  await expect(
    page.getByText('This slot uses a suspended profile. Existing revisions are still available.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Correct published result' })).toHaveCount(0);
  await expect(page.getByRole('row', { name: /3 · Current.*8 – 3/ })).toBeVisible();
  await page.getByRole('link', { name: 'Back to match results' }).click();
  await expect(page.getByRole('row', { name: /demo-fixture/ })).toContainText('8 – 3');
});

test('student cannot open either result route or reach administrative controls', async ({
  page,
}) => {
  await signIn(page, 'student');
  for (const path of ['/admin/results', '/admin/results/demo-match-1']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.getByRole('button', { name: 'Publish final result' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Match results/ })).toHaveCount(0);
  }
});
