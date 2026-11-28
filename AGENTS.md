# College Cup development rules

Read this file, `DESIGN.md`, and the relevant feature README before editing. At session start identify developer A/B/C and assigned feature; use `shared` only for collective work with actual participants recorded. Never guess attribution.

## Product and stack

College Cup | 书院杯 is a bilingual CUHKSZ campus engagement and inter-college championship platform. Roles are student, organizer, administrator. Stack: React, strict TypeScript, Vite, React Router, Tailwind/custom UI, Motion, Lucide, Recharts, Supabase/Auth/RLS, TanStack Query, Zod/RHF, i18next, Vitest/RTL, Playwright, npm, and GitHub Actions. Node 22 is required.

## Ownership and architecture

- Person A: `src/features/championship`, championship routes, colleges/seasons/transactions/scoring database work.
- Person B: `src/features/events`, event/organizer/admin routes and event workflow tables.
- Person C: `src/features/student`, landing/auth/profile/impact routes and profile/badge tables.
- Shared: `src/app`, `src/components`, `src/data`, `src/types`, i18n common namespace, schema coordination, CI/docs.

Feature internals are private; import public feature exports only. Shared domain types/contracts live outside features. Reuse primitives and contracts. Avoid circular dependencies, needless dependencies, premature abstractions, and unrelated refactors.

## Design, code, data, and security

`DESIGN.md` is authoritative. Use its tokens, rounded physical geometry, purposeful motion, responsive rules, WCAG AA contrast, keyboard/touch support, and reduced-motion behavior. No remote runtime fonts/CDNs. Never invent official university data, branding, colors, populations, events, or results; label simulations.

Use strict TypeScript, accessible semantics, translated UI strings, async repository contracts, and loading/empty/success/error states. `VITE_DATA_MODE=mock|supabase`; Supabase errors must never fall back to mocks. Client guards are UX only. Enforce ownership and privileged operations with RLS/server functions. Never expose service-role keys. Points are atomic, audited, idempotent; corrections are compensating transactions.

Never edit an applied migration. Add a new versioned migration and coordinate shared schema/contract/dependency changes. Person A owns final achievement normalization; no other feature duplicates scoring.

## Design system compliance

Before implementing a page, feature, or UI component:

1. Read `DESIGN.md` and `docs/COMPONENTS.md`.
2. Search the existing shared component library for a suitable implementation.
3. Reuse existing components and variants whenever possible.
4. Compose complex interfaces from existing primitives.
5. Extend a shared component when genuinely reusable functionality is missing.
6. Create a new shared component only when no suitable implementation exists.

Do not recreate existing components with local HTML/CSS, duplicate shared styles, make page-specific versions of approved components without justification, hardcode design values when suitable tokens exist, introduce incompatible button or badge geometry, apply English typography rules indiscriminately to Chinese, modify a shared component solely for one page, or use global zoom/arbitrary scaling to repair responsive layouts.

Shared components are the single source of truth for appearance and behavior. Feature pages provide data, state, event handlers, layout, composition, and appropriate variants; reusable visual implementation belongs in shared components. Preserve compatibility for existing consumers when changing a shared component.

New reusable components must follow `DESIGN.md`, use current tokens/primitives, support applicable responsive, accessibility, and bilingual behavior, appear in the design-system showcase, be documented in `docs/COMPONENTS.md`, and have significant decisions recorded in the current AI collaboration log.

Before finishing a frontend task, verify reuse/no needless duplication, surface-specific contrast, typography, approved button/badge and card geometry, desktop/tablet/mobile responsiveness, English/Chinese layout, keyboard access, and reduced-motion behavior. Run the applicable lint, typecheck, tests, build, and rendered 100%-zoom screenshot checks.

Before implementing or materially revising a student or admin dashboard layout, consult the applicable visual references in `docs/design-references/dashboard/` as well as `DESIGN.md` and `docs/COMPONENTS.md`. Treat those references as composition and hierarchy guidance only: retain approved tokens, typography, geometry, accessibility requirements, shared components, and verified product data. The responsive dashboard in the design-system showcase is a temporary component-composition demonstration, not an approved final dashboard layout.

## Workflow and verification

Inspect existing work, keep PRs small, and do not overwrite others or force-push shared branches. Branches: `feat/championship-*`, `feat/events-*`, `feat/student-*`, or `chore/*`. Do not stage or commit changes unless the user explicitly requests it. Run relevant checks and report actual results. Do not claim database/RLS, mainland connectivity, or browser results unless executed.

## Mandatory AI collaboration log

Every substantive AI task is recorded in the member's daily log: `docs/ai-logs/person-{a|b|c}/YYYY-MM-DD.md`. Configure ignored `.college-cup-member` containing `A`, `B`, or `C`; never infer attribution. Append to the current date's log instead of creating a task file, grouping minor fixes with their feature or development phase. Daily logs must concisely record the member, AI tools, objectives, meaningful AI and human contributions, decisions/rejected suggestions, outcomes, actual verification, limitations, and relevant task/commit/artifact references. Use `shared/YYYY-MM-DD.md` only for meaningful cross-team work and name actual participants. Before work record the prompt/objective; during work record decisions, failures, and feedback; before completion record files, actual verification, limitations, and references. Use `docs/ai-logs/TEMPLATE.md`. Redact secrets; mark unknown/pending honestly. Run `npm run ai:validate`. The task is incomplete until its log is committed with the work.
