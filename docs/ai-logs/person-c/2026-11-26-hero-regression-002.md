# AI collaboration log: hero-regression-002

## Task/session ID

hero-regression-002

## Date

2026-11-26 Asia/Shanghai

## Developer and feature

C; public landing hero

## AI tool/model

Codex (GPT-5)

## Task objective

Fix the title-panel regression in the premium hero refinement and return to a sharp, restrained direct-to-hero championship composition.

## Original prompt

Remove the white/frosted panel behind COLLEGE CUP, simplify visual framing, restore sharp metallic typography, retain the dark background, guardian art, tagline, CTAs, and navbar, then verify at 100% zoom.

## AI contribution

Identified that the added CSS `background` shorthand reset the inherited text-clipping properties on `.campaign-title__text`, causing the silver gradient to paint a rectangular panel. Reinstated background clipping and removed the recently added framing/cue layers rather than redesigning the hero. Kept a crisp silver text-only gradient, direct title composition, existing guardian scene, tagline, and CTA destinations. Removed the headline entrance animation after feedback; the title is immediately visible and only retains its cursor-reactive lighting.

## Alternatives considered

Rejected an additional title wrapper or opaque overlay because the headline needs to sit directly in the cinematic hero composition.

## Human feedback

The frosted white rectangle and added decoration make the hero generic; simplify and sharpen it. Follow-up: do not make the headline disappear and reappear.

## Files changed

- `src/features/student/pages/LandingPage.tsx`
- `src/styles/globals.css`
- `DESIGN.md`
- `docs/ai-logs/person-c/2026-11-26-hero-regression-002.md`

## Errors and challenges

The worktree contains unrelated uncommitted work. The regression was isolated to the immediately preceding hero CSS refinement: a `background` shorthand reset `background-clip`, causing the title gradient to paint outside its glyphs. Captured and inspected the corrected live 1440×900 hero, then removed the temporary screenshot and local servers.

## Verification

- Live Playwright capture at 1440×900 — inspected: headline is metallic text directly on the dark hero, without the white/frosted panel.
- `npm run lint` — passed.
- `npm run typecheck` — passed.
- `npm run test` — passed: 4 files, 21 tests.
- `npm run test:e2e` — passed: 6 Chromium tests, including guardian, title-electricity, reduced-motion, navigation, and target-width overflow checks.
- `npx prettier --check` — passed for the task files before the final headline-animation removal; the final CSS was formatted with Prettier.
- `npm run ai:validate` — passed before the final log update.
- `git diff --check` — passed before the final headline-animation removal.

## Outcome and next steps

The hero is again a direct, crisp championship title composition. The dark glass navbar, cinematic guardian background, amber tagline, and CTA group are preserved; extra framing and the scroll cue are gone. The title is visible immediately and does not use an entrance animation. Existing uncommitted work outside this scope remains untouched.

## Branch/commit/PR

Not available.
