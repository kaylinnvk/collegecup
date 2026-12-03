# College Cup frontend and backend contracts

**Status:** Phase 1 accounts, Phase 2 competitions, Phase 3.3 administrator results, Phase 3.4 public result reads, and Phase 4.1–4.4 award and standings SQL are implemented. Phase 4.5 repositories and frontend integration are pending. Official scoring and eligibility approvals are pending. See [Database design](architecture/DATABASE_DESIGN.md), [Auth and security](architecture/AUTH_SECURITY_DESIGN.md), and [Open decisions](architecture/OPEN_DECISIONS.md).

## Implemented Phase 1 account slice

The registry supplies compatible mock and Supabase Auth, profile, and account-admin repositories. Auth implements sign-up with confirmation, sign-in, sign-out, session summaries, current profile, and a session change subscription. The profile repository also exposes the public college directory for onboarding. The account-admin slice exposes `listUsers(filter?)`, `listPendingAffiliations(cursor?)`, `verifyAffiliation`, and `updateUserRole`. Only affiliation review has admin UI in this phase. The queue cursor contains the last request timestamp and profile ID. A forbidden queue read hides the cached records, evicts that queue, and refreshes the signed-in profile. Errors use the shared error codes, with UI translation keys selected by code. No data returned by an unavailable Supabase repository is replaced by mock data. Password recovery, a general user-management UI and audit browsing remain future work. [Local setup and security](DATABASE.md) · [Implemented interfaces](../src/data/contracts/index.ts)

## Current interfaces at `c4fef75`

React 19 and TanStack Query already call async repositories. The registry wires every repository to mocks and throws in Supabase mode. `getSupabaseClient()` is an unused factory. No frontend calls Supabase Auth, table operations or RPCs. There is no custom HTTP server. Generic event records and personal points retain their separate contracts. [Interfaces](../src/data/contracts/index.ts) · [Mocks](../src/data/adapters/mock.ts) · [Adapter registry](../src/data/adapters/index.ts) · [Supabase stub](../src/data/adapters/supabase.ts)

| Interface                | Existing methods                                                                                                                  | Disposition                                                                                                                                                                               |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AuthRepository`         | `getCurrentUser()`, `switchDemoRole(role)`                                                                                        | Keep async identity lookup and add session operations. Keep role switching available only in an explicitly mock-only extension.                                                           |
| `ChampionshipRepository` | `getRankings()`, `getCollege(slug)`, `listTransactions(userId)`, `listStandings(seasonId, competitionId?)`                        | Preserve legacy callers until migrated. New scoped standings calls separate season totals and edition totals. Move personal history consumers to the personal read boundary when updated. |
| `SportsRepository`       | `listSports()`, `listCompetitions()`, `listMatches(competitionId?)`, `getMatchResult(matchId)`, `listAnnouncements(collegeSlug?)` | Keep sports catalog, matches, competitions and results together. Widen reads through filters during rollout. Announcements get their own audience-aware read boundary.                    |
| `EventsRepository`       | `listEvents()`, `getEvent(id)`, `register(eventId, userId)`, `verifyAttendance(registrationId)`, `submitResult(eventId, payload)` | Keep separate. Only event reads feed pages. Mock registration is in-memory, and attendance/result writes throw unimplemented errors.                                                      |
| `PointsRepository`       | `award({userId, eventId, action, idempotencyKey, correctionOf?})`                                                                 | Legacy personal points. Distinct from college awards. Its input differs from the existing SQL personal RPC.                                                                               |
| `StudentRepository`      | `getStats(userId)`, `getHistory(userId)`                                                                                          | Preserve personal activity behavior. User identity for private production reads must come from Auth.                                                                                      |

The legacy helper calculates the simulated 60/40 score from achievement and participation components on a 0–100 scale. Personal mock awards use defaults defined in the code. Neither is the sports-first standings rule. The sports MVP aggregates published college awards with compensations under the product rules. [Product spec](../PRODUCT.md)

## Phase 0–1 integration decisions

The [MVP authorization decisions](architecture/OPEN_DECISIONS.md#settled-phase-01-decisions) are in effect for the Phase 0–1 foundation. Existing legacy interfaces and mocks stay separate from sports.

- **A · Points and championship.** Browser clients, including signed-in administrators, cannot execute the legacy `award_points` RPC or write personal point transactions directly. The current read policy allows the recipient or an administrator to read those transactions. Keep college championship awards separate and build future writes through authorized, audited server or database operations. The mock points adapter supplies demo data only.
- **B · Events and organizer.** Keep approved legacy events public and use admin-scoped reads for broader event access. The organizer role grants no extra event-owned reads or browser writes to events, registrations, attendance, or results. Organizer panels and persistent registration or attendance flows need separately defined authorized backend operations. The current Supabase events adapter is unavailable, even where SQL reads exist.
- **B/C · Admin routes.** `/admin/users` is the administrator-only affiliation review screen and `/admin/events` is an administrator-only placeholder for future event management. Reuse the current session/profile contract and enforce future privileged work in the database or server. Feature ownership remains in [FEATURE_OWNERSHIP.md](../FEATURE_OWNERSHIP.md).

## Repository structure and compatibility

Use `auth` for SDK/session operations, `profile` for the user's own profile and affiliation request, `sports` for catalog/edition/fixture/result reads, `championship` for seasons/colleges/standings, `announcements` for scoped notice reads, and `admin` for privileged commands and private views across these domains. The admin repository may be organized by operation group internally. It supplies a single write boundary. Explicit admin-scope reads on the shared sports and announcement interfaces reuse the same projections and validation logic as public reads. Existing `events`, `points`, and `student` remain separate.

Adapters map generated snake_case PostgreSQL row/RPC types to camelCase application models and audience-appropriate DTOs. Components never import generated database types or the Supabase client. Public DTOs omit actors, internal notes, write versions, hashes, permissions infrastructure and tokens. Admin DTOs add required versions and moderation fields. Fixtures and enums shared across pages live behind existing feature/public boundaries.

Roll out behind the present adapter seam. Keep the existing mock and legacy signatures working until their callers are moved. Use compatibility overloads or additive aliases during that period. Adapt new mock reads from one set of stable demo records, marked `isDemo`, with UUID-shaped IDs for new sports/auth contracts and an explicit map at legacy boundaries. Keep old `demo-*` links resolvable within their old mock routes during transition. Test the mock and Supabase adapters against shared interface behavior. Supabase errors propagate through the typed contract without a mock fallback.

## Implemented Phase 2 competition slice

The [sports contract](../src/data/contracts/sports.ts) defines the actual inputs, read DTOs and runtime validation for both adapters. The Phase 2 admin command input types are inferred from `sportsWrites`. The larger models and operation matrix below describe the proposed later-phase API.

| Area           | `repositories.sports` reads                                      | `repositories.admin` writes                                                          |
| -------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Reference data | `listSports`, `getSport`, `listCompetitionSeries`, `listSeasons` | `createSport`, `updateSport`, `createCompetitionSeries`, `updateCompetitionSeries`   |
| Editions       | `listCompetitions`, `getCompetition` (includes `sportSlots`)     | `createCompetition`, `updateCompetition`, `publishCompetition`, `archiveCompetition` |
| Fixtures       | `listMatches`, `getMatch`                                        | `createMatch`, `updateMatch`, `updateMatchStatus`                                    |

Reads default to public scope. Admin consumers pass `scope: 'admin'` and must have the current database administrator role. Public reads omit write versions and hide draft and archived editions, their slots, and any fixture whose edition or own visibility is unpublished. Visible detail lookups return null when absent. Edition lists filter by season, sport and publication state. Fixture lists filter by edition, season, college, match state and date bounds. Lists return `{ items, nextCursor }`, with 25 rows by default and a maximum of 100. Treat the cursor as opaque and reuse the same filters and scope. Paging uses an offset with deterministic ordering and can shift while the underlying list changes.

```ts
const editions = await repositories.sports.listCompetitions({ seasonId, limit: 25 });
const edition = await repositories.sports.getCompetition({ id: competitionId });
const slots = edition?.sportSlots ?? [];
const fixtures = await repositories.sports.listMatches({ competitionId });
const fixture = await repositories.sports.getMatch({ id: matchId });
```

Use `/competitions`, `/competitions/:id` and `/matches/:id` for these reads. `/events/:id` retains its legacy event behavior. Developer A owns future championship presentation and can consume these reads through the shared registry. The admin screens use `/admin/catalog`, `/admin/competitions` and `/admin/matches`.

Edition creation and updates carry the desired `sportSlots` collection, including existing slot IDs when editing. Slots referenced by fixtures cannot be removed or reassigned. A new fixture is a draft, and an administrator explicitly publishes it after publishing its parent edition. `updateMatch` handles ordinary edits and rescheduling, with a reason required for a published schedule change. `updateMatchStatus` handles postponement, reopening a postponed fixture, and cancellation. Publication and operational status are separate. A completed fixture records a status only.

Edits use `expectedVersion`. Commands use a UUID `requestId` for retries and accept the same key for an identical request. Provenance comes from persisted season and edition data. The server rejects an input containing `isDemo` and validates related series, sport and college provenance. Both adapters report validation, authorization and conflict failures through `RepositoryError`. Supabase failures propagate through the repository.

Use public query keys under `['sports-content', ...]` and admin query keys under `['admin', actorId, 'sports-management', ...]`, with relevant scope, filters, IDs and cursors. A successful mutation invalidates both families. A forbidden mutation clears the actor's admin sports cache and refreshes the current profile.

## Implemented Phase 3.1 result RPCs

This section describes the database endpoints after Phase 3.1.1. Phase 3.2 wraps these endpoints in the result repository below. Match summary projections and result pages remain future integration.

| RPC                                                                                  | Scope and behavior                                                                                                                                                                          |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read_match_result(p_match_id, p_scope = 'public')`                                  | Public returns the current final projection or null. Admin scope adds the result version, latest revision, eligible visible result and update time.                                         |
| `list_match_result_revisions(p_match_id, p_before_revision_no = null, p_limit = 25)` | Administrator-only. Returns newest first, an exclusive revision cursor and a limit of 1–100. Returns a JSON array.                                                                          |
| `list_match_score_profiles(p_sport_id, p_division_key)`                              | Administrator-only. Returns exact sport/division versions, newest first, with SQL field names plus `is_demo`, `activation_state_version`, and nullable `suspended_at`.                      |
| `save_match_score(p_request_id, p_input)`                                            | Administrator-only. Accepts the `SaveMatchScore` fields below; appends a draft or eligible provisional revision.                                                                            |
| `publish_match_result(p_request_id, p_input)`                                        | Administrator-only. Accepts the `PublishMatchResult` fields below; copies the newly validated latest score to a final revision.                                                             |
| `correct_match_result(p_request_id, p_input)`                                        | Administrator-only. Accepts the `CorrectMatchResult` fields below and requires a reason. Returns the new result head.                                                                       |
| `set_match_score_profile_active(p_request_id, p_input)`                              | Administrator-only. Activates an approved, unsuspended release or deactivates the current release. Returns a `ScoreProfileChange`.                                                          |
| `suspend_match_score_profile(p_request_id, p_input)`                                 | Administrator-only. Requires a nonblank reason up to 300 characters. Suspends the exact release, deactivating it if active. Returns a `ScoreProfileChange` with `suspendedAt` and `reason`. |

```ts
interface ScoreProfileActivationInput {
  profileId: UUID;
  expectedActivationStateVersion: number;
  isActive: boolean;
}
interface ScoreProfileSuspensionInput {
  profileId: UUID;
  expectedActivationStateVersion: number;
  reason: string;
}
interface ScoreProfileChange {
  profileId: UUID;
  profileVersion: number;
  previousActiveVersion: number | null;
  isActive: boolean;
  activationStateVersion: number;
}
interface ScoreProfileSuspension extends ScoreProfileChange {
  suspendedAt: Instant;
  reason: string;
}
```

Use the list response's `activation_state_version` for `expectedActivationStateVersion`. The counter starts at zero for an unchanged sport/division, including existing scopes with an already active release. It advances on every activation, deactivation and suspension, even when the active release returns to an earlier version or there is no active release. New requests using the old `expectedActiveVersion` field are rejected. Receipts created before the migration still replay their original response. Refresh the profile list after an upgrade or a stale-state `PT409`.

Each write receives its UUID request ID as `p_request_id`, separate from `p_input`. The input result version is zero at creation and equals the latest revision number afterward. The fixture version is independent and does not change on a score write. The client cannot supply a profile or demo flag. A repeated actor/action/request ID with the same payload returns the original receipt. Changed payloads and stale versions return `PT409`. Invalid or ineligible scores and unsupported profiles return `PT422`, and unknown write targets return `PT404`. Admin scopes require the current database role and return `PT403` to a signed-in caller without it. An unauthenticated request for admin scope receives `PT401`. Write execution is restricted to authenticated roles at the grant boundary.

The public result has `matchId`, `revisionNo`, `kind: 'published'`, `homeScore`, `awayScore`, `recordedAt` and `isDemo`. The admin latest revision and history also include `previousRevisionNo`, `profileId`, `profileVersion`, `recordedBy`, `reason` and nullable `publishedAt`. Use `recordedAt` for the server recording time of any score snapshot. A provisional `visible` result is available only in admin scope while the fixture meets its live and publication conditions. Corrections return the head without award data.

New score saves, final publication and corrections return `PT409` if the slot's pinned release is suspended. Read behavior and prior receipt replays remain available to their original authorized scopes. A different active release only applies to new pins.

## Implemented Phase 3.2 result repository

`repositories.results` uses the authenticated Supabase client when Supabase mode is active. It uses an in-memory adapter in mock mode. The [result DTO module](../src/types/matchResults.ts) defines and validates the implemented public and administrator shapes. Both use `kind`, `revisionNo` and `recordedAt`. The Phase 2 static demo scores keep their separate legacy contract for existing consumers.

| Repository method                                         | RPC and scope                                                                                 |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `getPublishedResult(matchId)`                             | `read_match_result` with `p_scope: 'public'`, even with an administrator session              |
| `getAdminResult(matchId)`                                 | `read_match_result` with `p_scope: 'admin'`                                                   |
| `listResultHistory({ matchId, beforeRevisionNo, limit })` | `list_match_result_revisions`, with an optional exclusive cursor and optional limit           |
| `listScoreProfiles({ sportId, divisionKey })`             | `list_match_score_profiles`, maps SQL names to camel case                                     |
| `saveMatchScore(input)`                                   | `save_match_score`, for a draft or eligible provisional score                                 |
| `publishMatchResult(input)`                               | `publish_match_result`, with the selected latest revision                                     |
| `correctMatchResult(input)`                               | `correct_match_result`, with a reason                                                         |
| `setScoreProfileActive(input)`                            | `set_match_score_profile_active`, with the release ID and activation state version            |
| `suspendScoreProfile(input)`                              | `suspend_match_score_profile`, with the exact release ID, activation state version and reason |

Unknown or invisible public detail returns null. The individual operation accepts only a single match ID. Administrator detail can include the latest draft and an eligible visible provisional snapshot. History is a newest-first array. `ResultMutationReceipt` is the exact administrator result snapshot returned by a result write. It includes the pinned profile ID and version on its latest revision. Save, publish and correction inputs cannot select a profile. The server resolves the slot pin. The adapter passes `requestId` as `p_request_id` without regenerating it and sends the remaining fields in `p_input`.

`MatchResultRepositoryError` extends `RepositoryError` with an optional `reason` and `databaseCode`. Select `student:results.errors.<reason>` when a reason is available, or use the shared account error messages for the base code. Both English and Chinese resources define result-specific messages. Client validation can identify malformed scores and missing correction reasons. The mock also identifies the exact lifecycle, stale-version, request-reuse and suspension failures. PostgreSQL uses the same `PT409` for several of those cases and the same `PT422` for multiple validation failures. The Supabase adapter retains the code and reports a combined reason without guessing. Invalid response shapes are internal errors.

The mock shares the fixture state and freezes scored fixture identity in the same way as the SQL. Its seeded rule values are simulations for the demo open slot. Results start empty, and the adapter preserves pins, version checks, history and request receipts only in memory. Supabase mode persists those operations through the database.

## Implemented Phase 3.3 administrator results

`/admin/results` and `/admin/results/:matchId` require the administrator route guard and current database administrator role. Links are also available from the admin overview and fixture management.

The dashboard calls `repositories.results.listAdminDashboard(filters)`. Its SQL operation is `read_admin_match_result_dashboard(p_filters jsonb)`. Supported filters are `seasonId`, `competitionId`, `sportId`, `collegeId`, `matchId`, `status`, `search`, `cursor`, and `limit`. Search is case-insensitive against English and Chinese college names, fixture key, or match UUID. Result statuses are `none`, `draft`, `provisional`, and `published`. `cursor` is an integer offset. The default page size is 25 and the limit is 100. Results order by scheduled time and match ID, with unscheduled fixtures last.

The response is `{ items, counts, nextCursor }`. Items include the fixture, bilingual competition and sport labels, division, latest revision status, final score (or null), and the applicable release ID, pin and eligibility flags. The summary can identify a shared slot pin even before an individual match has a result. It omits revision actors, correction reasons and audit receipts. Counts cover the full filtered set. Eligible means a published live fixture with provisional approval, or a published completed fixture with final approval, under a published edition. Awaiting counts eligible fixtures with no result or a draft. Review counts fixtures with existing results and a suspended pin. Counts for provisional and published results use the latest revision kind.

The detail view uses `getAdminResult`, `listResultHistory`, and `listScoreProfiles` for the selected match. Score inputs follow the applicable profile's bounds and tie policy. Eligible live fixtures can save provisional scores and eligible completed fixtures can save drafts for publication. Final publication and corrections require confirmation. The view reuses a request ID for an identical retry during the same visit, preserves optimistic versions, and refreshes on conflicts. Score profile actions can activate, deactivate or suspend a release already defined by the operator. Authorization failures hide private UI and refresh the role.

## Implemented Phase 3.4 public results

Use `repositories.results.getPublishedResult(matchId)` on `/matches/:id`. The match route may continue using `sports.getMatch({ id })` for public fixture details. A result of null means no public final is available. Keep the existing schedule read for fixtures that have not finished.

Use `repositories.results.listPublishedResults({ competitionId })` for the result list on `/competitions/:id`. The same method can filter by `seasonId`, `sportId` and `collegeId`, or combine those filters. A college can be either participant. The optional fixture `status` accepts the existing match enum. Only `completed` can match a public final. The method calls `list_published_match_results(p_filters jsonb)` once for the whole page.

`PublicResultPage` contains `items: PublicResultItem[]` and a nullable `nextCursor`. Each item contains `competition: { id, title }`, `sport: { id, name }`, `division: { key, name }`, `homeCollege` and `awayCollege` with public IDs, slugs and names, `scheduledAt`, nullable `venue`, and `result: PublicMatchResult`. Names, titles, and venues use the bilingual object. Division names are nullable. `result.matchId` is the fixture ID and stable display key. `result.recordedAt` timestamps the current final revision, including corrections. Use `result.isDemo` to label simulations.

The default page size is 25 and the allowed range is 1–100. Sorting is newest scheduled fixture first, then descending match UUID. Send the returned `nextCursor` unchanged as `cursor` with the same filters. PostgreSQL compares `scheduledAt` and `matchId` together, so fixtures with the same time stay on distinct pages. A null cursor means there is no further page. The response is a current view, so concurrent publication and archival may change the rows available on later requests.

The database requires a published final revision, a completed and published fixture, and a published edition. Guest, student and administrator sessions all get the same public projection. Internal profiles, actors, reasons, receipts and history stay out of the response. Empty pages are successful reads. Invalid filters or cursors reject with `VALIDATION_ERROR`; transport and response errors reject through `RepositoryError`. Supabase errors propagate to the caller.

### Developer A integration handoff

On the competition detail route, render a page of results with one list call and link rows to `/matches/:id` using `result.matchId`. On the individual match route, pair the existing fixture query with the single-result read keyed by the route ID. The public routes and presentation are unchanged by this backend work.

```ts
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { repositories } from '@/data/adapters';
import { publicResultKeys, type PublicResultCursor } from '@/data/contracts/publicMatchResults';

const filters = { competitionId, limit: 25 };
const publishedResults = useInfiniteQuery({
  queryKey: publicResultKeys.list(filters),
  initialPageParam: undefined as PublicResultCursor | undefined,
  queryFn: ({ pageParam }) =>
    repositories.results.listPublishedResults({ ...filters, cursor: pageParam }),
  getNextPageParam: (page) => page.nextCursor ?? undefined,
});
const publishedScore = useQuery({
  queryKey: publicResultKeys.detail(matchId),
  queryFn: () => repositories.results.getPublishedResult(matchId),
});
```

Keep the page cursor in `pageParam` and omit it from the cache key. Successful final publication and correction invalidate `publicResultKeys.all`. Fixture and edition mutations already invalidate the parent `['sports-content']` family, which also refreshes result queries after visibility changes such as archiving an edition.

## Implemented Phase 4.2 award management

Administrator-only database RPCs cover calculation, draft, submit, review, publication, full reversal and atomic replacement. The chapter titled Standings and awards below describes the Phase 4.5 repository proposal. For exact SQL payloads, responses, pagination and errors, see the [implemented Phase 4.2 contract](architecture/PHASE4_API_CONTRACTS.md#implemented-phase-42-award-rpcs).

## Implemented Phase 4.3 award evidence reconciliation

Administrator-only SQL RPCs list evidence review cases, create and approve academic successors, and confirm, reverse, or replace an active award group. [Implemented Phase 4.3 contract](architecture/PHASE4_API_CONTRACTS.md#implemented-phase-43-reconciliation-rpcs). No championship repository or standings integration is included in this phase.

## Implemented Phase 4.4 standings and certification

The database returns live posted totals, administrator readiness, and immutable certified standings for validated season, domain, sport and competition scopes. Certification requires a fresh review token and a `READ COMMITTED` transaction. An approved plan retains its sport attribution and a changed attribution requires a new plan version. Signed-in users can read synthetic history. Official historical list and detail require current administrator privileges. See the [Phase 4.4 selectors, DTOs and RPCs](architecture/PHASE4_API_CONTRACTS.md#implemented-phase-44-standings-and-certification-rpcs).

## Application models and DTOs

`UUID` and `Instant` below document validated strings. Parse ISO 8601 input with explicit offset, normalize returned timestamps to UTC, and display campus dates in `Asia/Shanghai`. Optional filters are omitted unless supplied. Nullable fields use JSON null. Sort lists deterministically with ID as a tiebreaker. For proposed operations using `PageInput`, the cursor is opaque and tied to an unchanged filter/sort, and the proposed limit defaults to 25 rows with a maximum of 100. Phase 1 user listing has its own fixed pagination. Missing visible detail is null. A null array response is invalid. DTOs here are interface examples for discussion.

```ts
type UUID = string;
type Instant = string;
type Role = 'student' | 'organizer' | 'administrator';
type PublicationStatus = 'draft' | 'published' | 'archived';
type MatchStatus = 'scheduled' | 'live' | 'completed' | 'postponed' | 'cancelled';
type ResultKind = 'draft' | 'provisional' | 'published';
type Audience = 'university' | 'college';
type PublicScope = 'public';
type AdminScope = 'admin';
interface Bilingual {
  en: string;
  zh: string;
}
interface PageInput {
  limit?: number;
  cursor?: string;
}
interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

interface College {
  id: UUID;
  slug: string;
  name: Bilingual;
  isDemo: boolean;
}
interface Season {
  id: UUID;
  name: string;
  startsAt: Instant;
  endsAt: Instant;
  isActive: boolean;
  isDemo: boolean;
}
interface Sport {
  id: UUID;
  slug: string;
  name: Bilingual;
  isDemo: boolean;
}
interface CompetitionSeries {
  id: UUID;
  slug: string;
  title: Bilingual;
  isDemo: boolean;
}
interface SportSlot {
  id: UUID;
  sport: Sport;
  divisionKey: string;
  divisionName: Bilingual | null;
}
interface Competition {
  id: UUID;
  seasonId: UUID;
  seriesId: UUID;
  editionKey: string;
  title: Bilingual;
  sportSlots: SportSlot[];
  startsAt: Instant | null;
  endsAt: Instant | null;
  publishedAt: Instant;
  updatedAt: Instant;
  isDemo: boolean;
}
interface CompetitionAdmin extends Omit<Competition, 'publishedAt'> {
  publishedAt: Instant | null;
  status: PublicationStatus;
  version: number;
}
interface MatchResult {
  matchId: UUID;
  revisionNo: number;
  kind: 'provisional' | 'published';
  homeScore: number;
  awayScore: number;
  recordedAt: Instant;
  isDemo: boolean;
}
interface ScoreRevision {
  revisionNo: number;
  kind: ResultKind;
  homeScore: number;
  awayScore: number;
  recordedAt: Instant;
  reason: string | null;
}
interface MatchResultAdmin {
  matchId: UUID;
  version: number;
  latest: ScoreRevision;
  visible: MatchResult | null;
  updatedAt: Instant;
}
interface Match {
  id: UUID;
  competitionId: UUID;
  competitionSportId: UUID;
  fixtureKey: string;
  homeCollege: College;
  awayCollege: College;
  scheduledAt: Instant | null;
  venue: Bilingual | null;
  status: MatchStatus;
  score: MatchResult | null;
  updatedAt: Instant;
  isDemo: boolean;
}
interface MatchAdmin extends Match {
  version: number;
  visibility: PublicationStatus;
  publishedAt: Instant | null;
}
interface CollegeAward {
  id: UUID;
  seasonId: UUID;
  competitionId: UUID;
  competitionSportId: UUID | null;
  collegeId: UUID;
  matchId: UUID | null;
  resultRevisionNo: number | null;
  awardSlot: string | null;
  state: 'draft' | 'published';
  points: number;
  reason: string;
  sourceRef: string;
  correctionOf: UUID | null;
  publishedAt: Instant | null;
  updatedAt: Instant;
  version: number;
  requiresReview: boolean;
  isDemo: boolean;
}
interface Standing {
  college: College;
  points: number | null;
  rank: number | null;
}
interface Standings {
  seasonId: UUID;
  competitionId: UUID | null;
  rows: Standing[];
  updatedAt: Instant | null;
  isComplete: boolean;
  isDemo: boolean;
}
interface Announcement {
  id: UUID;
  audience: Audience;
  collegeId: UUID | null;
  competitionId: UUID | null;
  title: Bilingual;
  body: Bilingual;
  pinned: boolean;
  publishedAt: Instant;
  isDemo: boolean;
}
interface AnnouncementAdmin extends Omit<Announcement, 'publishedAt'> {
  publishedAt: Instant | null;
  status: PublicationStatus;
  version: number;
}
interface UserProfile {
  id: UUID;
  displayName: string;
  role: Role;
  collegeId: UUID | null;
  affiliationVerifiedAt: Instant | null;
  requestedCollegeId: UUID | null;
  affiliationRequestedAt: Instant | null;
  updatedAt: Instant;
  version: number;
}
interface SessionInfo {
  userId: UUID;
  expiresAt: Instant | null;
}
type SignUpOutcome =
  { state: 'confirmation_required' } | { state: 'signed_in'; session: SessionInfo };
interface AuditEntry {
  id: UUID;
  actorId: UUID | null;
  action: string;
  entityType: string;
  entityId: UUID;
  occurredAt: Instant;
  changes: Record<string, string | number | boolean | null>;
}
interface AdminOverview {
  season: Season | null;
  live: MatchAdmin[];
  upcoming: MatchAdmin[];
  recentResults: MatchResultAdmin[];
  pendingAwards: number;
  awardsNeedingReview: number;
  pendingAffiliations: number;
  asOf: Instant;
}
interface ResultCorrection {
  result: MatchResultAdmin;
  affectedAwardIds: UUID[];
}
```

`MatchResult.recordedAt` is the selected revision’s server `created_at`, for both provisional and final scores. It timestamps that score snapshot. `MatchAdmin.score` may show the eligible provisional revision, and the admin result read also exposes the latest revision for editing. Public queries return final scores only pending the [provisional visibility decision](architecture/OPEN_DECISIONS.md#decisions-for-abc). If provisional display is approved, both match and result reads must enforce live/published eligibility. Public competition status is implicit in the visibility filter. Standings have one envelope for a season or edition, with the selected scope ID, completeness/update metadata and the college identity on each row. Public notice links to hidden editions return null. `requiresReview` applies to published, unreversed base awards citing an older result. `isDemo` derives from the relevant scope for aggregates and parent content for match results.

```ts
interface SignUp {
  email: string;
  password: string;
}
type SignIn = SignUp;
interface RecoveryRequest {
  email: string;
}
interface SetRecoveredPassword {
  password: string;
}
interface Mutation {
  requestId: UUID;
}
interface VersionedId extends Mutation {
  id: UUID;
  expectedVersion: number;
}
interface ReasonedId extends VersionedId {
  reason: string;
}
interface UpdateProfile extends VersionedId {
  displayName: string;
}
interface RequestAffiliation extends VersionedId {
  collegeId: UUID;
}
interface VerifyAffiliation extends ReasonedId {
  collegeId: UUID;
  decision: 'approve' | 'reject';
}
interface UpdateUserRole extends ReasonedId {
  role: Role;
}

interface SlotInput {
  id?: UUID;
  sportId: UUID;
  divisionKey: string;
  divisionName: Bilingual | null;
}
interface CompetitionFields {
  title: Bilingual;
  startsAt: Instant | null;
  endsAt: Instant | null;
  sportSlots: SlotInput[];
}
interface CreateCompetition extends Mutation, CompetitionFields {
  seasonId: UUID;
  seriesId: UUID;
  editionKey: string;
}
interface UpdateCompetition extends VersionedId, CompetitionFields {}
interface CompetitionFilter extends PageInput {
  seasonId: UUID;
  sportId?: UUID;
  scope?: PublicScope | AdminScope;
}
interface CompetitionRead {
  id: UUID;
  scope?: PublicScope | AdminScope;
}
interface MatchFields {
  competitionSportId: UUID;
  homeCollegeId: UUID;
  awayCollegeId: UUID;
  scheduledAt: Instant | null;
  venue: Bilingual | null;
}
interface CreateMatch extends Mutation, MatchFields {
  competitionId: UUID;
  fixtureKey: string;
}
interface UpdateMatch extends VersionedId, MatchFields {
  visibility?: PublicationStatus;
  reason?: string;
}
interface UpdateMatchStatus extends VersionedId {
  status: MatchStatus;
  scheduledAt?: Instant;
  reason?: string;
}
interface MatchFilter extends PageInput {
  seasonId?: UUID;
  competitionId?: UUID;
  status?: MatchStatus;
  collegeId?: UUID;
  from?: Instant;
  to?: Instant;
  scope?: PublicScope | AdminScope;
}
interface MatchRead {
  id: UUID;
  scope?: PublicScope | AdminScope;
}
interface MatchResultRead {
  matchId: UUID;
  scope?: PublicScope | AdminScope;
}
interface ResultMutation extends Mutation {
  matchId: UUID;
  expectedMatchVersion: number;
  expectedResultVersion: number;
}
interface ScoreInput {
  homeScore: number;
  awayScore: number;
}
interface SaveMatchScore extends ResultMutation, ScoreInput {
  kind: 'draft' | 'provisional';
}
interface PublishMatchResult extends ResultMutation {
  revisionNo: number;
}
interface CorrectMatchResult extends ResultMutation, ScoreInput {
  reason: string;
}

interface StandingScope {
  seasonId: UUID;
  competitionId?: UUID;
}
interface CollegeAwardFields {
  competitionSportId: UUID | null;
  matchId: UUID | null;
  resultRevisionNo: number | null;
  awardSlot: string;
  points: number;
  reason: string;
  sourceRef: string;
}
interface CreateCollegeAward extends Mutation, CollegeAwardFields {
  seasonId: UUID;
  competitionId: UUID;
  collegeId: UUID;
}
interface UpdateCollegeAward extends VersionedId, CollegeAwardFields {}
interface CorrectCollegeAward extends ReasonedId {
  points: number;
  sourceRef: string;
}
interface AwardFilter extends PageInput {
  seasonId: UUID;
  competitionId?: UUID;
  state?: 'draft' | 'published';
  collegeId?: UUID;
  requiresReview?: boolean;
}
interface AnnouncementFilter extends PageInput {
  scope?: 'public' | 'viewer' | 'admin';
  collegeId?: UUID;
}
interface AnnouncementFields {
  audience: Audience;
  collegeId: UUID | null;
  competitionId: UUID | null;
  title: Bilingual;
  body: Bilingual;
  pinned: boolean;
}
interface CreateAnnouncement extends Mutation, AnnouncementFields {}
interface UpdateAnnouncement extends VersionedId, AnnouncementFields {}
interface AdminOverviewFilter {
  seasonId?: UUID;
}
interface UserFilter {
  cursor?: string;
  role?: Role;
  pendingAffiliation?: boolean;
}
interface AuditFilter extends PageInput {
  entityType?: string;
  entityId?: UUID;
}
```

The server derives `isDemo` on creation. A competition inherits its season, a match inherits its edition, and an announcement inherits its linked edition or uses the trusted server environment when unlinked. Awards and results inherit their edition or fixture. Validate referenced catalog and college records against that scope, reject mixed provenance or client-supplied provenance fields, and preserve the stored value on edit. See [demo provenance](architecture/DATABASE_DESIGN.md#demo-provenance).

`ScoreInput` accepts a single home/away pair of nonnegative PostgreSQL-range integers. Never send a sport, rule version, or validation override with a score. The server selects and pins the approved profile from the stored sport/division slot. Unsupported slots and scores outside the approved profile return `VALIDATION_ERROR`. Agree on supported slots, score meaning and units, valid ranges and ties, and provisional/final prerequisites before implementing score writes. See [score format and validation](architecture/DATABASE_DESIGN.md#score-format-and-validation).

For awards, a null `competitionSportId` denotes an overall allocation. A non-null value denotes one sport/division. The same college and award slot can be used once in each scope. The publication audit reference remains internal. Mutations still carry `requestId` for retries.

For `UpdateProfile` and `RequestAffiliation`, `id` is the caller's expected profile ID. Auth identity determines the row and the adapter never trusts that parameter as an actor. `CorrectCollegeAward.id` is the published base award, and `points` is a negative delta. Role, affiliation, status and correction notes are internal. Bilingual fields require nonblank bounded plain text. Define identical field limits and normalized slug/key conventions when implementing frontend and SQL validation. Award `sourceRef` is a bounded plain-text reference to an approved source, displayed as text by default.

## Operations

Every method is async and returns the listed value. Methods reject with a normalized `RepositoryError`. In the tables, **Read**, **Write**, and **Privileged** identify operation types. Errors are abbreviated **U** unauthenticated, **F** forbidden, **V** validation, **N** not found, **C** conflict. Network and internal failures apply to every operation. Public detail reads return null for invisible or missing records, while season/edition standings signal N for an invalid scope. Transport uses Supabase SDK, scoped selects or named SQL RPCs from the [security design](architecture/AUTH_SECURITY_DESIGN.md).

An omitted sports scope means public scope even with an administrator session. Apply explicit publication filters to that scope. Admin-scope operations check authorization before reading so an unauthorized request returns a typed error. Define protected reads with explicit literal scope overloads so public callers never have to handle admin response fields.

### Authentication and profile

| Method / input                                                                                     | Output, caller, kind                                                 | Purpose, validation and errors                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `auth.signUp(SignUp)`                                                                              | `SignUpOutcome`, signed-out, Write                                   | Create Auth identity, trigger profile, validate normalized eligible email and password under approved rules. Generic account/confirmation responses. V, C if safe to disclose. |
| `auth.signIn(SignIn)`                                                                              | `SessionInfo`, signed-out, Write                                     | Establish SDK session for valid eligible credentials. U for invalid/unconfirmed login, V.                                                                                      |
| `auth.signOut()`                                                                                   | `void`, signed-in, Write                                             | Terminate SDK session and clear local identity context. An already signed-out state is a no-op.                                                                                |
| `auth.getCurrentUser()`                                                                            | `UserProfile \| null`, any, Read                                     | Compose session identity with self profile, null when signed-out. An authenticated missing profile is an internal provisioning error.                                          |
| `auth.getSession()`                                                                                | `SessionInfo \| null`, any, Read                                     | Return SDK session summary for navigation without credentials or role claims.                                                                                                  |
| `auth.requestPasswordRecovery(RecoveryRequest)`, `auth.setRecoveredPassword(SetRecoveredPassword)` | `void`, public request or valid recovery session respectively, Write | Use allowlisted redirect and confirmed recovery session. Validate email/password, return generic recovery request response. V, U for invalid recovery session.                 |
| `profile.getProfile()`                                                                             | `UserProfile`, self, Read                                            | Return own profile from session UUID. U, N.                                                                                                                                    |
| `profile.updateProfile(UpdateProfile)`                                                             | `UserProfile`, self, Write via RPC                                   | Validate same user, display name and version. U, F, V, N, C.                                                                                                                   |
| `profile.requestAffiliation(RequestAffiliation)`                                                   | `UserProfile`, self, Write via RPC                                   | Check college, current profile/version, and no redundant request. Update pending fields only. U, F, V, N, C.                                                                   |
| `admin.verifyAffiliation(VerifyAffiliation)`                                                       | `UserProfile`, admin, Privileged                                     | Check target is another account, requested college, version, decision and reason. U, F, V, N, C.                                                                               |

### Competitions, fixtures and results

| Method / input                                              | Output, caller, kind                                                       | Purpose, validation and errors                                                                                                                                                                                                                                               |
| ----------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sports.listSports()`                                       | `Sport[]`, public, Read                                                    | List maintained catalog.                                                                                                                                                                                                                                                     |
| `sports.listCompetitionSeries({ scope?, limit?, cursor? })` | `Page<CompetitionSeries>`, public/admin by scope, Read                     | Browse reusable series. Public shows those linked to published editions. U, F, V.                                                                                                                                                                                            |
| `sports.listCompetitions(CompetitionFilter)`                | `Page<Competition>`, or `Page<CompetitionAdmin>` for admin scope, Read     | Filter season/sport and publication visibility. U, F for admin scope, V.                                                                                                                                                                                                     |
| `sports.getCompetition(CompetitionRead)`                    | `Competition \| null`, or `CompetitionAdmin \| null` for admin scope, Read | Retrieve edition and sport slots. Validate UUID and auth scope. U, F, V.                                                                                                                                                                                                     |
| `admin.createCompetition(CreateCompetition)`                | `CompetitionAdmin`, admin, Privileged                                      | Create draft from existing season/series, normalized edition key, bilingual fields, ordered dates and valid slot set. U, F, V, N, C.                                                                                                                                         |
| `admin.updateCompetition(UpdateCompetition)`                | `CompetitionAdmin`, admin, Privileged                                      | Replace editable content/slot input by version. Preserve frozen and referenced slot identities. U, F, V, N, C.                                                                                                                                                               |
| `admin.publishCompetition(VersionedId)`                     | `CompetitionAdmin`, admin, Privileged                                      | Check publishable draft and readiness. U, F, V, N, C.                                                                                                                                                                                                                        |
| `admin.archiveCompetition(ReasonedId)`                      | `CompetitionAdmin`, admin, Privileged                                      | Archive published edition with reason and version. Hide public detail/fixtures while preserving historical award totals. U, F, V, N, C.                                                                                                                                      |
| `sports.listMatches(MatchFilter)`                           | `Page<Match>`, or `Page<MatchAdmin>` for admin scope, Read                 | Filter season, edition, status, college on either side and schedule range. Upcoming sorted by schedule, unscheduled after dated rows except when range filter excludes them. U, F, V.                                                                                        |
| `sports.getMatch(MatchRead)`                                | `Match \| null`, or `MatchAdmin \| null` for admin scope, Read             | Fetch visible fixture and eligible score snapshot. U, F, V.                                                                                                                                                                                                                  |
| `admin.createMatch(CreateMatch)`                            | `MatchAdmin`, admin, Privileged                                            | Draft fixture. Validate edition/sport consistency, fixture key, participants, date and venue. U, F, V, N, C.                                                                                                                                                                 |
| `admin.updateMatch(UpdateMatch)`                            | `MatchAdmin`, admin, Privileged                                            | Edit fixture, publish a draft, or archive a published cancelled fixture. Validate slot and participant immutability after score entry. Public reschedule/archive requires reason. A postponed fixture returns to scheduled only through the status operation. U, F, V, N, C. |
| `admin.updateMatchStatus(UpdateMatchStatus)`                | `MatchAdmin`, admin, Privileged                                            | Validate lifecycle, require reason for postponed/cancelled or retrospective completion, and a new time to reschedule from postponed. U, F, V, N, C.                                                                                                                          |
| `admin.saveMatchScore(SaveMatchScore)`                      | `MatchResultAdmin`, admin, Privileged                                      | Append validated draft or live provisional revision before final result. Check both versions. Initial result version is zero. U, F, V, N, C.                                                                                                                                 |
| `admin.publishMatchResult(PublishMatchResult)`              | `MatchResultAdmin`, admin, Privileged                                      | Require completed, published fixture/edition and expected latest revision. Publication creates a final revision. U, F, V, N, C.                                                                                                                                              |
| `admin.correctMatchResult(CorrectMatchResult)`              | `ResultCorrection`, admin, Privileged                                      | Append corrected final version with reason. Surface affected award IDs, without creating or changing an award. U, F, V, N, C.                                                                                                                                                |
| `sports.getMatchResult(MatchResultRead)`                    | `MatchResult \| null`, or `MatchResultAdmin \| null` for admin scope, Read | Public gets the final score under the proposed default. Admin can see eligible provisional scores and the latest draft. Public provisional scores require the open visibility decision. U, F, V.                                                                             |

### Standings and awards

| Method / input                                                      | Output, caller, kind                           | Purpose, validation and errors                                                                                                                                                                |
| ------------------------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `championship.getActiveSeason()`                                    | `Season \| null`, public, Read                 | Return the single configured active season or absence.                                                                                                                                        |
| `championship.listColleges()`                                       | `College[]`, public, Read                      | Reference list of configured colleges.                                                                                                                                                        |
| `championship.listStandings({ seasonId })`                          | `Standings`, public, Read                      | Overall totals from published awards. V, N.                                                                                                                                                   |
| `championship.getCompetitionStandings({ seasonId, competitionId })` | `Standings`, public, Read                      | Same aggregate RPC with explicit edition belonging to season. Published and historical archived scopes. V, N.                                                                                 |
| `admin.listCollegeAwards(AwardFilter)`                              | `Page<CollegeAward>`, admin, Read              | Bounded list of drafts, base awards and adjustments with review indicator. U, F, V, N.                                                                                                        |
| `admin.createCollegeAward(CreateCollegeAward)`                      | `CollegeAward`, admin, Privileged              | Validate positive points, scope, source, optional final revision reference and allocation slot uniqueness within the overall or selected sport/division scope. Creates draft. U, F, V, N, C.  |
| `admin.updateCollegeAward(UpdateCollegeAward)`                      | `CollegeAward`, admin, Privileged              | Revise an unpublished draft by version, including replacing a stale result citation. Season, edition and college remain fixed. Revalidate the slot, score citation and source. U, F, V, N, C. |
| `admin.publishCollegeAward(VersionedId)`                            | `CollegeAward`, admin, Privileged              | Recheck eligibility, source, current final revision if cited, unique slot and version. U, F, V, N, C.                                                                                         |
| `admin.correctCollegeAward(CorrectCollegeAward)`                    | `CollegeAward` compensation, admin, Privileged | Check base, version, negative delta and cumulative correction bound under lock. Same-scope compensation is published immediately. U, F, V, N, C.                                              |

### Announcements and administration

| Method / input                                        | Output, caller, kind                                                     | Purpose, validation and errors                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `announcements.listAnnouncements(AnnouncementFilter)` | `Page<Announcement>`, or `Page<AnnouncementAdmin>` for admin scope, Read | Default public scope includes university announcements. Viewer scope adds verified own college and accepts an optional matching college filter. Mismatched target is forbidden. Admin may filter any college. Pinned first, then publication timestamp and ID. U, F, V.                                                                                                                                                                                          |
| `admin.createAnnouncement(CreateAnnouncement)`        | `AnnouncementAdmin`, admin, Privileged                                   | Create draft, validate audience, bilingual content and optional linked edition. U, F, V, N, C.                                                                                                                                                                                                                                                                                                                                                                   |
| `admin.updateAnnouncement(UpdateAnnouncement)`        | `AnnouncementAdmin`, admin, Privileged                                   | Update draft or published content by version. Validate resulting audience and links. U, F, V, N, C.                                                                                                                                                                                                                                                                                                                                                              |
| `admin.publishAnnouncement(VersionedId)`              | `AnnouncementAdmin`, admin, Privileged                                   | Publish validated draft and server-stamp time. U, F, V, N, C.                                                                                                                                                                                                                                                                                                                                                                                                    |
| `admin.archiveAnnouncement(ReasonedId)`               | `AnnouncementAdmin`, admin, Privileged                                   | Archive published notice, retain publication timestamp and audit reason. U, F, V, N, C.                                                                                                                                                                                                                                                                                                                                                                          |
| `admin.getAdminOverview(AdminOverviewFilter)`         | `AdminOverview`, admin, Read                                             | Snapshot of selected or current active season, bounded live/upcoming/recent lists, and totals. No active season yields empty sports data. U, F, V, N.                                                                                                                                                                                                                                                                                                            |
| `admin.listUsers(filter?: UserFilter)`                | `Page<UserProfile>`, admin, Read                                         | Apply any supplied role and pending-affiliation filters together. The Supabase adapter returns up to 25 rows in ascending profile-ID order and fetches one extra row to detect another page. Pass the previous `nextCursor` as `cursor` with the same filters. It is the last returned profile ID when another page exists, otherwise null. The repository takes no `limit` argument. The mock returns all matching demo users with `nextCursor: null`. U, F, V. |
| `admin.updateUserRole(UpdateUserRole)`                | `UserProfile`, admin, Privileged                                         | Verify caller, target, allowed role, reason/version and last-admin rule. U, F, V, N, C.                                                                                                                                                                                                                                                                                                                                                                          |
| `admin.getAuditLog(AuditFilter)`                      | `Page<AuditEntry>`, admin, Read                                          | Bounded sanitized audit projection with entity filters. U, F, V.                                                                                                                                                                                                                                                                                                                                                                                                 |

## Page integration and owner review

Follow [AGENTS.md](../AGENTS.md) and [FEATURE_OWNERSHIP.md](../FEATURE_OWNERSHIP.md). C owns the landing page, student home, auth and profile. A owns championship and scoring. B owns event and admin workflows, with changes to the existing admin overview coordinated between B and C. [PRODUCT.md](../PRODUCT.md) supplies domain review boundaries for awards and notices, fixtures and results, and users and moments. The table maps consumers to implemented and proposed calls. Any change to ownership requires explicit team approval.

| Review surface                      | Route and current state                                                                                                                 | Repository calls                                                                                                                                                                                                                      |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| public landing and highlights       | `/` uses static college, competition and gallery content                                                                                | `getActiveSeason`, `listColleges`, `listCompetitions`. Keep curated approved content during the MVP if uploads are deferred.                                                                                                          |
| competition and result browsing     | `/events` and `/events/:id` retain legacy events. `/competitions`, `/competitions/:id` and `/matches/:id` expose published sports data. | Phase 2 uses `listCompetitions`, `getCompetition`, `listMatches` and `getMatch`. Result browsing remains proposed.                                                                                                                    |
| rankings and colleges               | `/rankings`, `/colleges`, `/colleges/:slug` use mock legacy rankings                                                                    | `getActiveSeason`, `listColleges`, `listStandings`, `getCompetitionStandings`; optional college filter for fixtures.                                                                                                                  |
| student dashboard and college views | `/home` uses static demo rank, live score, events and notices. `/colleges/:slug` currently has a legacy profile.                        | `getProfile`, `getActiveSeason`, `listStandings`, `listMatches` for live/scheduled/completed, `getMatchResult` for detail, `listAnnouncements` in viewer scope, `listColleges` for references. Phase 2 match lists are schedule-only. |
| Auth/onboarding                     | `/login`, `/register`, `/onboarding`, and `/profile` implement the Phase 1 account flows.                                               | Auth and session operations, `getCurrentUser`, `getProfile`, `updateProfile`, `requestAffiliation`, `listColleges`.                                                                                                                   |
| admin overview                      | `/admin` renders static overview                                                                                                        | `getAdminOverview`; route to relevant scoped pages.                                                                                                                                                                                   |
| competition and fixture management  | `/admin/catalog`, `/admin/competitions`, `/admin/matches` implement Phase 2 management. `/admin/events` keeps the legacy placeholder.   | Uses admin-scope Phase 2 sports reads and commands, with `profile.listColleges` as the college directory.                                                                                                                             |
| results                             | `/admin/results` and `/admin/results/:matchId` implement Phase 3.3 administrator workflows.                                             | `listAdminDashboard`, `getAdminResult`, `listResultHistory`, `saveMatchScore`, `publishMatchResult`, `correctMatchResult`, `listScoreProfiles`, `setScoreProfileActive`, `suspendScoreProfile`.                                       |
| awards and notices                  | `/admin/standings` placeholder, `/admin/colleges` absent                                                                                | Admin award reads/writes and public standings preview. Admin notice reads/writes and college reference list.                                                                                                                          |
| users and audit                     | `/admin/users` implements affiliation review. The general user directory UI and `/admin/audit-log` remain future work.                  | The page uses `listPendingAffiliations` and `verifyAffiliation`. `listUsers` and `updateUserRole` are repository operations without UI. `getAuditLog` is proposed.                                                                    |

Route guards improve navigation and loading experience. They do not grant data access. Every page should distinguish loading, successful empty, failed and successful nonempty states. Use the shared UI primitives. A failed request must not render fabricated demo data or unknown points as zero.

## Query keys and invalidation

Use normalized filter objects, stable IDs and role/user-scoped private keys. Put targeted IDs early in keys where possible. A collection key includes filters/cursor in its suffix. Keep the Query key for identity under a distinct namespace to invalidate on Auth state changes. Use the following naming convention, coordinated with the existing `current-user` transition.

| Read                               | Key shape                                                                                                                                |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Active season and colleges         | `['season','active']`, `['colleges']`                                                                                                    |
| Public competition list and detail | `['competitions',seasonId,filters]`, `['competition',id]`                                                                                |
| Public schedule and match          | `['matches',filters]`, `['match',id]`                                                                                                    |
| Public result (final by default)   | `['match-result',matchId]`                                                                                                               |
| Season and edition standings       | `['standings',seasonId,'overall']`, `['standings',seasonId,'competition',competitionId]`                                                 |
| Notices                            | `['announcements','public',filters]`, `['announcements','viewer',userId,verifiedCollegeId,filters]`                                      |
| Session summary and profile        | `['auth','session']`, `['profile',userId]`                                                                                               |
| Admin data                         | `['admin',actorUserId,resource,...scope]`, including private competition, match, scores, users, awards, notice lists, overview and audit |

| Successful mutation                                              | Invalidate or replace after transaction commit                                                                                                                                                 |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Competition create/update/publish/archive                        | Relevant admin competition lists/details, public competition list/detail, affected schedule and match results if visibility changes, linked notice projections on archive, overview and audit. |
| Fixture create/update/status                                     | Admin and public fixture list/detail, affected result visibility, overview and audit.                                                                                                          |
| Score save, result publish or result correction                  | Affected match and result detail plus schedule, admin overview and audit. A result correction invalidates the award review list. Existing standings totals remain unchanged.                   |
| Award draft create/edit, publication or correction               | Admin award list, overview and audit. Publication/correction also invalidates the overall and affected edition standings.                                                                      |
| Announcement create/update/publish/archive                       | Admin notices, public and affected viewer notice queries, overview and audit.                                                                                                                  |
| Profile change, affiliation request, verification or role change | Affected profile and admin users/overview/audit. On verified affiliation change invalidate viewer notices and remove old-scope content. Clear authorized admin data when role/session changes. |

Invalidate using mutation response IDs. Refetch on successful publication and across other clients on navigation/focus/manual refresh. Short polling for visible live scores is optional, based on product approval. At sign-out or identity change cancel requests and evict old personalized and privileged caches before rendering a new account. A cached session or score never supplies server authorization.

## Bilingual errors and retry

```ts
type ErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'NETWORK_ERROR'
  | 'INTERNAL_ERROR';
class RepositoryError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(code);
    this.name = 'RepositoryError';
  }
}
```

The adapter maps recognized Auth and database errors to stable codes. Phase 1 UI derives the i18next key from `error.code`. The error object has no structured field errors, request ID, message key, or retry flag. Query policy controls read retries. The affiliation queue skips retries on `FORBIDDEN`; transient network failures may retain cached rows. Phase 1 has no automatic mutation retries. A caller replaying a mutation after a transient failure must use the same request ID and unchanged payload. For an edited retry or after resolving a version conflict, issue a new ID. Each RPC checks authorization before returning a retry receipt.
