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
