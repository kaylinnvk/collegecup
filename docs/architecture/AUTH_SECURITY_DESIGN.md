# College Cup Auth and security design

**Status:** The Phase 0–1 Auth and legacy permissions are implemented. Future sports permissions and visibility are proposals. See the [database design](DATABASE_DESIGN.md), [frontend contract](../API_CONTRACTS.md), and [settled MVP decisions](OPEN_DECISIONS.md#settled-phase-01-decisions).

## Identity and session lifecycle

The Phase 0–1 router uses the account pages and `RoleGuard`. Supabase mode uses the Auth adapter and the provisioning trigger builds on the original `profiles.id` link to `auth.users.id`. Hosted authorization remains outside the verified local setup. [Router](../../src/app/router.tsx) · [Adapter registry](../../src/data/adapters/index.ts) · [Auth migration](../../supabase/migrations/202611290001_auth_profiles.sql)

| Stage | Proposed browser and server behavior |
|---|---|
| Sign-up | Use Supabase email/password with email confirmation. Confirm the eligibility rule and email settings with the team before enabling registration. Enforce any restriction at Auth account creation, using an approved server-side signup hook or invite-only provisioning. A browser email-domain check is for feedback only. Treat submitted names and all user metadata as untrusted. No role or verified-college field is accepted at signup. Return a confirmation-required state without fabricating a session. |
| Provisioning | A minimal `AFTER INSERT` trigger on `auth.users` creates a profile in the same transaction with `id = NEW.id`, server-selected valid fallback display name, `student` role and null college fields. The client never inserts profiles. Prefer letting users set their name after confirmation. Use an idempotent authorized backfill for existing Auth users and test trigger failures, since they can block signup. |
| Sign-in | Use the SDK password flow. Read the authenticated profile after session establishment. Route administrators to `/admin` and students to onboarding or `/home`. An organizer has student-level capabilities during the MVP. A missing profile is a provisioning error with a safe retry path. |
| Persistence and refresh | A single Supabase client manages browser session persistence and refresh. Use the SDK's Auth state subscription for initial session, sign-in/out, refresh and recovery transitions. Keep the callback lightweight and schedule profile/query work outside it. Application code keeps tokens out of Query state and logs. A restored client session drives navigation only. Database checks decide permissions on every protected call. |
| Sign-out and role changes | Clear or partition all account and admin Query data, cancel in-flight personalized requests, and navigate to the public entry on local sign-out. If the server sign-out fails, report the failure and avoid claiming server revocation. On Auth change, forbidden admin action, or application refocus, refresh the current profile as appropriate. A revoked role immediately loses database privileges on subsequent calls because role is looked up in Postgres. |
| Password recovery | Use the SDK email recovery and password update flow with an allowlisted HTTPS callback per deployed environment. Display a generic recovery-request message to avoid account enumeration. Configure redirects and email delivery before claiming recovery works. |
| Affiliation | A signed-in user starts unaffiliated and can submit a college request. Until approved, the user sees general published content and university notices. A pending change preserves an existing verified college. An administrator approves or rejects after checking an approved source. Rejection clears pending fields without changing effective affiliation. Store the decision reason without storing underlying identity documents in audit. |

The MVP policy uses `profiles.role` as the source of truth. Authorization does not read user-editable Auth metadata. A session held by a demoted administrator may remain valid for ordinary reads and must fail privileged operations. Supabase Auth identity data and secrets stay outside application DTOs. [Supabase user provisioning](https://supabase.com/docs/guides/auth/managing-user-data) · [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Auth state change API](https://supabase.com/docs/reference/javascript/auth-onauthstatechange)

## Permissions

The MVP enables administrators for publishing and management. The `organizer` role stays in the role enum for compatibility. Its scoped write permissions are deferred. College visibility uses the viewer's verified affiliation. Being signed in or having a pending request is insufficient for private college notices.

| Capability | Anonymous | Student | Organizer in MVP | Administrator |
|---|---|---|---|---|
| View published competitions, fixtures and results | Yes | Yes | Yes | Yes |
| View provisional live scores | Pending decision. Hidden by default. | Same as public | Same as public | Eligible provisional scores via admin scope |
| View published college standings | Yes | Yes | Yes | Yes |
| View published university notices | Yes | Yes | Yes | Yes |
| View college notices | No | Verified own college | Verified own college | All via admin scope |
| View private drafts and revisions | No | No | No | Yes |
| Manage competitions and fixtures | No | No | No | Yes |
| Submit scores or publish/correct results | No | No | No | Yes |
| Create, publish or correct college awards | No | No | No | Yes |
| Create, edit, publish or archive notices | No | No | No | Yes |
| View/update own profile and request affiliation | No | Yes | Yes | Yes |
| Verify or reject affiliation | No | No | No | Yes, for another user |
| View user directory and assign application roles | No | No | No | Yes, for permitted targets |
| View administrative audit log | No | No | No | Yes, sanitized |

## RLS and database grant matrix

This matrix describes the **target MVP**. Enable RLS on each application relation, explicitly revoke broad/default client grants, and add minimum column/table grants for approved direct reads only. Rows marked projection/RPC are readable through a whitelisted function result, with no browser grant on the underlying table where indicated. Keep internal helpers private and use authenticated-only admin predicates in authenticated policies. Anonymous public policies need no authorization helper with an unavailable execute grant. A projection running as a definer performs explicit caller and row checks because its execution role may bypass table RLS.

| Relation | Direct SELECT or approved projection | Client INSERT | Client UPDATE | Client DELETE |
|---|---|---|---|---|
| `colleges` | Public reference rows | Denied, trusted maintenance | Denied, trusted maintenance | Denied |
| `seasons` | Public reference rows, project approved DTO fields | Denied, trusted maintenance | Denied, trusted season activation/completeness | Denied |
| `college_season_populations` | Denied, trusted maintenance only | Denied | Denied | Denied |
| `profiles` | Self by RLS. Sanitized admin directory via RPC. | Denied, Auth trigger/backfill | Denied, use profile/affiliation/role RPCs | Denied, separate trusted account lifecycle |
| `events` | Approved public and admin-only broader access. Existing organizer-owned reads are deferred. Separate anonymous policy from authenticated admin predicate. | Denied | Denied | Denied |
| `registrations` | Self/admin by RLS | Denied | Denied | Denied |
| `attendance` | Admin only for MVP | Denied | Denied | Denied |
| `results` | Admin or registration owner, only with valid same-event linkage. No public access. | Denied | Denied | Denied |
| `point_transactions` | Recipient or admin, private | Denied, revoke browser execution of legacy `award_points` | Denied | Denied |
| `badges` | Active public definitions | Denied | Denied | Denied |
| `user_badges` | Self/admin by RLS | Denied | Denied | Denied |
| `sports` | Public catalog | Denied, trusted maintenance | Denied, trusted maintenance | Denied |
| `competition_series` | A published edition references the series, or admin | Denied, trusted maintenance | Denied, trusted maintenance | Denied |
| `competitions` | Published rows or admin | RPC | RPC | Denied, archive |
| `competition_sports` | Published parent or admin | Competition RPC | Competition RPC for permitted draft slots | Denied to clients. Draft slot removal only inside competition RPC when unreferenced. |
| `matches` | Published fixture with published parent or admin | RPC | RPC | Denied, audited cancellation/archive |
| `match_results` | Admin base read as needed. Public score via projected read only. | RPC only | RPC moves pointers | Denied |
| `match_result_revisions` | Admin base read as needed. Public gets selected visible revision fields. | Append via RPC | Denied | Denied |
| `college_awards` | Raw rows via admin RPC. All other users see published aggregates only. | RPC for base drafts and compensations | RPC to edit a draft or publish it once | Denied |
| `announcements` | Projection only, no base-table client grant. Admin all. Published university notices public. College notices visible to the verified college only. | RPC | RPC | Denied, archive |
| `admin_audit_log` | Sanitized admin projection only, no base-table client grant | Trusted write logic in the same transaction | Denied | Denied |

The Phase 0–1 migration revokes browser execution of `award_points` and `is_event_organizer`, removes organizer-owned read policies, and defers legacy browser writes to events, registrations, attendance, and results. These are intentional MVP decisions. A future organizer workflow needs both a current organizer role and a verified event assignment. Future privileged workflows should use narrow, audited operations with database authorization and tests for direct Data API calls. Role and affiliation writes already use narrow RPCs. [Phase 0–1 permissions](../../supabase/migrations/202611290001_auth_profiles.sql) · [Integration guidance](../API_CONTRACTS.md#phase-01-integration-decisions)

## SQL operations and concurrency

SQL arguments and DTOs below refer to the [exact TypeScript shapes](../API_CONTRACTS.md). Database arguments use snake case. The adapter maps them, preserving nullability and versions. Each write has its own transaction. Auth role operations additionally serialize against each other and against protected writes. Administrator mutations hold a shared transaction-scoped authorization lock while checking the actor. Role changes take the exclusive variant before checking the actor and locking the affected profile. This prevents in-flight demotion races and concurrent last-admin changes. Use a stable lock order for roles, receipt, edition, match, result head and award rows wherever applicable.

For each domain write, check identity and authorization before accepting a retry. Take a transaction-scoped lock on the actor/action/request ID and compare the normalized typed input fingerprint. A matching retry returns the original allowlisted receipt even if the entity version changed later. A differing payload returns `CONFLICT`. Record the successful mutation and receipt in the same transaction. A failed transaction records neither. Retries and new competing actions are distinct. Entity updates compare `expectedVersion` under a row lock. Result mutations compare the fixture and result versions. Counters change on the affected object only. An initial result save uses result version 0. Read endpoints have no retry receipt. Auth SDK operations use the platform's semantics.

Use invoker rights for simple reads wherever the projection permits. For necessary definer code use `SET search_path = ''`, fully qualified identifiers, and a controlled, narrowly privileged function owner. Revoke `EXECUTE` from `PUBLIC`, `anon` and any inherited unintended grantees when creating functions. Grant only the correct entry points to specific API roles. Each privileged entry point rejects null `auth.uid()` and reads the current role. Internal helpers are outside the exposed API or have no client execute grant. RLS helpers may receive narrowly scoped execute grants for policies. Check validated college, event, competition and result relationships in SQL. All actor IDs and audit timestamps come from authenticated context and database time. [Supabase database functions](https://supabase.com/docs/guides/database/functions)

Competition, match and announcement create RPCs use strict request shapes and derive provenance from trusted data. The server matches an edition’s series and sports against its season, a fixture’s college references against its edition, and a notice’s college against its linked edition or trusted environment. It rejects mixed provenance and browser-supplied demo flags. Score RPCs resolve and enforce the pinned, server-owned validation profile from the stored sport/division slot. See [demo provenance](DATABASE_DESIGN.md#demo-provenance) and [score validation](DATABASE_DESIGN.md#score-format-and-validation).

| SQL operation and arguments | Return and actor | Transaction validation and expected failure |
|---|---|---|
| `is_admin()` | Boolean, internal policy predicate for authenticated caller | Reads `auth.uid()` and authoritative profile. False for absent identity/profile. |
| `update_profile(UpdateProfile)` | `UserProfile`, self | Lock own profile, trim and validate display name and version. No role, college or timestamp input. Validate, not found or conflict. |
| `request_affiliation(RequestAffiliation)` | `UserProfile`, self | Validate college and version and set pending fields only. Record audited request. Reject redundant request for the effective college. Validate, not found or conflict. |
| `verify_college_affiliation(VerifyAffiliation)` | `UserProfile`, admin | Lock other target's profile, match pending college and version, require reason. Approve sets verified pair and clears pending fields. Reject only clears pending fields. Forbidden, validate, not found or conflict. |
| `update_user_role(UpdateUserRole)` | `UserProfile`, admin | Lock role changes, check current caller, target/version, reason and allowed role. No self role changes or removal of the last admin. Forbidden, validate, not found or conflict. |
| `create_competition(CreateCompetition)`, `update_competition(UpdateCompetition)` | `CompetitionAdmin`, admin | Atomically validate season/series, bilingual fields, dates and slot set. Preserve referenced or published slots, freeze season/series/key after publication. Validate, not found or conflict. |
| `publish_competition(VersionedId)`, `archive_competition(ReasonedId)` | `CompetitionAdmin`, admin | Serialize on edition. Check readiness and transition. Archive preserves history and hides edition/fixture scores. Validate, not found or conflict. |
| `create_match(CreateMatch)`, `update_match(UpdateMatch)`, `update_match_status(UpdateMatchStatus)` | `MatchAdmin`, admin | Lock edition then match as applicable. Validate FK scope, distinct colleges, key, version, schedule/lifecycle and audit reason. Publication moves draft to published under a published edition. Archiving moves a published cancelled fixture to archived with reason. Validate, not found or conflict. |
| `save_match_score(SaveMatchScore)` | `MatchResultAdmin`, admin | Lock edition/match/head. Check fixture and result versions, the pinned score profile (pin on the first accepted score) and permitted status. Draft saves allowed on scheduled/live/completed before final publication. A provisional score requires a live match and published fixture/edition. Reject unsupported slots. Append and update pointers atomically. Validate, not found or conflict. |
| `publish_match_result(PublishMatchResult)` | `MatchResultAdmin`, admin | Require completed published fixture/edition and selected latest revision with current versions and no existing final. Revalidate using the pinned score profile. Append an immutable final revision and audit. Validate, not found or conflict. |
| `correct_match_result(CorrectMatchResult)` | `ResultCorrection`, admin | Require current final revision, matching versions, score valid under the pinned profile and a correction reason. Append final revision. Return active affected base award IDs from the same locked scope. Awards are unchanged. Validate, not found or conflict. |
| `create_college_award(CreateCollegeAward)`, `update_college_award(UpdateCollegeAward)`, `publish_college_award(VersionedId)` | `CollegeAward`, admin | Protect edition and relevant match/head. Validate eligibility, the overall or sport/division slot duplicate barrier and source. Permit edits only to a draft. Recheck on publication that the referenced revision is still current and final, the edition is published, and the slot is approved. Link publication to the server-generated audit record via `publication_audit_id` in the same transaction. Client retries use the audit receipt’s actor/action/request identity. Validate, not found or conflict. |
| `correct_college_award(CorrectCollegeAward)` | `CollegeAward`, admin | Lock base award under its edition, including archived edition history. Check base version, published original, copied award scope, cancellation bounds and reason/source. Check published children under that lock, then append compensation and preserve the base row. Link the compensation to its own publication audit record. Distinct additive corrections can both succeed within the cap. Validate, not found or conflict. |
| `create_announcement(CreateAnnouncement)`, `update_announcement(UpdateAnnouncement)` | `AnnouncementAdmin`, admin | Validate bilingual fields, audience and references. Public changes use a published row only through authorized mutation. Recheck audience and link visibility for a published edit. Validate, not found or conflict. |
| `publish_announcement(VersionedId)`, `archive_announcement(ReasonedId)` | `AnnouncementAdmin`, admin | Check state, version, audience and link. Timestamp publication server-side and preserve it on archive. Validate, not found or conflict. |
| `read_standings(StandingScope)` | `Standings`, public under proposed policy | Verify scope, aggregate published awards and project fixed fields. No raw award grants. Validate or not found. |
| `read_match_result(MatchResultRead)`, published match score projection | `MatchResult \| null` public, admin shape on explicit admin scope | Scope through current visible pointer, edition, fixture and the same score visibility rule for match summaries and match details. Hide drafts and public provisionals by default. If approved, public provisional visibility requires a live match and published fixture/edition. `recordedAt` comes from the returned revision’s server creation time. Forbidden for unauthorized admin scope. |
| `read_announcements(AnnouncementFilter)` | `Page<Announcement>` or admin page | Resolve verified college from profile and enforce requested scope in SQL. Default public scope returns university notices only. Bound pagination and sanitize columns. Validate or forbidden. |
| `list_college_awards(AwardFilter)`, `get_admin_overview(AdminOverviewFilter)`, `list_users(UserFilter)`, `get_audit_log(AuditFilter)` | Admin DTOs, admin only | Read bounded scoped results. Return sanitized profile/audit fields. Overview uses one consistent read snapshot for each response. Validate, not found or forbidden. |

Common write errors include `UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_ERROR`, `NOT_FOUND` and `CONFLICT`. The adapter maps transport and unexpected failures to `NETWORK_ERROR` and `INTERNAL_ERROR`. Public read projections return absence for invisible detail. Private queries fail closed.

## First administrator

| Approach | Suitability |
|---|---|
| Controlled SQL provisioning | Recommended for MVP. An authorized project operator confirms a specific Auth user's email, resolves its immutable user UUID, and uses a protected transaction to promote the existing profile and record an audited bootstrap event. Confirm one expected profile was changed and verify with that user's session. A bootstrap action may have null profile actor and a trusted operator reference in audit. Keep identities and credentials out of application files. |
| Trusted server provisioning | Suitable for recurring centralized operations. Requires a protected deployment path, service credentials, operator authentication and audit. |
| One-time bootstrap endpoint/token | Adds exposure, replay handling and shutdown concerns for an operation the authorized operator can perform directly. |

Normal sign-up always provisions a student. Routine role changes happen through the administrator RPC, with a reason and version check. Document a separately authorized recovery procedure for operator access if needed.

## Threats and planned verification

| Threat | Mitigation | Test before enabling the real adapter |
|---|---|---|
| Privilege escalation | Explicit grants, profile-backed role, fixed student provisioning | Sign up with extra role/college metadata, directly patch protected columns and attempt self promotion. Confirm rejection or ignored metadata. Demote an admin with a still-valid session and retry admin access. |
| Direct API manipulation | Deny direct writes and use validated RPCs | Derive the table and function permission tests from the matrix. Exercise anonymous, student, organizer and administrator identities. |
| Unauthorized result publication and fake scores | Role/visibility checks, state and score validation, source trail | Try non-admin writes, wrong fixture states, unsupported sport slots, invalid scores under the pinned profile, old versions and hidden parent records. Validate admin success. |
| Demo provenance tampering | Derive from trusted scope and validate references | Send injected demo flags and mismatched season/series/sport/college references. Verify rejection. Check unlinked notice creation under configured demo, official and missing contexts. |
| Premature live score disclosure | Shared visibility rule for all public score reads | Compare match lists, match detail and result reads for guests and students. Assert provisional scores stay hidden by default. If enabled, test they disappear on completion, postponement, cancellation or archive. |
| Duplicate awards and replay | Separate overall and sport/division uniqueness, receipt fingerprint, locked corrections | Send identical requests concurrently and with mismatched data, then submit the same slot using a fresh ID. Confirm one award per scope while allowing the same allocation label across scopes. |
| Unauthorized affiliation | Pending and verified fields separated | Verify students cannot approve their request, change the target after approval without a new request, or inherit notices from a pending claim. |
| Cross-college leakage | Server-derived verified audience | Query via direct filters and RPC with another college, no profile, and an unverified requester. Verify absence and no cached cross-user data. |
| SQL injection | Typed parameters, no dynamic SQL for filters, qualified names and safe search path | Exercise punctuation/search patterns and inspect function search paths and exposed grants. |
| Concurrent admin edits | Versions, row locks and authorization serialization | Run competing score publications, reschedules, corrections, affiliation requests and role changes. Confirm stale edits conflict and standings reconcile. |
| Exposed service credentials | Browser uses URL and public key, server keys stay in controlled tooling | Review bundles and CI environment names for privileged credentials. Inspect log and error redaction. |
| Audit/receipt privacy | Restricted base reads, projected change fields and immutable receipts | Assert non-admin reads fail, admin output omits fingerprints/response snapshots, and audit and data commit or roll back together. |

Use isolated Supabase/Postgres policy tests and API tests in addition to browser guards. Test sign-up failure handling and compare published student views across two sessions. This document records design checks only.
