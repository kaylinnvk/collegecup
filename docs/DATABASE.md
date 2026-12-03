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

## Phase 4.1 championship award foundation

The [award foundation migration](../supabase/migrations/202611290007_award_foundation.sql) adds private sports and academic award tables. Apply it on an existing local stack with `supabase migration up --local`. It seeds no scoring rules or points and leaves personal point transactions and Phase 0–3 grants unchanged. Sports evidence references exact published match revisions. Academic evidence links to a separately identified competition and reviewed outcome version. Slot reservations, sealed outcome groups and append-only credit/reversal entries use `NUMERIC(18,6)`. Guests, students, administrators using browser credentials, and `service_role` have no direct table access. Publication RPCs and standings are later phases. [Implemented design](architecture/PHASE4_DATABASE_DESIGN.md#implemented-phase-41-foundation)

## Phase 4.2 award management

Apply `202611290007`, [award management `202611290008`](../supabase/migrations/202611290008_award_management.sql), and [commit validation `202611290009`](../supabase/migrations/202611290009_award_commit_validation.sql) in order with `supabase migration up --local`. Run against the local project only. The migrations add private workflow candidates and scope policy, expose the [administrator-only SQL contract](architecture/PHASE4_API_CONTRACTS.md#implemented-phase-42-award-rpcs), and preserve private grants during deferred commit validation. They install no official or demo scoring schedule.

Trusted configuration follows the database operator pattern. Use the local demo season and opt into `demo_same_admin` for a test scope. Set the current administrator claim in the operator transaction, create a draft `rule_releases` row and its `placement_values`, then explicitly approve and activate the release. Register an eligible and completed `award_competitions` row and its `award_scopes`, college eligibility, and `award_slots`. Set the private `scope_publication_policy` to `academic`, a `decisive_match` with one configured fixture ID, or `tournament` with its entire fixture manifest. Official scopes require `independent` review and a trusted `authorization_ref`. Official academic scopes also require `academic_standard_ref`. Never copy illustrative demo values into an official release.

For reproducible demo setup and verification, use `tests/supabase/award-management-local.mjs` with the seeded local catalog and a local administrator. The test provisions isolated synthetic policies and releases, calls actual Auth/Data API endpoints, and runs separate PostgreSQL transactions. It retires its temporary rule releases, archives its synthetic sports editions, and demotes its disposable administrator accounts. Published test history is retained in the demo season. Install the optional `pg` client using the command below, set the three `COLLEGE_CUP_LOCAL_*` API variables and `COLLEGE_CUP_LOCAL_DB_TEST_PASSWORD`, then run `node --test tests/supabase/award-management-local.mjs`. The PostgreSQL port defaults to `54322` and can use `COLLEGE_CUP_LOCAL_DB_TEST_PORT` for a local relay.

## Phase 4.3 award evidence reconciliation

Apply [migration `202611290010`](../supabase/migrations/202611290010_award_reconciliation.sql) after Phase 4.2. Published points stay posted while a current internal match revision or approved academic evidence successor needs review. Authorized administrators use the derived, paginated queue and explicitly confirm, reverse or replace a whole group. Phase 4.3 provides a private readiness helper for future certification. The existing public result read intentionally remains independent. [RPC contract](architecture/PHASE4_API_CONTRACTS.md#implemented-phase-43-reconciliation-rpcs) · [Private readiness helper](architecture/PHASE4_STANDINGS_DESIGN.md#implemented-phase-43-readiness-contract)

A rollback-only local benchmark concentrated 1,200 active groups and 400 outstanding reviews across 40 synthetic fixtures in one competition. The reverse evidence lookup used `award_match_evidence_revision` and took 0.04 ms for 10 rows. PostgreSQL took 329 ms and 272 ms to select the first two 25-item pages with one lookahead row. The first RPC call took 530 ms including the local relay and returned about 28 KB of JSON. The equivalent internal outstanding check took 2.03 ms with a match present. Both page plans used the active-position index, and the first used the scoped-group index. Broad queues still evaluate candidates before filtering by derived review reasons. Prefer season or competition filters and measure that cost again before introducing a projection. All benchmark data rolled back.

## Phase 4.4 standings and certification

Phase 4.1–4.4 SQL is implemented. Official scoring and eligibility approvals are pending, and Phase 4.5 covers repository and frontend integration. Trusted maintenance creates draft plans, target selectors, slot membership and rosters. Separate audited approval and activation actions capture sports attribution and require the next active plan to have a strictly higher version. See the [certification migration](../supabase/migrations/202611290011_championship_certification.sql), [readiness hardening migration](../supabase/migrations/202611290012_certification_readiness_hardening.sql), and [Phase 4.4 SQL contract](architecture/PHASE4_API_CONTRACTS.md#implemented-phase-44-standings-and-certification-rpcs).

Certification requires `READ COMMITTED`. It rejects other transaction isolation levels with `PT422` before writing. It uses the shared role, request and per-season plan locks. It holds a scope-catalog `SHARE` lock, locks editions before their relevant sport slots, then locks award scopes, rule and policy rows, eligibility and fixture heads before rereading inputs. The immutable basis retains ledger and batch IDs and approved sports attribution. Reconciliation on groups occupying required positions blocks certification. Optional-only groups remain in the applicable posted totals and private evidence basis. Historic snapshots stay immutable. Official history is administrator-only and authenticated users can read synthetic history.

For sports opportunities approved before `202611290012`, the original attribution may be unknowable from the current catalog. Readiness returns `sportAttributionChanged` with a null approved value for these opportunities. Configure and approve a higher plan version to establish the current attribution. Prior certifications remain available through the historical RPCs.

A rollback-only development benchmark used eight colleges, 120 sports/academic award scopes and 240 required positions with no outstanding reviews. Across three `EXPLAIN ANALYZE` samples, the negative reconciliation check took 73–74 ms, live standings 223–249 ms, and readiness 226–235 ms. Response sizes were about 2.6 KB and 56 KB for standings and administrator readiness respectively. Readiness includes the opportunity details and evaluates the evidence even when nothing is outstanding. These are server measurements for the synthetic workload. All benchmark rows rolled back.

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
- `award_foundation.test.sql` covers immutable releases, evidence, tie rounding and reservations, full reversals, replacement, and effective API-role privileges in a rollback transaction. With the migrations and local seed loaded, use `supabase test db --local` or run the pgTAP files directly against local PostgreSQL with a test operator account and verify each TAP plan. Use a disposable database for a clean migration replay.
- `award_management.test.sql` covers lifecycle, review independence, current evidence, calculation, receipt replay, atomic rollback and access. Use a freshly replayed and seeded database for the complete pgTAP suite. The award Data API test verifies live behavior and observes real blocked PostgreSQL sessions for publication, request replay, correction, reversal, replacement, demotion and retirement races.
- The same pgTAP and [local award API suite](../tests/supabase/award-management-local.mjs) cover Phase 4.3. Run `node --test tests/supabase/award-management-local.mjs` with the local settings above. The live suite exercises independent PostgreSQL sessions for reconciliation races and uses disposable demo fixtures. Use a dedicated local verification stack for running live tests repeatedly because immutable demo history is retained.
- `championship_certification.test.sql` exercises Phase 4.4 in a rollback transaction. `node --test tests/supabase/championship-certification-local.mjs` runs real Auth/Data API and separate PostgreSQL session tests. Use the local Auth variables and `COLLEGE_CUP_LOCAL_DB_TEST_PASSWORD` from the existing live suite. The optional `COLLEGE_CUP_LOCAL_DB_TEST_PORT` defaults to `54322`. The live suite retires synthetic rules and archives its sports edition while retaining immutable demo records.
- The official historical visibility test uses a separate database on the running local Docker Supabase PostgreSQL instance. With the same local database password and optional port, run `node tests/supabase/run-certification-history-local.mjs`. Set `COLLEGE_CUP_LOCAL_DOCKER_HOST` to the Docker Desktop Linux named pipe or local Unix socket if the default socket is unavailable. The runner uses the existing local Auth and PostgREST images, publishes their test ports on loopback, replays migrations in a newly named database, and provisions only synthetic accounts and an academic no-award season. It stops the temporary containers and drops that database after the test. The existing Auth service and project data are outside the fixture.
