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

## Phase 2 competition and fixture foundation

The [additive migration](../supabase/migrations/202611290002_competitions_and_fixtures.sql) creates `sports`, `competition_series`, `competitions`, `competition_sports`, and `matches`. It reuses the college and season directories and the private administrator audit trail. A series can have multiple editions in a season with distinct edition keys. Each edition has unique sport/division pairs. A composite foreign key keeps each fixture in a slot from its own edition, and a check requires distinct college participants. Optional edition dates bound fixture schedules.

Every table has RLS. Anonymous users and students can read the public catalog, published editions and their slots, and published fixtures in published editions. An active sport is publicly discoverable and a referenced inactive sport remains readable for published history. A series is visible to the public once it has a published edition. Administrators can explicitly request broader reads. `read_sports_data` applies the public filters even when called with an administrator session in public scope. Browser roles have no direct table writes.

Admin commands run in versioned transactions with the current database role, a retry UUID, and an audit record. The provenance of a new sport, series or edition comes from its trusted season, and a fixture inherits its edition's provenance. Related reference rows must agree. Admin input cannot set a demo flag.

An edition moves from draft to published to archived. A draft requires at least one valid slot before publication. A draft fixture is separately published after the edition is published. Scheduled fixtures may become live, completed, postponed or cancelled. Live fixtures may become completed, postponed or cancelled. A postponed fixture can be scheduled with a new date or cancelled. Completed and cancelled statuses are terminal. Cancellation, archiving and changes to a public schedule require a reason. Archiving hides the edition and its fixtures from public reads.

On an existing local stack, run `supabase migration list --local` and `supabase migration up --local`. Then execute the two Phase 2 catalog `INSERT` statements from [seed.sql](../supabase/seed.sql) locally, one statement at a time in Studio or with `supabase db query --file <single-statement.sql>`. The statements are idempotent and preserve existing colleges, seasons and administrators. A fresh `supabase start` loads the seed as part of initialization.

## Phase 3.1 match results

Run `supabase migration up --local` on the existing loopback stack. [The additive result migration](../supabase/migrations/202611290003_match_results.sql) introduces versioned score profiles, immutable slot pins, match result heads and immutable revisions. The earlier migration files and their existing records require no backfill. Never reset a stack to apply this migration.

A trusted database operator installs each reviewed profile version for an exact sport/division. An administrator can activate approved versions via `set_match_score_profile_active`. Score submissions pin that version to the slot on the first accepted write. Changes to rule definitions require a new version. Phase 3.1 ships with no score profiles. Official play needs approved rules and examples before installing and activating its profiles.

For the **disposable local Data API test only**, apply the Phase 2 demo catalog and choose a new division key starting with `phase32-api-` for each run. Replace `phase32-api-example` below with that key before running the statement as the local database operator in Studio. Set `COLLEGE_CUP_LOCAL_RESULTS_TEST_DIVISION` to the same key in the test process. The release starts inactive. Its simulated bounds and tie rule exist only to exercise validation.

```sql
insert into public.match_score_profiles (
  sport_id, division_key, version, score_format, units, min_score, max_score,
  allow_ties, allow_provisional, allow_final, approval_ref
)
select id, 'phase32-api-example', 1, 'integer_pair', 'Synthetic counters', 0, 9,
  false, true, true, 'Synthetic local Phase 3.2 API test'
from public.sports
where slug = 'demo-basketball' and is_demo;
```

The result API suite activates and then suspends the one-use release, confirms a disposable student account in Mailpit, and uses the existing test administrator to verify current-role enforcement. The suite archives its test edition and leaves the temporary account with the student role. It preserves the result revisions and audit history.

Phase 3.1.1 removes effective direct access for `anon`, `authenticated` and `service_role` on the four result tables. Use authorized RPCs for ordinary operations. A trusted database operator installs reviewed profile definitions. The activation RPC uses the profile list's monotonic state version. An administrator can suspend a release with a reason through `suspend_match_score_profile`. Suspension blocks writes using an existing pin while preserving historical and eligible public reads. The [hardening migration](../supabase/migrations/202611290004_match_results_hardening.sql) also checks existing heads and validates stored reason and approval text during installation.

## Phase 3.3 administrator result dashboard

On the existing local stack, use `supabase migration up --local` to add the [dashboard RPC](../supabase/migrations/202611290005_admin_match_result_dashboard.sql). It reads fixtures, latest revisions and applicable release state in one paginated operation. The function checks the current administrator role before reading and requires no change to existing tables, RLS, or their grants. It records no database state. [Request and response contract](API_CONTRACTS.md#implemented-phase-33-administrator-results)

## Phase 3.4 public result reads

Apply the [public result list migration](../supabase/migrations/202611290006_public_match_result_lists.sql) with `supabase migration up --local`. It adds a private final-only source view, the paginated public RPC and a partial covering index for published result heads. It reuses the fixture schedule, competition, slot and college references and adds no table grants or changes to existing fixture, result or profile records. [Repository and visibility contract](API_CONTRACTS.md#implemented-phase-34-public-results)

A local benchmark with 2,560 synthetic fixtures and 1,280 publicly eligible finals measured 0.40–0.97 ms for the PostgreSQL candidate selection across six filter and cursor cases. The unfiltered and cursor queries used the public schedule and final-head indexes. The competition query used the competition fixture index. A full 25-item page was about 19 KB of uncompressed JSON. The benchmark ran in a transaction and rolled back all fixture data. These figures describe the local dataset and query plans.

## Verification

- `supabase test db --local` runs the database foundation checks, including seed, FK, RLS and grant assertions.
- With the disposable stack started and a first local administrator provisioned, set `COLLEGE_CUP_LOCAL_PUBLIC_KEY`, `COLLEGE_CUP_LOCAL_ADMIN_EMAIL`, and `COLLEGE_CUP_LOCAL_ADMIN_PASSWORD` in the test process environment. Run `node --test tests/supabase/auth-local.mjs`. It uses fixed loopback destinations and exercises email confirmation, duplicate sign-up, login, session restoration, profile provisioning, direct API authorization, idempotency, affiliation and demotion. It creates disposable test accounts and keeps audit history. Run it against a disposable stack.
- Neither suite needs a service-role key. Keep passwords, session tokens and Mailpit confirmation links out of logs.

- The same `supabase test db --local` command discovers the Phase 2 pgTAP file. It checks constraints, RLS, grants, provenance, retry behavior, rollback and lifecycle transitions.
- With the same local test environment variables and demo catalog applied, run `node --test tests/supabase/competitions-local.mjs` for the Phase 2 Auth/Data API test. It creates fixture data and archives the test edition, retaining audit history. Use a disposable local stack.

- `supabase test db --local` includes `match_results.test.sql`. The tests use disposable rows in a rollback transaction and cover role checks, grants, required profiles, score ranges and formats, published visibility, immutable sequential history, idempotency, rollback and concurrency conflicts.
- With the local environment variables above and the new synthetic profile installed, run `node --test tests/supabase/match-results-local.mjs`. This checks actual PostgREST grants, student and guest visibility, provisional and final publication, corrections, receipt retries, profile suspension, and denial of admin operations on a demoted session.
- The hardening pgTAP file covers effective grants under `service_role`, whitespace checks, revision pointers, rollback after intermediate writes, the activation version and suspension.
- For separate-session checks on the loopback stack, install the test-only client with `npm install --prefix node_modules/.phase31-tools --no-package-lock --no-audit --no-fund --ignore-scripts pg@8`. Set `COLLEGE_CUP_LOCAL_DB_TEST_PASSWORD` to the local operator database password in the test process, then run `node --test tests/supabase/match-results-concurrency.mjs`. The PostgreSQL port defaults to `54322`. Set `COLLEGE_CUP_LOCAL_DB_TEST_PORT` when using an alternate loopback port. The suite requires the demo catalog, observes real blocking sessions, and archives its synthetic editions, deactivates their profiles and demotes its disposable administrators afterward.
- The dashboard pgTAP file checks role restrictions, filtering, pagination across a full count, pin resolution, and final-score projection. The result Data API suite also exercises the dashboard for anonymous, student, and administrator sessions.
- `public_match_results.test.sql` covers anonymous and student parity, final visibility, private fields, filters and tied-time pagination. The same local result API suite also verifies the public endpoint across anonymous, student and administrator sessions.
