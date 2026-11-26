# AI collaboration log: Broader unified hero light and title spacing

## Task/session ID

hero-light-unification-005

## Date

2026-11-25 (Asia/Shanghai)

## Developer and feature

Developer C; student public landing hero.

## AI tool/model

Codex; model identifier unknown.

## Task objective

Unify the cursor environmental light into one broader shared source and restore breathing room/tracking to the hero title without altering the hero architecture.

## Original prompt

Refine the current hero lighting: one shared pointer position/radius/intensity for atmosphere, guardians, and title; broaden and soften it; remove isolated hotspots; improve COLLEGE CUP tracking and prevent edge cropping; visually verify desktop idle and hover states.

## AI contribution

Removed the title-specific cursor intensity channel so background, guardians, and title consume one interpolated cursor intensity from the same controller. The title retains a local coordinate mapping only to project that one source onto its metallic text surface. Guardian masks map the same client-space source into each SVG viewBox.

Broadened the scene falloff and reduced center brightness, increased guardian gradient radius while reducing its opacity, opened title tracking, and added responsive inline room to the title container and decorative text layers. The result keeps the large wordmark fully in bounds without horizontal overflow.

## Alternatives considered

Considered retaining a separate title attenuation value to make reflection stronger near lettering. Rejected it because it was the cause of the multiple-lights impression; text clipping and the common source position already provide the needed local surface response.

## Human feedback

The existing result was judged to feel like multiple independent cursor lights, with overly concentrated illumination and a compressed/cropped title.

## Files changed

`src/features/student/components/HeroBackground.tsx`, `src/styles/globals.css`, `DESIGN.md`, and this log.

## Errors and challenges

The workspace has prior staged and unstaged changes, which were preserved. No implementation errors occurred.

## Verification

- Chromium desktop review at 1440px: inspected idle and centered-hover screenshots. Confirmed no horizontal overflow, breathing room for the first and last title letters, and a single broad low-key environmental response across the navy scene.
- `npm run typecheck` — passed.
- `npx eslint src/features/student/components/HeroBackground.tsx --max-warnings=0` — passed.
- `npm run test:e2e` — passed (6 tests), including responsive overflow and reduced-motion coverage.
- `npm run ai:validate` — passed after the final log update.

## Outcome and next steps

The hero now uses one shared cursor source and a softer, wider environmental falloff; title tracking and wrapper padding avoid the previous compressed, cropped look.

## Branch/commit/PR

No commit created by this task.
