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

The original baseline migration included organizer-owned event reads and writes and allowed authenticated users to invoke the administrator-checked `award_points` function. The Phase 0–1 Auth migration supersedes those permissions. Never use a service-role key in the browser.

## Local Supabase

Use the Supabase CLI 2.108 or newer and a running local Docker engine. Run from the repository root. The checked-in config gives this stack its own project ID, `collegecup-local`, and uses PostgreSQL 17, API port 54321, DB port 54322, Studio port 54323, and Mailpit port 54324. Free any conflicting ports or use a separate machine for this stack.

```text
supabase start
supabase status
supabase migration list --local
supabase migration up --local
supabase test db --local
supabase stop
```

A fresh local start initializes the database, applies versioned migrations and loads `supabase/seed.sql`. On an existing local stack, `migration up --local` applies pending migrations without reloading the seed. For a fresh replay, use `supabase db reset --local` only after confirming the project and that its data is disposable. This command destroys data in that local stack before applying migrations and seed. The demo seed is repeatable on an otherwise compatible local database.

Generate types with `supabase gen types typescript --local --schema public` after applying the migrations. Compare the result with the small Phase 1 database type slice in `src/data/adapters/supabase.ts` before adopting generated types. Keep the [application DTOs](API_CONTRACTS.md) independent. Local and hosted projects are configured separately. Use only the URL and publishable or anon key in `.env.local`, as described in the [development guide](DEVELOPMENT.md#supabase-mode-for-authentication). [Supabase CLI config](https://supabase.com/docs/guides/local-development/cli/config)

## Profiles, roles and affiliation

`202611290001_auth_profiles.sql` adds an idempotent Auth insert trigger, a backfill for missing profiles, pending affiliation fields, version checks, and a private audit trail. An Auth account always starts without effective affiliation and with the student role. A requester can edit their display name or request a college through versioned RPCs. Only another user with current administrator role can verify the request. Approval sets the effective college, records actor/time and clears the request. Rejection leaves any verified college unchanged. Review conflicting legacy college/timestamp pairs with an authorized operator before enabling writes for those profiles.

Anonymous users can read approved public reference/event rows. Profile table reads are restricted to the owner. The pending queue uses an administrator RPC. Clients have no direct profile writes or audit table reads. Role updates check the current database role even if a session predates promotion or demotion.

The MVP revokes browser execution of `award_points`, including for signed-in administrators, and direct writes to `point_transactions`. Transaction recipients and administrators retain read access through RLS. The organizer role remains available for compatibility without event-ownership privileges. Browser writes to `events`, `registrations`, `attendance`, and `results` are deferred. Approved events remain public, administrators have broader event reads, registration owners and administrators can read permitted registrations and linked results, and attendance reads are admin-only. See the [API integration decisions](API_CONTRACTS.md#phase-01-integration-decisions) for how future features build on these permissions.

## First administrator

For a **disposable local stack**, register a separate test user and confirm it in local Mailpit. Confirm the stack in `supabase status`. On Windows Docker Desktop with the local Linux engine, use the explicit local named pipe and the dedicated container name to enter PostgreSQL without a network database URL:

```powershell
docker --host 'npipe:////./pipe/dockerDesktopLinuxEngine' exec -it supabase_db_collegecup-local psql -U postgres -d postgres -v ON_ERROR_STOP=1
```

Inside that local session, use the exact confirmed test email and an operator or ticket reference. Verify the email maps to one confirmed Auth account before invoking the bootstrap. Use ordinary SQL placeholders below as values to replace:

```sql
select id from auth.users
where email = '<confirmed local test email>' and email_confirmed_at is not null;

select private.bootstrap_first_admin('<verified Auth UUID>', '<local operator reference>');
```

The function is private to the database operator and refuses bootstrap after an administrator exists. It writes an audit event and the role change together. Sign in as the intended test account and verify the admin route and pending queue. Routine changes use the authenticated role RPC, which prohibits self changes. Use a separate approved operator recovery process if every administrator account becomes unavailable.

In an approved hosted environment, an authorized operator independently verifies the project, confirmed user UUID and approval ticket, then invokes the same private operation from controlled SQL tooling and verifies the session. Hosted provisioning is outside local setup. Approve signup eligibility and enforce it at Auth account creation before enabling public signup in a hosted deployment. Use an invite-only setup if no public eligibility mechanism has been approved.

## Verification

- `supabase test db --local` runs the database foundation checks, including seed, FK, RLS and grant assertions.
- With the disposable stack started and a first local administrator provisioned, set `COLLEGE_CUP_LOCAL_PUBLIC_KEY`, `COLLEGE_CUP_LOCAL_ADMIN_EMAIL`, and `COLLEGE_CUP_LOCAL_ADMIN_PASSWORD` in the test process environment. Run `node --test tests/supabase/auth-local.mjs`. It uses fixed loopback destinations and exercises email confirmation, duplicate sign-up, login, session restoration, profile provisioning, direct API authorization, idempotency, affiliation and demotion. It creates disposable test accounts and keeps audit history. Run it against a disposable stack.
- Neither suite needs a service-role key. Keep passwords, session tokens and Mailpit confirmation links out of logs.
