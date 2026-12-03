# Phase 4.0 API contracts

**Status:** The Phase 4.2–4.4 SQL contracts below are implemented. The later TypeScript repository proposal remains a Phase 4.5 design and uses provisional DTOs. Map it to the implemented numeric strings, scope identifiers and outcome groups. Retain existing championship and personal transaction consumers until separately migrated.

## Implemented Phase 4.4 standings and certification RPCs

Every selector requires `seasonId`. `kind` is `season`, `domain` with `domain: 'sports' | 'academic'`, `sport` with `sportId`, `competition` with the private `awardCompetitionId`, `edition` with the public sports `editionId`, or `division` with both `editionId` and `competitionSportId`. The `edition` alias returns the canonical competition scope descriptor with both identifiers. Keep the original selector for later requests because the returned descriptor includes derived metadata. Personal point records are separate.

| RPC                                                                               | Request                                                                                                                               | Response                                                                                                                                                                                               |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `read_championship_standings(p_filters jsonb)`                                    | Selector                                                                                                                              | Standings view for signed-in readers.                                                                                                                                                                  |
| `read_championship_certification_readiness(p_filters jsonb)`                      | Selector                                                                                                                              | Administrator readiness, exact pending slot keys, outstanding required group IDs, unclassified entry IDs, policy blockers and opaque token.                                                            |
| `certify_championship_standings(p_request_id uuid, p_input jsonb)`                | `{ scope, expectedPlanId, expectedReviewToken }`                                                                                      | Immutable certified view.                                                                                                                                                                              |
| `list_championship_certifications(p_filters jsonb)`                               | `{ scope, cursor?, limit? }`                                                                                                          | `{ items, nextCursor }`, ordered by descending publication time and UUID. The cursor is `{ id, publishedAt }` from a release in the same scope. Default limit 25, maximum 100.                         |
| `read_championship_certification(p_id uuid)`                                      | Release UUID                                                                                                                          | Frozen certified view, or null for an absent or invisible release.                                                                                                                                     |
| `approve_championship_certification_plan(p_request_id uuid, p_input jsonb)`       | `{ id, reason }`                                                                                                                      | `{ id, seasonId, version, status: 'approved' }`.                                                                                                                                                       |
| `activate_championship_certification_plan(p_request_id uuid, p_input jsonb)`      | `{ id, expectedActivePlanId, reason }`. Use explicit null for the first plan.                                                         | Same plan shape with status `active`.                                                                                                                                                                  |
| `record_championship_opportunity_disposition(p_request_id uuid, p_input jsonb)`   | `{ scopeId, placement, state, expectedDispositionId, reason, supportRef? }`. Use `noAward`, `cancelled`, or `reopened`.               | `{ id, planId, scopeId, placement, state }`. Use explicit null for the first disposition. Cancellation requires `supportRef`. Active occupied slots cannot be closed or reopened through this command. |
| `record_championship_certification_eligibility(p_request_id uuid, p_input jsonb)` | `{ scope, collegeId, participationEligible, rankingEligible, expectedDecisionId, reason }`. Use explicit null for the first decision. | `{ id, planId, scope, collegeId, participationEligible, rankingEligible }`.                                                                                                                            |

A standings view returns `scope`, nullable `planId` and `planVersion`, `isDemo`, `status`, `requiredCount`, `resolvedCount`, `outstandingReviewCount`, `unclassifiedPostingCount`, `rows`, `championCollegeIds`, nullable `certification`, `staleCertificationId`, and `updatedAt`. `status` is `unplanned`, `pending`, `underReview`, `ready`, or `certified`. A row contains `{ college: { id, slug, name: { en, zh } }, participationEligible, rankingEligible, eligibility, postedPoints, pointsState, certifiedPoints, rank }`. Eligibility is `eligible`, `excluded`, or `notApplicable`. Points are exact decimal strings or null. `pointsState` distinguishes `missing`, `explicitZero`, `netZero`, and `posted`. Before a current certification, `certifiedPoints` and `rank` are null and `championCollegeIds` is empty. Historical list items contain `id`, `publishedAt`, nullable `previousCertificationId`, `planId`, and `planVersion`. Current certification metadata contains `id`, `publishedAt`, and nullable `previousCertificationId`.

Readiness returns `scope`, `planId`, `planVersion`, `reviewToken`, `canCertify`, `alreadyCurrent`, `blockers`, `missingPolicyReferences`, `opportunities`, `roster`, `unresolvedOpportunities`, `sportAttributionMismatches`, `outstandingGroupIds`, and `unclassifiedEntryIds`. Opportunity keys are `(scopeId, placement)` and `opportunities` contains the latest `dispositionId`. The scoped roster contains `eligibilityDecisionId`. Blockers are `noActivePlan`, `scopeNotPlanned`, `rosterIncomplete`, `noRequiredOpportunities`, `pendingOpportunities`, `sportAttributionChanged`, `outstandingReconciliation`, `unclassifiedPostings`, and `scoringPolicyIncomplete`.

Sports opportunities include `approvedSport` and `currentSport`, each with `competitionSportId`, `sportId` and `divisionKey` (all null for an edition-wide award). A legacy missing pin has `approvedSport: null`. `sportAttributionMismatches` identifies affected opportunities by `scopeId` and `placement` and includes both attribution values. An administrator must approve and activate a successor with a higher version and the expected current plan ID. `outstandingGroupIds` includes an outstanding group only if it occupies at least one required position, including ties that span required and optional positions.

`canCertify` describes the basis. Publication checks the current role and operator authorization, then recomputes under locks in a `READ COMMITTED` transaction. Other isolation levels return `PT422` with `Certification requires READ COMMITTED` before publication or receipt handling. After changes, reload readiness and use a new request ID. Identical authorized retries in the supported isolation level return the original response. Stale inputs, already current bases, attribution changes, stale plan IDs, lower plan versions and closed-slot conflicts return `PT409`.

The SQL requires an authenticated profile for live standings. Signed-in users may read synthetic histories. Official historical list and detail require a current administrator. For signed-in students and organizers the official list returns `PT403`, and official detail returns `null`, the same as an unknown ID. Guests and `service_role` have no Phase 4.4 RPC grants. Approved historic releases remain readable by ID after supersession for authorized readers. Readiness, plan, disposition, eligibility, and publication RPCs always check current administrator authorization. Public DTOs contain no private basis, source evidence, actor, or audit ID. Invalidate live standings and readiness after a scoped publication, correction, reconciliation, disposition, roster decision, plan change or sports attribution change. Historical data by immutable ID requires no invalidation.

## Implemented Phase 4.3 reconciliation RPCs

All calls require a currently authorized administrator. Phase 4.2 error and replay semantics apply. Mutations have `(p_request_id uuid, p_input jsonb)`. Responses and evidence stay administrator-only. `competitionId` is the private award competition identity returned by the award candidate DTO, including for sports. Positions and credits are those of a complete placement group.

| RPC                                              | Parameters                                                                                                                                                                                | Result                                                                                                                                                                                                                                                                           |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_championship_reconciliation_cases`         | `p_filters jsonb`, default `{}`. Optional `seasonId`, `competitionId`, `sportId`, `domain`, `collegeId`, `groupId`, `reasonCode`, `status`, `afterId`, `limit`.                           | `{ items, nextAfterId }`. Default status `outstanding`, limit 25. Range 1–100. UUID-ascending keyset paging with the same filters. Live updates can change filter membership. An edition-wide sport award matches a sport filter when its original evidence includes that sport. |
| `create_championship_academic_evidence_draft`    | `{ groupId, previousVersionId?, outcome }`. Omit the predecessor for the first successor to the published original. `outcome` uses the Phase 4.2 academic shape.                          | Academic evidence version. Draft creation has no effect on the queue.                                                                                                                                                                                                            |
| `approve_championship_academic_evidence_version` | `{ id, reason }`                                                                                                                                                                          | Approved immutable version, linked to the former approved tip. A stale predecessor returns `PT409`. The scope's independence policy applies.                                                                                                                                     |
| `read_championship_academic_evidence_version`    | `p_id uuid`                                                                                                                                                                               | Academic evidence version with `id`, `groupId`, `previousVersionId`, `outcome`, `createdBy`, `createdAt`, `approvedBy`, and `approvedAt`. The last two are null for a draft.                                                                                                     |
| `reconcile_championship_award`                   | `{ groupId, expectedToken, decision, reason, candidateId?, expectedCandidateVersion? }`. Decisions are `confirm`, `reverse`, `replace`. Candidate fields are required only for `replace`. | `{ id, groupId, decision, reason, reasonCodes, reviewedEvidence, batchId, replacementGroupId, createdAt }`. No-change confirmation returns null batch and replacement IDs and creates no ledger posting.                                                                         |

Queue rows include `groupId`, `seasonId`, `competitionId`, `scopeId`, `domain`, `sportId`, `competitionSportId`, `placement`, `recipients: { collegeId, points }[]`, `pointsTotal`, `ruleReleaseId`, `isDemo`, `originalEvidence`, `lastReviewedEvidence`, `currentEvidence`, `reasonCodes`, `status`, and `expectedToken`. Sport IDs are nullable. Point amounts are decimal strings. Sport evidence is `{ kind: 'sports', basis, matches: { matchId, revisionNo }[] }`; `revisionNo` may be null in a current snapshot when a final is unavailable. Academic evidence is `{ kind: 'academic', versionId, placement, collegeIds, sha256, reviewedBy, reviewedAt }`; the original version and an absent hash are null. The queue omits raw receipts and source descriptions. Read an academic successor by ID for its scoped draft or review details.

| Reason code                      | Meaning                                                                                          |
| -------------------------------- | ------------------------------------------------------------------------------------------------ |
| `sports_result_superseded`       | A counted fixture has a different published head.                                                |
| `sports_manifest_changed`        | The configured fixture set or its basis differs from the last reviewed set.                      |
| `sports_evidence_unavailable`    | A counted internal final is unavailable, or the edition returned to draft.                       |
| `sports_evidence_ineligible`     | Current fixtures or recipient participation fail applicable checks.                              |
| `award_eligibility_changed`      | Competition completion, competition eligibility or recipient eligibility/provenance has changed. |
| `publication_policy_unavailable` | No matching valid publication policy applies.                                                    |
| `academic_evidence_superseded`   | A newer approved academic successor differs from the reviewed version.                           |

`current` means no outstanding reasons and no confirmation. `resolved` means a confirmation exists and its reviewed evidence remains current. `outstanding` means the group is active and requires review. `inactive` means it has been fully reversed and is excluded from default reads. Use `all` to include all four states. The token is opaque and binds the exact reviewed snapshot and applicable reasons. `PT409` means reread before another decision. A caller cannot confirm unavailable evidence or an eligibility change by attestation alone. Academic replacement must match the approved successor's evidence, placement and recipients and pass Phase 4.2 candidate approval.

Future consumers should invalidate reconciliation and certification-readiness reads after a result correction, approved academic successor, manifest or eligibility change, or reconciliation. Reversal and replacement also invalidate award history and future standings totals. Confirmation leaves point totals unchanged. See the [private Phase 4.4 contract](PHASE4_STANDINGS_DESIGN.md#implemented-phase-43-readiness-contract).

## Implemented Phase 4.2 award RPCs

All endpoints require an authenticated administrator with a current administrator profile. The grants exclude `anon` and `service_role`. The student role has no award access. Read responses and receipts are administrator-only. Unknown JSON fields are rejected. The mutation envelope is always `p_request_id uuid, p_input jsonb`, with a UUID generated before the first attempt and reused on an exact retry.

| RPC                                  | `p_input` or read parameters                                       | Response                                                                                                                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `create_championship_award_draft`    | `{ scopeId, outcome, replacesGroupId? }`                           | Candidate version 1, `draft`. Passing a prior active group in the same scope makes this a replacement candidate.                                                                                           |
| `update_championship_award_draft`    | `{ id, expectedVersion, outcome }`                                 | Draft, rejected or approved candidate returns to `draft`, increments version and clears approval. An in-review candidate must be rejected first.                                                           |
| `submit_championship_award_draft`    | `{ id, expectedVersion }`                                          | Draft becomes `inReview`, with a validated calculation.                                                                                                                                                    |
| `review_championship_award_outcome`  | `{ id, expectedVersion, decision: 'approve' or 'reject', reason }` | Candidate moves to `approved` or `rejected`. Approval binds the exact checked outcome and policy.                                                                                                          |
| `publish_championship_award`         | `{ id, expectedVersion }`                                          | New group and credit IDs, with the published candidate version. Only an approved initial candidate is valid.                                                                                               |
| `reverse_championship_award`         | `{ groupId, expectedGroupVersion, reason }`                        | Batch with prior group ID and compensating entry IDs. The active group version is `1`; an already reversed group conflicts.                                                                                |
| `replace_championship_award`         | `{ id, expectedVersion, expectedGroupVersion, reason }`            | Reversal and new credits in one batch. The approved replacement candidate must target the prior group. The starting placement must be one its group held. Other groups' active positions remain protected. |
| `read_championship_award_candidate`  | `p_id uuid`                                                        | Candidate detail.                                                                                                                                                                                          |
| `list_championship_award_candidates` | `p_filters jsonb` with `{ scopeId, state?, afterId?, limit? }`     | `{ items, nextAfterId }`. UUID-ascending keyset pagination, default 25, range 1–100. Match state exactly and keep scope/filter between pages. Live edits can change filter membership.                     |
| `calculate_championship_award`       | `p_filters jsonb` with `{ scopeId, outcome, replacesGroupId? }`    | Calculation preview with current evidence, eligibility and available positions checked. Publication recomputes all values.                                                                                 |

`outcome` is `{ placement, collegeIds, evidence, rationale }`. Placement is an integer and the recipient array contains 1–8 distinct college UUIDs. For sports, `evidence` is an array of `{ matchId, revisionNo }` for exactly the configured decisive fixture or tournament manifest. For academics, `evidence` is `{ description, sourceRef, sha256? }`. The optional hash is 64 lowercase hex characters. A reviewed source reference or supplied hash is an attestation. Source authentication is an operator responsibility. Reasons and rationale accept up to 500 characters, evidence descriptions up to 1,000 and source references up to 500. The server rejects blank text, client-supplied points, provenance, reviewer/publisher IDs, or rule selection.

Candidate records have `id`, `scopeId`, `competitionId`, `seasonId`, nullable `competitionSportId`, `domain`, `isDemo`, `purpose`, nullable `replacesGroupId`, `ruleReleaseId`, `version`, `state`, `outcome`, `createdBy`, `createdAt`, nullable `reviewedBy`, `reviewedAt` and `publishedGroupId`, and `updatedAt`. Mutation responses add nullable `calculation`. A calculation contains `ruleReleaseId`, `ruleVersion`, `placement`, `occupiedPositions`, `credits: { collegeId, points }[]`, `occupiedPoints`, `roundingResidual`, `contributesToOverall` and `isDemo`. Amounts are exact decimal strings. A publication receipt has `batchId`, `scopeId`, nullable `reversedGroupId`, `reversedEntryIds`, and `calculation`. Publication or replacement additionally returns `groupId`, `groupVersion`, `creditIds`, `candidateId` and `candidateVersion`. Reversal returns null calculation and the full group reversal IDs.

Error mapping follows the existing repository convention. `PT401` is missing identity, `PT403` is a forbidden role or reviewer, `PT404` is a missing resource, `PT409` is an occupied slot, stale version/evidence, unresolved publication policy, invalid state or changed retry, and `PT422` is invalid input. Calls without an endpoint grant can fail at PostgREST before these application codes. Authorization runs before replay. Store a retry receipt only for a successful atomic command.

## Scalars, inputs and pagination

The `UUID` strings use canonical lowercase form. `Instant` is a UTC RFC 3339 string with explicit `Z`. `Units` is a canonical signed bigint decimal string such as `"0"` or `"-12"`; no leading zero, plus sign, decimal fraction or negative zero. Point scale is units per point, as a positive integer pinned to a season. SQL arithmetic uses checked bounds. Frontend formatting preserves the exact value. Scope-specific links use IDs, and titles and labels supplied by the repository are bilingual. Strict validation rejects unknown keys and malformed inputs. Optional input keys are omitted, and unavailable output values are explicitly null. User-facing reasons use localized codes and text is rendered as plain text.

List input is `{ limit?: number, cursor?: string }`. Default limit is 25 and allowed limits are 1–100. Default scope and provenance filters are never inferred from client roles. Cursors are opaque, versioned and tied to normalized non-pagination filters, sort order, and snapshot or dataset version where specified. A changed filter or malformed cursor yields `VALIDATION_ERROR`. A cursor for a changed operational dataset yields `CONFLICT` and the consumer restarts at page one. `nextCursor: null` ends iteration. Empty valid scopes return an empty list or a standings envelope. DTOs omit internal approval references, reasons, evidence, actor IDs, receipt IDs, and audit snapshots from student and optional guest reads.

```ts
type UUID = string;
type Instant = string;
type Units = string;
type Bilingual = { en: string; zh: string };
type LocaleName = { id: UUID; name: Bilingual };
type CollegeRef = LocaleName & { slug: string };
type PageInput = { limit?: number; cursor?: string };
type Page<T> = { items: T[]; nextCursor: string | null };
type Request = { requestId: UUID };
type Versioned = Request & { id: UUID; expectedVersion: number };

type StandingsScope =
  | { kind: 'season'; seasonId: UUID }
  | { kind: 'sport'; seasonId: UUID; sportId: UUID }
  | { kind: 'edition'; seasonId: UUID; editionId: UUID }
  | { kind: 'division'; seasonId: UUID; editionId: UUID; competitionSportId: UUID };
type ScopeStatus = 'unplanned' | 'pending' | 'underReview' | 'ready' | 'certified';
type CollegeStatus = 'eligible' | 'notApplicable' | 'disqualified';
type RowStatus = 'unknown' | 'noEligibleAward' | 'pending' | 'posted' | 'certified';
type StandingRow = {
  college: CollegeRef;
  eligibility: CollegeStatus;
  scoreStatus: RowStatus;
  postedUnits: Units | null;
  certifiedUnits: Units | null;
  rank: number | null;
};
type CertificationRef = { id: UUID; publishedAt: Instant; supersedesId: UUID | null };
type StandingsView = {
  scope: StandingsScope;
  isDemo: boolean;
  unitsPerPoint: number | null;
  status: ScopeStatus;
  requiredSlots: number;
  resolvedSlots: number;
  pendingReviewCount: number;
  updatedAt: Instant | null;
  certification: CertificationRef | null;
  championCollegeIds: UUID[];
  rows: StandingRow[];
};
type HistoricalStandings = StandingsView & {
  status: 'certified';
  certification: CertificationRef;
  unitsPerPoint: number;
};

type AwardFilter = PageInput & {
  scope: StandingsScope;
  collegeId?: UUID;
  categoryKey?: string;
};
type AwardPostingKind = 'original' | 'adjustment' | 'reversal' | 'replacement';
type AwardPosting = {
  id: UUID;
  allocationId: UUID;
  seasonId: UUID;
  edition: LocaleName;
  sport: LocaleName | null;
  division: (LocaleName & { key: string }) | null;
  college: CollegeRef;
  category: { key: string; name: Bilingual };
  slotCode: string;
  placement: number;
  kind: AwardPostingKind;
  units: Units;
  unitsPerPoint: number;
  ruleReleaseId: UUID;
  relatedPriorAllocationIds: UUID[];
  publishedAt: Instant;
  isDemo: boolean;
};
type AchievementGroup = {
  edition: LocaleName;
  sport: LocaleName | null;
  division: (LocaleName & { key: string }) | null;
  category: { key: string; name: Bilingual };
  postedUnits: Units;
  creditCount: number;
};
type ScoringRule = {
  id: UUID;
  key: string;
  version: number;
  category: { key: string; name: Bilingual };
  unitsPerPoint: number;
  placements: { place: number; units: Units }[];
  tieMode: 'sharedPlace' | 'averagedPlaces';
  maxTieSize: number;
};

interface ChampionshipReadRepository {
  getStandings(scope: StandingsScope): Promise<StandingsView>;
  listCertifications(input: PageInput & { scope: StandingsScope }): Promise<Page<CertificationRef>>;
  getCertifiedStandings(certificationId: UUID): Promise<HistoricalStandings | null>;
  listPublishedAwards(input: AwardFilter): Promise<Page<AwardPosting>>;
  getPublishedAward(postingId: UUID): Promise<AwardPosting | null>;
  listCollegeAchievements(
    input: AwardFilter & { collegeId: UUID },
  ): Promise<Page<AchievementGroup>>;
  getScoringRule(ruleReleaseId: UUID): Promise<ScoringRule | null>;
}
```

`getStandings` returns `NOT_FOUND` for an invalid or invisible scope. `certification` on the current view references the latest published release even when it is stale. In that case current rows have null official rank and certified points, and `championCollegeIds` is empty. By-ID historical reads preserve the released rows and title and return null for an invisible or absent release. Historical seasons retain their own scope IDs, rules, and scale. `updatedAt` is the most recent relevant published change or detected evidence-head timestamp, and null before any such change. `noEligibleAward` identifies a resolved applicable scope with no current award for the college, including a certified zero. `scoreStatus` is `unknown` when `eligibility` is `notApplicable` or `disqualified`; for disqualification the posted balance can still be shown. `ready` means the current plan is complete and still needs certification. Source-independent point standings are never copied from mock data in Supabase mode.

Published award lists expose signed postings, so prior credits remain available after reversal. The detail ID is the posting UUID. Zero awards are resolved outcomes with no nonzero posting and are reflected in standings and admin history. Public rules are those already cited by a visible posting or published certification. List certifications by descending publication order plus UUID and published awards by descending season batch sequence plus posting UUID. Pin those append-only feeds to the first page's season cutoff. Sort achievement groups by edition ID, category key, and division ID with nulls last; pin their aggregate cutoff too. Visibility policy still applies on each page. Count `creditCount` as the number of original and replacement postings at that cutoff. Detail reads preserve immutable posting data.

## Administrator workspace

```ts
type EvidenceRef =
  | { kind: 'match'; matchId: UUID; revisionNo: number }
  | { kind: 'external'; evidenceVersionId: UUID };
type EvidenceView =
  | {
      kind: 'match';
      matchId: UUID;
      revisionNo: number;
      homeCollegeId: UUID;
      awayCollegeId: UUID;
      homeScore: number;
      awayScore: number;
      recordedAt: Instant;
    }
  | {
      kind: 'external';
      evidenceVersionId: UUID;
      issuer: string;
      reference: string;
      digestSha256: string;
      approvedAt: Instant;
    };
type OutcomeInput =
  | {
      kind: 'placements';
      groups: { primarySlotId: UUID; collegeIds: UUID[] }[];
      evidence: EvidenceRef[];
      rationale: string;
    }
  | {
      kind: 'noAward';
      slotIds: UUID[];
      reasonCode: 'cancelled' | 'noEligibleRecipient';
      evidence: EvidenceRef[];
      rationale: string;
    };
type CandidateState = 'draft' | 'inReview' | 'approved' | 'published';
type AwardCandidate = {
  id: UUID;
  version: number;
  state: CandidateState;
  purpose: 'initial' | 'reconciliation';
  seasonId: UUID;
  editionId: UUID;
  competitionSportId: UUID | null;
  ruleReleaseId: UUID;
  outcome: OutcomeInput;
  outcomeVersionId: UUID | null;
  evidence: EvidenceView[];
  computed: { slotId: UUID; collegeId: UUID; units: Units }[];
  computedAt: Instant | null;
  updatedAt: Instant;
  isDemo: boolean;
};
type ReconciliationCase = {
  allocationId: UUID;
  expectedVersion: number;
  editionId: UUID;
  slotId: UUID;
  collegeId: UUID;
  netUnits: Units;
  reasons: ('evidenceChanged' | 'eligibilityChanged')[];
  originalEvidence: EvidenceView[];
  lastReviewedEvidence: EvidenceView[];
  currentEvidence: EvidenceView[];
};
type ReviewTarget = { allocationId: UUID; expectedVersion: number };
type ReconcileAction =
  | {
      kind: 'confirm';
      targets: ReviewTarget[];
      approvedCandidateId: UUID;
      expectedCandidateVersion: number;
    }
  | {
      kind: 'adjust';
      target: ReviewTarget;
      deltaUnits: Units;
      adjustmentCode: string;
      approvedCandidateId?: UUID;
      expectedCandidateVersion?: number;
    }
  | {
      kind: 'revoke';
      targets: ReviewTarget[];
      revokedSlotDisposition: 'pending' | 'noAward';
      approvedCandidateId?: UUID;
      expectedCandidateVersion?: number;
    }
  | {
      kind: 'replace';
      targets: ReviewTarget[];
      approvedCandidateId: UUID;
      expectedCandidateVersion: number;
    };
type BatchReceipt = {
  batchId: UUID;
  seasonId: UUID;
  editionId: UUID;
  sequence: string;
  publishedAt: Instant;
  postingIds: UUID[];
  affectedAllocationIds: UUID[];
  resolvedSlotIds: UUID[];
};
type HistoryItem = {
  id: UUID;
  batch: BatchReceipt;
  kind: 'credit' | 'reviewConfirmed' | 'adjustment' | 'revocation' | 'replacement' | 'noAward';
  posting: AwardPosting | null;
  allocationId: UUID | null;
  priorAllocationIds: UUID[];
  outcomeVersionId: UUID | null;
  ruleReleaseId: UUID;
  evidence: EvidenceView[];
  reason: string | null;
  actorId: UUID;
  publicationAuditId: UUID;
};

interface ChampionshipAdminRepository {
  listAwardCandidates(
    input: PageInput & { scope: StandingsScope; state?: CandidateState },
  ): Promise<Page<AwardCandidate>>;
  listAwardSlots(input: PageInput & { scope: StandingsScope }): Promise<
    Page<{
      id: UUID;
      editionId: UUID;
      competitionSportId: UUID | null;
      ruleReleaseId: UUID;
      code: string;
      placement: number;
      capacity: number;
      resolution: 'pending' | 'awarded' | 'noAward' | 'coveredByTie';
    }>
  >;
  createAwardDraft(
    input: Request & {
      seasonId: UUID;
      editionId: UUID;
      competitionSportId: UUID | null;
      ruleReleaseId: UUID;
      purpose: 'initial' | 'reconciliation';
      outcome: OutcomeInput;
    },
  ): Promise<AwardCandidate>;
  updateAwardDraft(input: Versioned & { outcome: OutcomeInput }): Promise<AwardCandidate>;
  submitAwardDraft(input: Versioned): Promise<AwardCandidate>;
  reviewAwardOutcome(
    input: Versioned & { outcomeVersionId: UUID; decision: 'approve' | 'return'; reason: string },
  ): Promise<AwardCandidate>;
  publishAward(input: Versioned & { outcomeVersionId: UUID }): Promise<BatchReceipt>;
  listReconciliationCases(
    input: PageInput & { scope: StandingsScope },
  ): Promise<Page<ReconciliationCase>>;
  reconcileAward(
    input: Request & { action: ReconcileAction; reason: string },
  ): Promise<BatchReceipt>;
  listAwardHistory(
    input: PageInput & { scope: StandingsScope; allocationId?: UUID },
  ): Promise<Page<HistoryItem>>;
  getCertificationReadiness(scope: StandingsScope): Promise<{
    planId: UUID | null;
    reviewToken: string;
    status: ScopeStatus;
    pendingSlotIds: UUID[];
    staleAllocationIds: UUID[];
    blockers: ('unplanned' | 'pendingSlots' | 'evidenceReview' | 'alreadyCurrent')[];
  }>;
  certifyStandings(
    input: Request & { scope: StandingsScope; expectedPlanId: UUID; expectedReviewToken: string },
  ): Promise<HistoricalStandings>;
}
```

For draft/review, expected versions are positive integers. Out-of-order transitions yield `CONFLICT`. An approved candidate is consumed once, either by initial publication or a compatible reconciliation. Require the optional candidate ID and version together, and require a reviewed no-award candidate for `revokedSlotDisposition: 'noAward'`. If `adjust` includes an approved candidate it must match the scope and authorized adjustment. Changed evidence can be closed only with an approved outcome or an authorized revocation. A supplied delta is a proposal checked against rule bounds, with the server computing the actual terminal reversal amount. `confirm` requires equivalent recipients, placement, and credited amount. `replace` must include all displaced allocations. Historical entries and current safe postings return all applicable predecessor IDs and use an empty array when none apply. A reversal relates to the allocation it closes. `reviewToken` is opaque. Certification readiness is bounded by the validated plan size and includes only the requested scope. `computed` shows the frozen server preview from submission onward until the draft returns. `isDemo` is always derived server-side.

Proposed MVP request limits are 1–100 distinct evidence references per outcome that requires evidence, up to 100 slot IDs per no-award outcome, 1–8 placement groups, 1–8 recipients per group and up to 64 reconciliation targets. The pinned rule and eligible roster may impose tighter limits. Empty evidence is accepted only for disposition types that explicitly allow it. The plan has at most 500 expected slots, so readiness stays bounded. Reasons and rationale are trimmed plain text of 1–500 characters. Configuration approval references allow 1–300 characters. Keys use lowercase ASCII letters and digits with single internal hyphens, up to 64 characters. Each college, slot, and evidence reference must be unique within its respective input set. These are technical proposals for contract review; the team must confirm the calendar fits before implementation freezes them.

Admin candidate lists sort by descending `updatedAt` and UUID, slots by edition/scope/placement/UUID, and history by descending batch sequence and decision UUID. Reconciliation lists sort by edition, slot, and allocation ID. Pin history to the first page's cutoff. Operational lists bind their cursors to a revision/fingerprint of the relevant live dataset, including current evidence heads for reconciliation. Restart on concurrent changes. Configuration of plans, rule releases, exclusions, and external evidence ingestion requires a separately approved operator contract before those write paths are exposed. MVP can provision draft reference inputs as release data; authoritative approval and activation must use authenticated, audited commands. Rule and plan operations belong to Phase 4.1 and are specified below.

### MVP configuration commands

```ts
type RuleReleaseInput = Request & {
  seasonId: UUID;
  ruleKey: string;
  category: { key: string; name: Bilingual };
  unitsPerPoint: number;
  placements: { place: number; units: Units }[];
  tieMode: 'sharedPlace' | 'averagedPlaces';
  maxTieSize: number;
  evidenceMode: 'decisiveMatch' | 'reviewedTournament' | 'approvedExternal';
  adjustments: { code: string; minDeltaUnits: Units; maxDeltaUnits: Units }[];
  approvalRef: string;
};
type ActivatePlanInput = Request & {
  draftPlanId: UUID;
  expectedVersion: number;
  approvalRef: string;
};
type EligibilityDecisionInput = Request & {
  scope: StandingsScope;
  collegeId: UUID;
  expectedReviewToken: string;
  decision: 'disqualify' | 'restoreEligibility';
  reason: string;
  approvalRef: string;
};
interface ChampionshipConfigurationRepository {
  releaseScoringRule(input: RuleReleaseInput): Promise<ScoringRule>;
  activateScoringPlan(input: ActivatePlanInput): Promise<{ planId: UUID; seasonId: UUID }>;
  recordEligibilityDecision(input: EligibilityDecisionInput): Promise<{ decisionId: UUID }>;
}
```

Rule version comes from the server under a rule-key lock. Release policy controls `approvedExternal`; MVP can reject it until evidence ingestion is authorized. Plan activation validates the draft manifest's roster, slots, pinned rules, compatible scale, scope, and supported evidence options. Eligibility changes trigger review for affected active credits and do not write a point delta. Configuration commands use the administrator check plus the explicitly approved configuration authority. An active plan has no structural edit command in MVP.

## RPC signatures and error mapping

Each read accepts `p_filters jsonb` for a typed filter/scope, `p_id uuid` for ID-only reads. Each mutation accepts `p_request_id uuid, p_input jsonb`; the adapter omits `requestId` from `p_input`. All return strictly validated JSON DTOs. Grouped names below list signatures in the same order as the repository blocks.

| Repository methods                                             | Proposed RPCs                                                                                                                                                                                                                          |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Standings, certification list, certified standings             | `read_championship_standings(jsonb)`, `list_championship_certifications(jsonb)`, `read_championship_certification(uuid)`                                                                                                               |
| Published awards, published detail, achievements, scoring rule | `list_published_championship_awards(jsonb)`, `read_published_championship_award(uuid)`, `list_college_championship_achievements(jsonb)`, `read_published_championship_rule(uuid)`                                                      |
| Candidate list and slot list                                   | `list_championship_award_candidates(jsonb)`, `list_championship_award_slots(jsonb)`                                                                                                                                                    |
| Draft create/update/submit, review, publish                    | `create_championship_award_draft(uuid,jsonb)`, `update_championship_award_draft(uuid,jsonb)`, `submit_championship_award_draft(uuid,jsonb)`, `review_championship_award_outcome(uuid,jsonb)`, `publish_championship_award(uuid,jsonb)` |
| Reconciliation list and publish, history                       | `list_championship_reconciliation_cases(jsonb)`, `reconcile_championship_award(uuid,jsonb)`, `list_championship_award_history(jsonb)`                                                                                                  |
| Readiness and certification                                    | `read_championship_certification_readiness(jsonb)`, `certify_championship_standings(uuid,jsonb)`                                                                                                                                       |
| Rule release, plan activation, eligibility decision            | `release_championship_rule(uuid,jsonb)`, `activate_championship_plan(uuid,jsonb)`, `record_championship_eligibility(uuid,jsonb)`                                                                                                       |

Use the existing `RepositoryError` codes. Map established PostgREST `PT401`, `PT403`, `PT404`, `PT409`, `PT422` to `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, and `VALIDATION_ERROR` respectively. `CONFLICT` covers stale versions, changed evidence, consumed candidates, occupied slots, reused request IDs with altered input, or a stale operational cursor. Transport failure maps to `NETWORK_ERROR`; invalid returned JSON or an unexpected database failure maps to `INTERNAL_ERROR`. An authenticated student or organizer can use student-safe reads, and privileged calls reject their role. Null identity is unauthenticated for those RPCs. Guest reads require an explicit policy and future `anon` grant. Authorization precedes entity lookup for privileged calls, including retries. Server responses expose structured DTO fields and safe error codes, with no database diagnostics. Mock mode mirrors rules, grants by mock role, IDs, states, scope enforcement and errors with explicit demo provenance.

## Developer A usage

```ts
const scope = { kind: 'sport', seasonId, sportId } as const;
const standings = await repositories.championship.getStandings(scope);
const awards = await repositories.championship.listPublishedAwards({ scope, limit: 25 });
const next = awards.nextCursor
  ? await repositories.championship.listPublishedAwards({
      scope,
      limit: 25,
      cursor: awards.nextCursor,
    })
  : null;
```

Use keys such as `['championship', seasonId, 'standings', scope]`, `['championship', seasonId, 'awards', filtersWithoutCursor]`, and `['championship', 'certification', certificationId]`. Preserve nulls in the UI. Display provisional posted points using the scale and gate official rank and title on certification. Update only the affected live scope families on publication/correction. New certification should refresh the relevant current view and certification list. Historical detail keys remain immutable. See [standings rules](PHASE4_STANDINGS_DESIGN.md) and [release sequence](PHASE4_IMPLEMENTATION_PLAN.md).
