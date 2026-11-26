# AI collaboration log: Unified cursor environmental light

## Task/session ID

hero-cursor-light-004

## Date

2026-11-25 (Asia/Shanghai)

## Developer and feature

Developer C; student public landing hero.

## AI tool/model

Codex; model identifier unknown.

## Task objective

Add a smooth, shared cursor-driven golden environmental light that affects the title, guardian SVGs, and atmosphere without replacing permanent ambient or lightning illumination.

## Original prompt

Introduce a unified cursor-responsive lighting system across the hero, with text-clipped title reflections, SVG-local guardian illumination, subtle background spotlight, shared CSS properties, no pointer-triggered React renders, lightning coexistence, reduced-motion/touch support, and DESIGN/log updates.

## AI contribution

Extended the existing requestAnimationFrame pointer/parallax loop rather than creating a competing listener or React state. The controller now interpolates shared cursor position, title-local position, and light intensities as CSS properties, and maps the same client-space light into each SVG viewBox before updating radial gradients.

Added a text-clipped additive cursor reflection, masked cursor surface and rim layers for both guardians, and a low-opacity diffuse background glow. Cursor illumination fades on leave; coarse-pointer and reduced-motion behavior remains quiet. Lightning properties and cursor properties stay independent, so strike effects continue during pointer lighting. Normal title hover no longer emits disconnected decorative arcs; the existing arc code is limited to an intentional inspection gesture.

## Alternatives considered

Considered a second React-managed cursor-light component. Rejected it because the existing hero controller already owns visibility, pointer interpolation, and parallax; direct custom-property/SVG updates keep all light sources coordinated without pointer-driven renders.

## Human feedback

None received during this task.

## Files changed

`src/features/student/components/HeroBackground.tsx`, `src/features/student/components/ElectricTitle.tsx`, `src/styles/globals.css`, `tests/e2e/routes.spec.ts`, `DESIGN.md`, and this log.

## Errors and challenges

The workspace contains prior staged and unstaged work, which was preserved. The local visual preview needed to be stopped before running E2E because the test server requires its configured port. An initial normal-hover screenshot showed legacy direct arcs competing with the environmental treatment; normal interaction now suppresses them.

## Verification

- Chromium visual review at 1440px: moved the pointer across dragon/title and phoenix regions; confirmed cursor light follows smoothly, only local guardian detail is raised, the title stays bright, and the ordinary cursor remains unchanged.
- `npm run typecheck` — passed.
- `npx eslint src/features/student/components/HeroBackground.tsx src/features/student/components/ElectricTitle.tsx tests/e2e/routes.spec.ts --max-warnings=0` — passed.
- `npm run test:e2e` — passed (6 tests), including title hover, responsive overflow, guardian lightning, and reduced motion.
- `npm run ai:validate` — passed after the final log update.

## Outcome and next steps

The hero now has three coordinated layers: quiet ambient contours, a smooth cursor-driven environmental light, and independent high-intensity lightning. No manual mobile cursor review was needed because touch pointers intentionally keep the quiet ambient state.

## Branch/commit/PR

No commit created by this task.
