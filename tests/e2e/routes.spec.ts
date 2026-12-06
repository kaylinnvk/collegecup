import { expect, test } from '@playwright/test';
test('navigates between foundation routes and switches language', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('college-cup-demo-session')) {
      localStorage.setItem('college-cup-demo-session', 'signed-out');
    }
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'COLLEGE CUP' })).toBeVisible();
  await page.getByRole('link', { name: 'Sign in', exact: true }).first().click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/competitions');
  await expect(page.getByRole('heading', { name: 'Events' })).toBeVisible();
  await page.getByRole('button', { name: '切换到中文' }).click();
  await expect(page.getByRole('heading', { name: '活动', exact: true })).toBeVisible();
});

test('Chinese locale preserves Latin brand and score font roles', async ({ page }) => {
  await page.goto('/');
  const title = page.getByRole('heading', { name: 'COLLEGE CUP' });
  const brand = page.locator('.brand strong');
  const titleFontBefore = await title.evaluate((element) => getComputedStyle(element).fontFamily);
  const brandFontBefore = await brand.evaluate((element) => getComputedStyle(element).fontFamily);

  await page.getByRole('button', { name: '切换到中文' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh');
  await page.evaluate(() => document.fonts.ready);
  await expect(title).toBeVisible();
  await expect(brand).toContainText('College Cup');
  const titleFontAfter = await title.evaluate((element) => getComputedStyle(element).fontFamily);
  const brandFontAfter = await brand.evaluate((element) => getComputedStyle(element).fontFamily);
  expect(titleFontAfter).toBe(titleFontBefore);
  expect(brandFontAfter).toBe(brandFontBefore);
  expect(await page.evaluate(() => document.fonts.check('900 16px "Noto Sans SC"', '书院杯'))).toBe(
    true,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  await page.goto('/home');
  const scoreFont = await page
    .locator('.animated-score')
    .first()
    .evaluate((element) => {
      return getComputedStyle(element).fontFamily;
    });
  expect(scoreFont).toContain('Teko');
});
test('all primary feature routes resolve', async ({ page }) => {
  for (const route of [
    '/competitions',
    '/highlights',
    '/standings',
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
  for (const viewport of [
    { width: 320, height: 844 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'COLLEGE CUP' })).toBeVisible();
    await page.locator('#about').scrollIntoViewIfNeeded();
    await expect(page.getByRole('heading', { name: 'MORE THAN A SCORE.' })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow, `horizontal overflow at ${viewport.width}px`).toBe(false);
  }
});

test('landing highlights turn as a ring of recent events without page overflow', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const front = () =>
    page.evaluate(
      () => document.querySelector('.highlight-ring [data-position="front"] h3')?.textContent,
    );

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const ring = page.getByRole('region', { name: 'Recent events' });
  await ring.scrollIntoViewIfNeeded();
  await expect.poll(front).toBe('2026 College Basketball League');
  // Side events are clicked on their visible outer edge; the front card covers the rest.
  await ring
    .getByRole('button', { name: 'Next event: 2026 Illumi Run' })
    .click({ position: { x: 320, y: 200 } });
  await expect.poll(front).toBe('2026 Illumi Run');
  // Turning back from the first event wraps around to the last one.
  for (let turn = 0; turn < 2; turn += 1) {
    await ring.getByRole('button', { name: /^Previous event:/ }).click({ position: { x: 30, y: 200 } });
    await page.waitForTimeout(800);
  }
  await expect.poll(front).toBe('2026 Swimming Gala');
  // Each event keeps its own photo arrows.
  await expect(ring.getByRole('button', { name: 'Next photo' }).first()).toBeVisible();

  // Autoplay turns the ring once the pointer and focus leave it.
  await page.mouse.move(0, 0);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect.poll(front, { timeout: 10_000 }).toBe('2026 College Basketball League');

  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});

test('electric title uses controlled charged motion and bounded decorative arcs', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForTimeout(2300);
  const title = page.getByRole('heading', { name: 'COLLEGE CUP' });
  await title.hover();
  const arcBounds = await page.locator('.electric-title__arcs').evaluate((arcs) => {
    const text = arcs.parentElement;
    if (!text) throw new Error('Electric arcs must be inside the title text');
    const arcRect = arcs.getBoundingClientRect();
    const textRect = text.getBoundingClientRect();
    return {
      arcLeft: arcRect.left,
      arcRight: arcRect.right,
      textLeft: textRect.left,
      textRight: textRect.right,
    };
  });
  expect(arcBounds.arcLeft).toBeGreaterThanOrEqual(arcBounds.textLeft - 1);
  expect(arcBounds.arcRight).toBeLessThanOrEqual(arcBounds.textRight + 1);
  await expect(page.locator('.electric-title__arc--core').first()).toBeVisible();
  await expect(
    page.locator('.electric-title__arc--branch.electric-title__arc--core').first(),
  ).toBeVisible();
  await expect(title).toHaveClass(/is-charged/);
  await expect(title.locator('.campaign-title__text')).toHaveCSS(
    'animation-name',
    'charged-tension',
  );
  const titleBounds = await title.boundingBox();
  const viewport = page.viewportSize();
  expect(titleBounds).not.toBeNull();
  expect(titleBounds?.x).toBeGreaterThanOrEqual(0);
  expect(titleBounds && viewport && titleBounds.x + titleBounds.width).toBeLessThanOrEqual(
    viewport?.width ?? 0,
  );

  await page.mouse.move(0, 0);
  await expect(page.locator('.electric-title__arc--core')).toHaveCount(0, { timeout: 500 });
  await expect(title).not.toHaveClass(/is-charged/);
});

test('guardian lightning reveals a silhouette and pauses when the hero is offscreen', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForTimeout(2300);
  const background = page.locator('.hero-background');
  await expect(background).toHaveClass(/is-running/);
  await expect(background).toHaveClass(/is-striking/, { timeout: 8000 });
  const activeSide = await background.getAttribute('data-strike');
  if (activeSide !== 'dragon' && activeSide !== 'phoenix') {
    throw new Error('A lightning strike must identify its active guardian');
  }
  await expect(
    background.locator(`.hero-guardian--${activeSide} .hero-guardian__bolt--core`),
  ).toHaveAttribute('d', /^M /);
  const activeGuardian = background.locator(`.hero-guardian--${activeSide}`);
  await expect(activeGuardian.locator('.hero-guardian__surface')).toHaveCSS(
    'animation-name',
    'hero-surface-reveal',
  );
  await expect(activeGuardian.locator('.hero-guardian__rim--core')).toHaveCSS(
    'animation-name',
    'hero-rim-reveal',
  );
  await page.locator('#highlights').scrollIntoViewIfNeeded();
  await expect(background).not.toHaveClass(/is-running/);
  await expect(background).not.toHaveClass(/is-striking/);
});

test('shared cursor illumination remains projected onto both guardian silhouettes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.waitForTimeout(2300);
  await expect(page.locator('.hero-background')).toHaveClass(/is-running/);
  await page.mouse.move(1020, 360);
  await page.waitForTimeout(250);

  const alignment = await page.evaluate(() => {
    const pointFor = {
      dragon: { x: 300, y: 234 },
      phoenix: { x: 1300, y: 430 },
    } as const;
    const applyMatrix = (matrix: DOMMatrix, point: { x: number; y: number }) => ({
      x: matrix.a * point.x + matrix.c * point.y + matrix.e,
      y: matrix.b * point.x + matrix.d * point.y + matrix.f,
    });
    const compare = (side: 'dragon' | 'phoenix', index: number) => {
      const guardian = document.querySelector<SVGSVGElement>(
        `.hero-guardian--${side} .hero-guardian__svg`,
      );
      const lightGroup = document.querySelectorAll<SVGGElement>('#hero-global-guardian-mask g')[
        index
      ];
      const light = document.querySelector<SVGSVGElement>('.hero-global-light');
      const point = pointFor[side];
      const transform = lightGroup?.getAttribute('transform');
      if (!guardian || !lightGroup || !light || !transform?.startsWith('matrix(')) {
        throw new Error(`Missing ${side} shared-light projection`);
      }
      const values = transform.slice(7, -1).trim().split(/[ ,]+/).map(Number);
      if (values.length !== 6 || values.some(Number.isNaN)) {
        throw new Error(`Invalid ${side} shared-light transform`);
      }
      const guardianPoint = applyMatrix(guardian.getScreenCTM()!, point);
      const projected = {
        x: values[0]! * point.x + values[2]! * point.y + values[4]!,
        y: values[1]! * point.x + values[3]! * point.y + values[5]!,
      };
      const lightBounds = light.getBoundingClientRect();
      const lightPoint = {
        x: lightBounds.left + (projected.x / 1000) * lightBounds.width,
        y: lightBounds.top + (projected.y / 1000) * lightBounds.height,
      };
      return {
        x: Math.abs(lightPoint.x - guardianPoint.x),
        y: Math.abs(lightPoint.y - guardianPoint.y),
      };
    };

    return { dragon: compare('dragon', 0), phoenix: compare('phoenix', 1) };
  });

  expect(alignment.dragon.x).toBeLessThan(3);
  expect(alignment.dragon.y).toBeLessThan(3);
  expect(alignment.phoenix.x).toBeLessThan(3);
  expect(alignment.phoenix.y).toBeLessThan(3);
});

test('reduced motion preserves campaign content', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('heading', { name: 'COLLEGE CUP' }).hover();
  await page.waitForTimeout(200);
  await expect(page.locator('.electric-title__arc--core')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'COLLEGE CUP' })).not.toHaveClass(/is-charged/);
  await expect(page.locator('.hero-background')).not.toHaveClass(/is-running|is-striking/);
  await page.locator('#highlights').scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading', { name: 'MOMENTS THAT STAY.' })).toBeVisible();
});

test('domain-card graphics stay clipped behind readable content in both locales', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/dev/design-system');

  const featured = page.locator('.college-identity-card');
  const match = page.locator('.match-card').first();
  const responsiveMatch = page.locator('.ds-responsive-preview .match-card');

  await expect(featured.locator('.domain-card__background')).toBeVisible();
  await expect(match.locator('.match-card__sport-icon svg')).toBeVisible();
  await expect(responsiveMatch.locator('.match-card__sport-icon svg')).toBeVisible();

  const initial = await page.evaluate(() => {
    const card = document.querySelector<HTMLElement>('.college-identity-card');
    const logo = card?.querySelector<HTMLElement>('.college-identity-card__logo');
    const background = card?.querySelector<HTMLElement>('.domain-card__background');
    const points = card?.querySelector<HTMLElement>('.college-identity-card__points');
    const announcementCard = document.querySelector<HTMLElement>('.announcement-card');
    const heading = announcementCard?.querySelector<HTMLElement>('h3');
    const action = announcementCard?.querySelector<HTMLElement>('.announcement-card__action');
    const firstRow = document.querySelector<HTMLElement>('.standings-list li:first-child');
    const rowPoints = firstRow?.querySelector<HTMLElement>('.standings-list__points');
    if (
      !card ||
      !logo ||
      !background ||
      !points ||
      !announcementCard ||
      !heading ||
      !action ||
      !firstRow ||
      !rowPoints
    ) {
      throw new Error('Domain showcase is missing a required visual element');
    }
    const announcementRect = announcementCard.getBoundingClientRect();
    const headingRect = heading.getBoundingClientRect();
    const actionRect = action.getBoundingClientRect();
    const firstRowRect = firstRow.getBoundingClientRect();
    const rowPointsRect = rowPoints.getBoundingClientRect();
    return {
      graphicAngle: getComputedStyle(card).getPropertyValue('--sports-graphic-angle').trim(),
      cardOverflow: getComputedStyle(card).overflow,
      backgroundZ: Number(getComputedStyle(background).zIndex),
      pointsZ: Number(getComputedStyle(points).zIndex),
      announcementOverflow: getComputedStyle(announcementCard).overflow,
      announcementContentZ: Number(getComputedStyle(heading).zIndex),
      logoRadius: getComputedStyle(logo).borderRadius,
      logoShadow: getComputedStyle(logo).boxShadow,
      headingInsideCard: headingRect.right <= announcementRect.right,
      actionInsideCard: actionRect.right <= announcementRect.right,
      pointsClearOfEdgeAccent: rowPointsRect.right <= firstRowRect.right - 50,
    };
  });

  expect(initial.graphicAngle).toBe('132deg');
  expect(initial.cardOverflow).toBe('hidden');
  expect(initial.backgroundZ).toBeLessThan(initial.pointsZ);
  expect(initial.announcementOverflow).toBe('hidden');
  expect(initial.announcementContentZ).toBeGreaterThan(initial.backgroundZ);
  expect(initial.logoRadius).toBe('0px');
  expect(initial.logoShadow).toBe('none');
  expect(initial.headingInsideCard).toBe(true);
  expect(initial.actionInsideCard).toBe(true);
  expect(initial.pointsClearOfEdgeAccent).toBe(true);

  await page.getByRole('button', { name: '切换到中文' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh');
  await expect(featured).toHaveCSS('--sports-graphic-angle', '132deg');
  await expect(match.locator('.match-card__sport-icon svg')).toBeVisible();
});

test('responsive dashboard composes shared cards without viewport clipping', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dev/design-system');

  await page.getByRole('button', { name: /Mobile 390px/i }).click();
  const preview = page.locator('.ds-responsive-preview');
  await preview.scrollIntoViewIfNeeded();

  await expect(preview.locator('.impact-card')).toHaveCount(3);
  await expect(preview.locator('.match-card')).toBeVisible();
  await expect(preview.locator('.announcement-card')).toBeVisible();
  await expect(preview.locator('.standings-table')).toBeVisible();
  await expect(preview.locator('.standings-table__header')).toBeVisible();

  const layout = await preview.evaluate((element) => {
    const items = Array.from(
      element.querySelectorAll<HTMLElement>(
        '.impact-card, .match-card, .announcement-card, .standings-table',
      ),
    );
    const rect = element.getBoundingClientRect();
    return {
      itemsWithinPreview: items.every((item) => {
        const itemRect = item.getBoundingClientRect();
        return itemRect.left >= rect.left && itemRect.right <= rect.right;
      }),
      previewOverflow: element.scrollWidth > element.clientWidth,
      documentOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });

  expect(layout.itemsWithinPreview).toBe(true);
  expect(layout.previewOverflow).toBe(false);
  expect(layout.documentOverflow).toBe(false);
});

test('spotlight card shares its cursor light across surface and border', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/dev/design-system');

  const card = page.locator('.spotlight-card').first();
  await card.scrollIntoViewIfNeeded();
  const box = await card.boundingBox();
  if (!box) throw new Error('Spotlight card must have a visible layout box');

  const point = { x: box.x + box.width * 0.2, y: box.y + box.height * 0.8 };
  await page.mouse.move(point.x, point.y);
  await expect(card).toHaveClass(/is-spotlight-active/);
  await page.waitForTimeout(340);

  const active = await card.evaluate((element) => {
    const before = getComputedStyle(element, '::before');
    const after = getComputedStyle(element, '::after');
    const styles = getComputedStyle(element);
    const content = element.querySelector<HTMLElement>('.spotlight-card__content');
    if (!content) throw new Error('Spotlight content layer is missing');
    return {
      beforeOpacity: before.opacity,
      afterOpacity: after.opacity,
      beforeGradient: before.backgroundImage,
      pointerX: styles.getPropertyValue('--spotlight-x').trim(),
      pointerY: styles.getPropertyValue('--spotlight-y').trim(),
      borderMask: after.webkitMaskComposite,
      contentZ: content.style.zIndex || getComputedStyle(content).zIndex,
    };
  });

  expect(Number(active.beforeOpacity)).toBeGreaterThan(0.99);
  expect(Number(active.afterOpacity)).toBeGreaterThan(0.99);
  expect(active.beforeGradient).toContain('radial-gradient');
  expect(Number.parseFloat(active.pointerX)).toBeCloseTo(box.width * 0.2, 0);
  expect(Number.parseFloat(active.pointerY)).toBeCloseTo(box.height * 0.8, 0);
  expect(active.borderMask).not.toBe('none');
  expect(active.contentZ).toBe('2');

  await page.mouse.move(0, 0);
  await expect(card).not.toHaveClass(/is-spotlight-active/);
  await page.waitForTimeout(340);
  await expect(card).toHaveCSS('--spotlight-fade-duration', '300ms');
  const fadedOpacity = await card.evaluate(
    (element) => getComputedStyle(element, '::before').opacity,
  );
  expect(fadedOpacity).toBe('0');
});

test('generic showcase cards give titles priority over compact informational labels', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/dev/design-system');
  const grid = page.locator('.ds-note-grid').last();
  await grid.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const cards = grid.locator('.showcase-card');
  await expect(cards).toHaveCount(3);

  const details = await cards.evaluateAll((elements) =>
    elements.map((element) => {
      const title = element.querySelector<HTMLElement>('.showcase-card__title');
      const description = element.querySelector<HTMLElement>('.showcase-card__description');
      const label = element.querySelector<HTMLElement>('.status-badge--info');
      if (!title || !description || !label)
        throw new Error('Showcase card hierarchy is incomplete');
      const visualCard = element.closest<HTMLElement>('.spotlight-card') ?? element.parentElement;
      if (!visualCard) throw new Error('Showcase card wrapper is missing');
      const cardRect = visualCard.getBoundingClientRect();
      const titleRect = title.getBoundingClientRect();
      const titleStyles = getComputedStyle(title);
      const descriptionStyles = getComputedStyle(description);
      const labelStyles = getComputedStyle(label);
      const labelSurface = getComputedStyle(label, '::before');
      return {
        cardHeight: visualCard.offsetHeight,
        titleLeft: titleRect.left - cardRect.left,
        titleFont: titleStyles.fontFamily,
        titleSize: Number.parseFloat(titleStyles.fontSize),
        titleTransform: titleStyles.textTransform,
        titleColor: titleStyles.color,
        labelMarginBottom: Number.parseFloat(labelStyles.marginBottom),
        descriptionMarginTop: Number.parseFloat(descriptionStyles.marginTop),
        descriptionFont: descriptionStyles.fontFamily,
        descriptionWeight: descriptionStyles.fontWeight,
        labelBorder: labelStyles.borderStyle,
        labelShadow: labelStyles.boxShadow,
        labelSurface: labelSurface.backgroundColor,
      };
    }),
  );

  expect(details.every((card) => card.titleFont.includes('Kanit'))).toBe(true);
  expect(details.every((card) => card.titleSize >= 24 && card.titleSize <= 28)).toBe(true);
  expect(details.every((card) => card.titleTransform === 'uppercase')).toBe(true);
  expect(details.every((card) => card.titleColor === 'rgb(15, 23, 42)')).toBe(true);
  expect(details.every((card) => card.labelMarginBottom === 12)).toBe(true);
  expect(details.every((card) => card.descriptionMarginTop === 8)).toBe(true);
  expect(details.every((card) => card.descriptionFont.includes('Inter'))).toBe(true);
  expect(details.every((card) => card.descriptionWeight === '400')).toBe(true);
  expect(details.every((card) => card.labelBorder === 'none')).toBe(true);
  expect(details.every((card) => card.labelShadow === 'none')).toBe(true);
  expect(details.every((card) => card.labelSurface === 'rgb(219, 234, 254)')).toBe(true);
  expect(
    Math.max(...details.map((card) => card.cardHeight)) -
      Math.min(...details.map((card) => card.cardHeight)),
  ).toBeLessThanOrEqual(1);
  expect(
    Math.max(...details.map((card) => card.titleLeft)) -
      Math.min(...details.map((card) => card.titleLeft)),
  ).toBeLessThanOrEqual(2);
});
