# AI collaboration log: domain graphics refinement

## Task/session ID

2026-11-26-domain-graphics-002

## Date

2026-11-26 Asia/Shanghai

## Developer and feature

C; student dashboard and shared domain presentation components

## AI tool/model

Codex (model identifier unknown)

## Task objective

Refine decorative treatments for the featured college, standings, announcement, and live-match cards without changing approved layout, content contracts, or data behavior.

## Original prompt

Refine the supplied College Cup domain component screenshot: remove circular treatment around college emblems, standardize diagonal/angular background graphics, protect leaderboard and announcement readability, make match sport icons data-driven, verify in browser tooling, and update DESIGN.md.

## AI contribution

Inspected repository guidance, feature ownership, existing shared components, styles, and current worktree. Replaced per-card ad hoc decoration with the shared `domain-card__background` layer and centralized angle, stripe, gap, and opacity custom properties. Removed the featured-card rings, arc, and emblem container in favor of the transparent PNG emblem. Added broad, restrained angular panels; a safe far-edge standings accent; cohesive right-anchored/masked announcement stripes; subtle match accents; and a data-driven sport glyph fallback with a basketball SVG.

## Alternatives considered

Keeping the old circular arcs or replacing them with more ring variants was rejected because the brief explicitly asks for a clearer, angular collectible-card system. A generic `CircleDot` sport mark was replaced by sport mapping with an explicit consumer override still supported.

## Human feedback

The overall component design, typography, color palette, and hierarchy are approved; this is a targeted refinement rather than a redesign.

## Files changed

- `src/components/shared/index.tsx`
- `src/styles/globals.css`
- `DESIGN.md`
- `tests/e2e/routes.spec.ts`
- `docs/ai-logs/person-c/2026-11-26-domain-graphics-002-refinement.md`

## Errors and challenges

Existing uncommitted work spans shared presentation files and DESIGN.md; changes were scoped narrowly to the requested domain visual system. An initial `npm run test:e2e -- --grep ...` invocation did not pass the grep option to Playwright and found no tests. A subsequent focused browser assertion initially exposed an over-strict announcement-width test; it was corrected to assert clipping, containment, and stacking rather than an arbitrary content-width threshold. The Playwright iPhone preset requested an unavailable WebKit binary, so mobile inspection used installed Chromium at 390×844.

## Verification

- `npm run typecheck` — passed.
- `npm run build` — passed (existing Rollup annotation and chunk-size warnings only).
- `npm run test -- --runInBand` — passed: 4 files, 23 tests.
- `npx playwright test --grep "domain-card graphics" --reporter=list` — passed: 1 Chromium test; asserts 132deg graphic token, background/content z-order, clipping, unframed logo, readable first-row points, basketball SVG, and locale switch.
- Browser screenshots visually inspected at 1440×900 and 390×844, plus 1440×900 after Chinese locale switch. The decorative layers were clipped and behind content; no card-level overlap of labels, logos, scores, or actions was observed.
- `npm run ai:validate` — passed.
- `npx prettier --check` on the touched files — reported existing formatting differences in the three shared modified files; no bulk formatter was run because those files already contain another contributor's uncommitted work.

## Outcome and next steps

Targeted refinement is implemented and verified. The repository has unrelated staged and unstaged changes in the same shared files, so no commit was created to avoid including another contributor's work; the task log is ready to be committed together with these scoped changes after ownership is reconciled.

## Branch/commit/PR

Not available.

## Follow-up: first-place corner accent

### Objective and feedback

Retain the blue first-place corner-triangle idea, but replace the thin malformed mark with a clean, larger far-right corner accent that does not crowd the score or PTS label.

### Decision and files changed

Updated `src/styles/globals.css` so the first row has a 32px electric-blue, top-right triangular pseudo-element, clipped by the leaderboard card boundary. Increased its right padding to 58px, reserving a clear numerical lane. Updated `tests/e2e/routes.spec.ts` to require a 50px score clearance from the row's right edge.

### Verification

- `npx playwright test --grep "domain-card graphics" --reporter=list` — passed: 1 Chromium test.
- Chromium inspected at 1280px and 1440px desktop widths, at 100% zoom. The computed triangle was 32px by 32px in `#2563EB`, clipped to the top-right corner; the points block retained a 58px right-side clearance at both widths. Screenshot inspection confirmed a clean single-corner treatment with no contact with `PTS`.
- `npm run typecheck` — passed.
- `npm run ai:validate` — passed.

## Follow-up: fixtures empty state

### Objective and feedback

Refine the reusable fixtures empty state so it communicates an empty schedule with a centered calendar icon, concise copy, and no loading-like dashed circle or heavy icon treatment.

### Decision and files changed

Updated the shared `EmptyState` in `src/components/ui/index.tsx` to default to Lucide `CalendarDays`, accept a contextual `icon` override, and make title, description, and action optional. Actions now render only when supplied. Updated the empty-state icon CSS in `src/styles/globals.css` to use a 48px light-blue rounded square with a centered 24px electric-blue SVG and no border/shadow. Updated the design-system fixture description to “Upcoming matches will appear here.” in `src/app/DesignSystemPage.tsx`, and added unit coverage for the default and contextual icon paths in `tests/unit/components.test.tsx`.

### Errors and challenges

One exploratory browser DOM inspection used an invalid optional-chain call and failed before producing metrics; a subsequent inspection and screenshot completed successfully. No application code was affected by the failed inspection.

### Verification

- `npm run test -- --runInBand` — passed: 4 files, 24 tests.
- `npm run typecheck` — passed.
- Chromium screenshot inspected at 1440×900 and 100% zoom. Confirmed the `CalendarDays` SVG, electric-blue icon color, no icon-container border or shadow, centered icon geometry, preserved card shell, and updated copy.
- `npm run ai:validate` — passed.

## Follow-up: shared dialog refinement

### Objective and feedback

Bring the reusable dialog in line with the approved compact confirmation-dialog mockup: minimal title/description/actions composition, a soft navy backdrop, a clean close icon, and restrained top-right stripe treatment.

### Decision and files changed

Updated `Dialog` in `src/components/ui/index.tsx` to accept optional `description`, `children`, and `footer` content while retaining title and close behavior. Added a real close SVG, labelled/described modal semantics, initial close-control focus, Tab focus trapping, Escape close, and focus restoration. Restyled the shared dialog in `src/styles/globals.css` with a white field, navy border, soft shadow, clipped/masked top-right stripes, compact responsive padding, right-aligned footer, and reduced-motion fallback. Updated the design-system dialog showcase to a two-action confirmation example in `src/app/DesignSystemPage.tsx`; documented the shared dialog system in `DESIGN.md`; and added unit coverage in `tests/unit/components.test.tsx`.

### Verification

- `npm run test -- --runInBand` initially reported a failing focus-loop assertion because the test expected three Tab presses to return to the close control despite having only one footer button. Corrected to two Tab presses; final run passed: 4 files, 25 tests.
- `npm run typecheck` — passed.
- Chromium screenshots at 1440×900 and 390×844, at 100% zoom, show the compact dialog, clipped top-right stripes, centered 44px close target, right-aligned actions, and responsive mobile composition. Escape was exercised in browser tooling and closed the dialog.
- `npm run ai:validate` — passed after the final test rerun.

### Follow-up adjustment

User feedback identified that the dialog title was too visually large. Reduced the shared `.dialog__title` scale from a 3rem maximum to 2.25rem maximum with a lower responsive slope, preserving Kanit Black Italic hierarchy while giving the description and actions more balanced space. Chromium inspection at 1440×900 and 100% zoom confirmed the computed 36px title scale and balanced card composition. `npm run ai:validate` passed.
