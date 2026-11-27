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

## Workflow and verification

Inspect existing work, keep PRs small, and do not overwrite others or force-push shared branches. Branches: `feat/championship-*`, `feat/events-*`, `feat/student-*`, or `chore/*`. Do not stage or commit changes unless the user explicitly requests it. Run relevant checks and report actual results. Do not claim database/RLS, mainland connectivity, or browser results unless executed.

## Mandatory AI collaboration log

Every substantive AI task is recorded in the member's daily log: `docs/ai-logs/person-{a|b|c}/YYYY-MM-DD.md`. Configure ignored `.college-cup-member` containing `A`, `B`, or `C`; never infer attribution. Append to the current date's log instead of creating a task file, grouping minor fixes with their feature or development phase. Daily logs must concisely record the member, AI tools, objectives, meaningful AI and human contributions, decisions/rejected suggestions, outcomes, actual verification, limitations, and relevant task/commit/artifact references. Use `shared/YYYY-MM-DD.md` only for meaningful cross-team work and name actual participants. Before work record the prompt/objective; during work record decisions, failures, and feedback; before completion record files, actual verification, limitations, and references. Use `docs/ai-logs/TEMPLATE.md`. Redact secrets; mark unknown/pending honestly. Run `npm run ai:validate`. The task is incomplete until its log is committed with the work.
