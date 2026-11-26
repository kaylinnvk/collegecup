# AI collaboration log: Single global hero cursor light field

## Task/session ID

hero-global-light-006

## Date

2026-11-25 (Asia/Shanghai)

## Developer and feature

Developer C; student public landing hero.

## AI tool/model

Codex; model identifier unknown.

## Task objective

Replace per-guardian cursor gradients with one screen-space hero light field that precisely tracks the pointer and illuminates masks for guardians and title coherently.

## Original prompt

Fix the lighting architecture and coordinates: remove duplicated creature-local light sources, use one global cursor field, align exactly with client coordinates, verify with temporary crosshair/radius visualization, retain title spacing/lightning/ambient behavior, and update DESIGN/logs with root cause and results.

## AI contribution

Root cause: each guardian SVG contained its own cursor radial gradient. Although pointer state was shared, every SVG interpreted the cursor in a separate local coordinate space, producing visually independent centers.

Removed those gradients and their masked surface/rim layers. Added one 1000×1000 full-hero SVG radial field. The actual on-screen bounds of each guardian SVG are projected into its mask/rim transform inside that one field, so both creatures and the title use the same screen-space source. Cursor position now uses direct `clientX`/`clientY` relative to the hero rectangle; only parallax and intensity retain smoothing.

## Alternatives considered

Considered correcting each guardian’s local gradient mapping. Rejected it because separate SVG fields can still differ under transforms and make debugging difficult. A single hero-wide gradient with projected masks guarantees one center by construction.

## Human feedback

The prior implementation still showed two visible cursor light centers and alignment drift; opacity/radius tuning alone was rejected.

## Files changed

`src/features/student/components/HeroBackground.tsx`, `src/styles/globals.css`, `tests/e2e/routes.spec.ts`, `DESIGN.md`, and this log.

## Errors and challenges

The workspace contains prior staged and unstaged work, which was preserved. The first temporary crosshair injection command had PowerShell quoting errors; a simplified runtime-only diagnostic overlay then completed successfully and was removed automatically after each capture.

## Verification

- Temporary runtime crosshair/radius overlay: visually inspected at 1440px over dragon and phoenix regions; the crosshair remained centered on the pointer and no second field appeared on the opposite creature.
- Programmatic global-gradient coordinate assertions passed before resize, after resize, and after scroll (`initial=true`, `resized=true`, `scrolled=true`).
- `npm run typecheck` — passed.
- `npx eslint src/features/student/components/HeroBackground.tsx --max-warnings=0` — passed.
- `npm run test:e2e` — passed (6 tests). The title interaction assertion now verifies in-viewport bounds rather than brittle equality during its deliberately subtle hover animation.
- `npm run ai:validate` — passed after the final log update.

## Outcome and next steps

The implementation has one shared cursor field by construction. Temporary debugging visualization was not retained in product code.

## Branch/commit/PR

No commit created by this task.
