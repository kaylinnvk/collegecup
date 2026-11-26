# AI collaboration log: Dragon and phoenix hero background

## Task/session ID

hero-guardians-001

## Date

2026-11-25 (Asia/Shanghai)

## Developer and feature

Developer C; student public landing hero.

## AI tool/model

Copilot SDK in VS Code; exact model identifier not exposed.

## Task objective

Replace the landing hero's abstract amber fragments with a cinematic, amber-lit dragon and phoenix background using the supplied contour SVG geometry. Coordinate brief lightning reveals, restrained pointer and scroll parallax, reduced-motion behavior, and offscreen pausing. Update `DESIGN.md`.

## Original prompt

Faithful summary: Use the supplied dragon and phoenix contour SVGs and the reference composition to create oversized opposing guardians on the deep-navy hero. Preserve their anatomy and curves; use the existing amber, gold, and pale-gold colors for brief localized lightning reveals, with nearly invisible silhouettes between strikes. Add restrained, independent cursor parallax, subtle float/breathing, atmospheric drift, and scroll parallax. Keep the existing hero content, centralize timing/illumination, avoid per-frame React renders, respect reduced motion, optimize mobile, and pause offscreen motion. Store assets under `public/images/hero/`, extract a reusable `HeroBackground`, update `DESIGN.md`, and validate.

## AI contribution

Replaced the abstract trails with a reusable `HeroBackground` that references the supplied contour groups through SVG `<use>`, radial gradients, and masks. Added a shared timer controller for variable strikes, CSS-variable requestAnimationFrame parallax, visibility/reduced-motion pausing, restrained ambient motion, amber title arcs, and responsive styling. Copied the supplied SVGs into `public/images/hero/` and changed only presentation attributes; path geometry is preserved. Updated `DESIGN.md` and the hero E2E coverage.

## Alternatives considered

Kept the supplied SVGs as public assets and referenced their silhouette/edge groups rather than simplifying or redrawing their paths. Used native SVG/CSS plus the existing Web APIs instead of adding a dependency or routing pointer coordinates through React state.

## Human feedback

No additional implementation preferences received.

## Files changed

`public/images/hero/dragon-contour.svg`, `public/images/hero/phoenix-contour.svg`, `src/features/student/components/HeroBackground.tsx`, `src/features/student/components/AmbientEnergyTrails.tsx` (removed), `src/features/student/pages/LandingPage.tsx`, `src/styles/globals.css`, `tests/e2e/routes.spec.ts`, `DESIGN.md`, and this log.

## Errors and challenges

The supplied contour SVGs are present, but a separate reference screenshot is not available in the workspace; implementation follows the detailed written composition and supplied SVGs. The path data remains unchanged; source fill opacity, inherited color, and edge stroke width are adjusted in the hero copies to enable CSS-controlled layers.

## Verification

Pending targeted E2E, typecheck, formatting, and AI-log validation.

## Outcome and next steps

Implementation is ready for validation.

## Branch/commit/PR

Not available.
