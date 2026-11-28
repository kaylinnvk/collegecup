# Feature ownership and integration contracts

This document supplements `AGENTS.md`; that file remains authoritative when they differ. Keep feature internals private and import another feature only through its public `index.ts` export.

| Surface                 | Primary owner | Routes and responsibilities                                                                                                                                                                                                      |
| ----------------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public site             | Person C      | `/`, login/register/onboarding entry points, public navigation, media/moment presentation, and accessibility of the campaign experience. Public competition data comes from shared read contracts.                               |
| User dashboard          | Person C      | `/home`, `/profile`, `/my-impact`, affiliation and student-facing composition. It reads standings, fixtures, and announcements; it does not calculate or publish championship points.                                            |
| Championship            | Person A      | `/rankings`, `/colleges`, `/colleges/:slug`, seasons, colleges, standings, awards, score normalization, and scoring migrations.                                                                                                  |
| Events and admin portal | Person B      | `/events`, event details/registration, `/organizer/*`, `/admin/events`, and future admin management flows. Existing `/admin` is retained in its current location; move or extend it only through Person B/Person C coordination. |

## Protected shared areas

Coordinate before changing `AGENTS.md`, `DESIGN.md`, `PRODUCT.md`, `src/app`, `src/components`, `src/data/contracts`, `src/data/adapters`, `src/types`, common i18n strings, `supabase/migrations`, CI, or root tooling. Reuse shared components rather than recreating their UI inside a feature. Person A owns final achievement/standing normalization; match results never implicitly create point awards.

## Integration contracts

- Shared domain contracts live in `src/types/domain.ts`; repository boundaries live in `src/data/contracts` and are asynchronous.
- Mock fixtures are explicit simulations (`isDemo: true`). Production-facing UI must preserve that distinction; unconfigured Supabase mode must fail explicitly, never fall back to mock data.
- Public and dashboard consumers can read published competition, match, standing, and announcement data. Privileged publication, result, award, role, and affiliation changes require backend authorization and RLS/server functions.
- Cross-feature changes require the owners to agree on the contract/schema first, use a new migration when applicable, and update tests plus the relevant AI logs.

## Branch and merge workflow

Use `feat/championship-*` (A), `feat/events-*` (B), `feat/student-*` (C), or `chore/*` for shared maintenance. Keep a PR scoped to one owner whenever possible. Rebase or merge the current default branch locally, run the documented checks, open a PR with the template, request the affected owner(s) for shared-contract or schema changes, and merge only after required CI/review passes.

Suggested GitHub branch protection for `main` (not configured by this repository): require pull requests, one approving review, dismissal of stale approvals after new pushes, required CI status checks (`verify`), conversation resolution, and restricted direct pushes/force pushes.
