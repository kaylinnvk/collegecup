# Database foundation

Apply `supabase/migrations/202611240001_initial_schema.sql` through the Supabase CLI, then optionally load `supabase/seed.sql` locally. Never modify an applied migration. The schema separates personal point transactions from future derived championship scores. Population values are absent until sourced; achievement normalization is intentionally undecided.

```mermaid
erDiagram
  COLLEGES ||--o{ PROFILES : affiliates
  COLLEGES ||--o{ EVENTS : hosts
  SEASONS ||--o{ COLLEGE_SEASON_POPULATIONS : defines
  COLLEGES ||--o{ COLLEGE_SEASON_POPULATIONS : has
  PROFILES ||--o{ EVENTS : organizes
  EVENTS ||--o{ REGISTRATIONS : accepts
  REGISTRATIONS ||--o| ATTENDANCE : verifies
  REGISTRATIONS ||--o| RESULTS : earns
  PROFILES ||--o{ POINT_TRANSACTIONS : receives
  BADGES ||--o{ USER_BADGES : awarded
```

Baseline RLS permits public reference data/approved events, self-owned registration/profile access, organizer-owned event work, and admin review. Direct point, privilege, affiliation, approval, and badge mutation is deliberately unavailable. `award_points` is an administrator-only, atomic, idempotent security-definer function; workflow-specific verification and approval functions still require later migrations and integration tests. Never use a service-role key in the browser.

## Deferred authentication and integration plan

The current application is mock-first. `VITE_DATA_MODE=mock` is the only supported local mode; `supabase` deliberately fails until the repository adapter is completed and tested. This is not a substitute for authentication or authorization.

When an authorized Supabase project and approved data policy are available:

1. Configure only the project URL and browser-safe anonymous key in `.env.local`; keep service-role credentials in trusted server tooling only.
2. Implement authentication and profile/college-affiliation flows behind the existing asynchronous repository contracts. Keep client guards as navigation UX only.
3. Add versioned migrations for competition editions, sports/divisions, fixtures, results, college point awards, announcements, media metadata, and audit records. Do not alter the applied baseline migration.
4. Enforce role, ownership, publication, and audit rules with RLS and narrowly scoped server/database functions. Point awards must remain atomic, idempotent, audited, and correctable only by compensating transactions.
5. Add integration tests against an isolated Supabase environment before enabling `VITE_DATA_MODE=supabase` in CI or deployment. Errors in that mode must surface to the UI and must never fall back to mocks.
