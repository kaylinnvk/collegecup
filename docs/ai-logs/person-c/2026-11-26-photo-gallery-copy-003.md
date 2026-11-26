# AI collaboration log: photo-gallery-copy-003

## Task/session ID

photo-gallery-copy-003

## Date

2026-11-26 Asia/Shanghai

## Developer and feature

C; shared gallery presentation used by student surfaces

## AI tool/model

Codex (GPT-5)

## Task objective

Prevent text clipping in reusable PhotoGallery cards across landing highlights, dashboard moments, and the design-system showcase.

## Original prompt

Fix the cut-off text in the highlight cards; apply the shared fix to all photo galleries.

## AI contribution

Audited the shared gallery CSS and found that compact cards use a fixed grid row with an auto-sized copy region, allowing the 166px image minimum and italic heading/copy/action content to compete for insufficient card height. Reserved a 144px copy-row minimum with a heading safety inset, so cards expand instead of pushing content upward under their media. Follow-up feedback revealed that the later global calibration still forced 260px gallery rows at the tablet breakpoint; restored 320px content-safe rows and 660px feature-card height. Added Chromium regression bounds assertions at 390px and 768px.

## Alternatives considered

Rejected truncation, text scaling, and hiding the action because the full title and caption must remain readable and the action must retain its 44px target.

## Human feedback

User selected the shared-photo-gallery scope rather than a landing-only fix.

## Files changed

- `src/styles/globals.css`
- `tests/e2e/routes.spec.ts`
- `docs/ai-logs/person-c/2026-11-26-photo-gallery-copy-003.md`

## Errors and challenges

The worktree has unrelated uncommitted changes; changes remained constrained to gallery CSS, responsive browser coverage, and this log. The first fix solved the mobile auto-row case but did not override the calibrated fixed 260px tablet grid rows. Playwright generated local server processes and temporary visual captures; these exact test-created resources were removed after inspection.

## Verification

- Live 390px and 768px Playwright captures — inspected: `UNDER THE LIGHTS` is fully visible below the image, without clipping; the 768px compact card includes its caption and 44px action.
- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm run test` — passed: 4 files, 21 tests.
- `npm run build` — passed; Vite emitted existing chunk-size and upstream Zod annotation warnings.
- `npx playwright test tests/e2e/routes.spec.ts --grep "photo-gallery cards"` — passed at both 390px and 768px, including heading/caption bounds assertions.
- `npm run test:e2e` — passed: 7 Chromium tests before the final tablet-row correction.
- `npx prettier --write` — completed for task files.
- `git diff --check` and `npm run ai:validate` — pending final run after this log update.

## Outcome and next steps

All shared PhotoGallery instances now reserve sufficient content height for the italic heading, caption, and 44px action without clipping. Existing uncommitted work outside this scope remains untouched.

## Branch/commit/PR

Not available.
