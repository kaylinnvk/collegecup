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

## Production-quality user-facing content

All user-facing interfaces must use natural, polished, production-quality language, even when backed by mock data.

- Never expose internal development terminology in normal user-facing interfaces. Do not add labels such as "Demo", "Simulated Data", "Mock Data", "Placeholder", "Sample Content", "Test Data", or "Development Mode" to production-facing components.
- Do not include implementation notes, developer instructions, or explanations about unfinished features in normal UI copy.
- Avoid unnecessary introductory labels, redundant descriptions, and filler text. Use realistic, concise, contextually appropriate wording.
- When information is unavailable, omit optional fields or use meaningful empty states. Preserve necessary loading, error, unavailable, and accessibility messages.
- Keep mock-data indicators within dedicated development-only tools or environments. Do not misrepresent simulated results, scores, announcements, or livestreams as verified real-world information.
- Apply these requirements consistently across English and Chinese localization.

Mock data, test fixtures, development routes, internal documentation, and AI collaboration logs may retain development-related terminology. Before completing any UI task, check the affected user-facing components and localization strings for violations of this policy.

## User-Facing Content Policy

Every visible UI text element must serve a clear functional or informational purpose. Before adding text, ask whether users need the information, whether it helps them understand or complete an action, and whether the surrounding interface already communicates it. If it is unnecessary, omit it. Do not fill available space with text.

Avoid development terminology; preview or demo indicators in normal production interfaces; unnecessary eyebrows, subtitles, photograph descriptions, explanations of obvious component contents, promotional filler, redundant status labels or badges, repeated information, and decorative icons without a function. When asked to remove unnecessary text, delete it without replacing it with synonyms, descriptions, or badges.

Use concise, natural, production-quality copy. Preserve meaningful data, accessibility labels, actionable instructions, required disclosures, and necessary loading, empty, and error states. Apply the policy consistently to English and Chinese.

### Pre-completion UI review

Before finishing any UI task, review every newly added or modified visible text element and remove redundant copy, unnecessary icons, decorative badges, and implementation-related descriptions. Do not add elements merely to make a card appear more populated.

## Intentional icon usage

Use icons when they communicate a meaningful action or information, not by default. Do not automatically place icons beside headings, labels, statistics, buttons, or every list row; do not add decorative icon boxes, repeat clear text with an icon, or use chevrons merely to signal that a row is clickable. Favor typography, spacing, alignment, photography, and college crests. Keep functional icons where they help, including navigation, playback, theme switching, dropdowns, and dialog close controls. Reuse the existing icon library when an icon is warranted. Before completing a UI task, review affected components for unnecessary icons in both English and Chinese layouts.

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
