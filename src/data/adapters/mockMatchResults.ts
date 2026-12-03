import { mockAuth } from './mock';
import {
  getMockResultFixture,
  listMockResultFixtures,
  markMockMatchScored,
} from './mockCompetitions';
import { resultDashboardFilters, type ResultDashboardRow } from '@/data/contracts/resultDashboard';
import {
  publicResultFilters,
  type PublicResultCursor,
  type PublicResultItem,
} from '@/data/contracts/publicMatchResults';
import {
  MatchResultRepositoryError,
  parseResultInput,
  type MatchResultFailure,
  type MatchResultsRepository,
} from '@/data/contracts/matchResults';
import type { RepositoryErrorCode } from '@/data/contracts';
import {
  historyInputSchema,
  matchResultWrites,
  profileScopeSchema,
  resultEntityId,
  type CorrectMatchResultInput,
  type MatchResultRevision,
  type PublishMatchResultInput,
  type SaveMatchScoreInput,
  type ScoreProfile,
  type ScoreProfileScope,
  type SetScoreProfileActiveInput,
  type SuspendScoreProfileInput,
  type VisibleMatchResult,
} from '@/types/matchResults';
import type { z } from 'zod';

const stamped = '2026-11-29T00:00:00Z';
const releases = new Map<string, ScoreProfile>();
for (const version of [1, 2]) {
  const id = `00000000-0000-4000-8000-00000000000${version}`;
  releases.set(id, {
    id,
    sportId: 'demo-basketball',
    divisionKey: 'open',
    version,
    scoreFormat: 'integer_pair',
    units: 'Simulated counters',
    minScore: 0,
    maxScore: version === 1 ? 20 : 8,
    allowTies: version === 2,
    allowProvisional: true,
    allowFinal: true,
    approvalRef: 'Simulation for application tests',
    isActive: version === 1,
    isDemo: true,
    createdAt: stamped,
    activationStateVersion: 0,
    suspendedAt: null,
  });
}
const activationVersions = new Map<string, number>();
const pins = new Map<string, string>();
const histories = new Map<string, MatchResultRevision[]>();
const receipts = new Map<string, { fingerprint: string; snapshot: unknown }>();
type FixtureContext = NonNullable<ReturnType<typeof getMockResultFixture>>;
type ResultCommand = keyof typeof matchResultWrites;
type ScoreMutation = SaveMatchScoreInput | PublishMatchResultInput | CorrectMatchResultInput;

function requireResult(
  condition: unknown,
  code: RepositoryErrorCode,
  reason?: MatchResultFailure,
): asserts condition {
  if (!condition) throw new MatchResultRepositoryError(code, reason);
}

async function administrator() {
  const actor = await mockAuth.getCurrentUser();
  requireResult(actor, 'UNAUTHENTICATED');
  requireResult(actor.role === 'administrator', 'FORBIDDEN');
  return actor.id;
}

async function mutate<T, R>(
  action: ResultCommand,
  schema: z.ZodType<T & { requestId: string }>,
  value: unknown,
  execute: (input: T, actor: string) => R,
) {
  const actor = await administrator();
  const input = parseResultInput(schema, value, action);
  const key = `${actor}:${action}:${input.requestId}`;
  const fingerprint = JSON.stringify(input);
  const previous = receipts.get(key);
  if (previous) {
    requireResult(previous.fingerprint === fingerprint, 'CONFLICT', 'REQUEST_PAYLOAD_MISMATCH');
    return structuredClone(previous.snapshot as R);
  }
  const result = execute(input, actor);
  receipts.set(key, { fingerprint, snapshot: structuredClone(result) });
  return structuredClone(result);
}

function scoreProjection(
  { fixture, edition }: FixtureContext,
  rows: MatchResultRevision[],
  admin: boolean,
): VisibleMatchResult | null {
  if (fixture.visibility !== 'published' || edition.status !== 'published') return null;
  let index = rows.length - 1;
  let visible = rows[index];
  while (visible?.kind === 'draft') visible = rows[--index];
  if (
    !visible ||
    (visible.kind === 'published' && fixture.status !== 'completed') ||
    (visible.kind === 'provisional' && (!admin || fixture.status !== 'live'))
  )
    return null;
  const { kind, revisionNo, recordedAt, homeScore, awayScore } = visible;
  return {
    matchId: fixture.id,
    isDemo: fixture.isDemo,
    kind,
    revisionNo,
    recordedAt,
    homeScore,
    awayScore,
  };
}

function adminProjection(context: FixtureContext, rows: MatchResultRevision[]) {
  const latest = rows.at(-1)!;
  return {
    matchId: context.fixture.id,
    version: latest.revisionNo,
    latest,
    visible: scoreProjection(context, rows, true),
    updatedAt: latest.recordedAt,
  };
}

function publishedProjection(context: FixtureContext) {
  const visible = scoreProjection(context, histories.get(context.fixture.id) ?? [], false);
  return visible?.kind === 'published' ? { ...visible, kind: visible.kind } : null;
}

function cursorOrder(a: PublicResultCursor, b: PublicResultCursor) {
  const milliseconds = Date.parse(b.scheduledAt) - Date.parse(a.scheduledAt);
  if (milliseconds) return milliseconds;
  const fraction = (instant: string) =>
    Number((instant.match(/\.(\d+)/)?.[1] ?? '').padEnd(6, '0').slice(3, 6));
  return fraction(b.scheduledAt) - fraction(a.scheduledAt) || b.matchId.localeCompare(a.matchId);
}

function profileKey({ sportId, divisionKey }: ScoreProfileScope) {
  return `${sportId}:${divisionKey}`;
}

function findActive(scope: ScoreProfileScope) {
  return [...releases.values()].find(
    (profile) => profile.isActive && profileKey(profile) === profileKey(scope),
  );
}

function append(input: ScoreMutation, actor: string) {
  const context = getMockResultFixture(input.matchId);
  requireResult(context, 'NOT_FOUND', 'MATCH_NOT_FOUND');
  const { fixture, edition, slot } = context;
  const rows = histories.get(fixture.id) ?? [];
  const latest = rows.at(-1);
  const revisionNo = (latest?.revisionNo ?? 0) + 1;
  requireResult(
    fixture.version === input.expectedMatchVersion &&
      revisionNo - 1 === input.expectedResultVersion,
    'CONFLICT',
    'STALE_VERSION',
  );
  requireResult(
    edition.status !== 'archived' && fixture.visibility !== 'archived',
    'CONFLICT',
    'INVALID_LIFECYCLE',
  );
  const publishedFixture = edition.status === 'published' && fixture.visibility === 'published';
  const kind = 'kind' in input ? input.kind : 'published';
  const publishing = 'revisionNo' in input;
  if (kind === 'published') {
    requireResult(
      latest && publishedFixture && fixture.status === 'completed',
      'CONFLICT',
      'INVALID_LIFECYCLE',
    );
    if (publishing) {
      requireResult(latest.kind !== 'published', 'CONFLICT', 'INVALID_LIFECYCLE');
      requireResult(input.revisionNo === latest.revisionNo, 'CONFLICT', 'STALE_VERSION');
    } else {
      requireResult(latest.kind === 'published', 'CONFLICT', 'INVALID_LIFECYCLE');
    }
  } else {
    requireResult(
      latest?.kind !== 'published' &&
        ['scheduled', 'live', 'completed'].includes(fixture.status) &&
        (kind !== 'provisional' || (fixture.status === 'live' && publishedFixture)),
      'CONFLICT',
      'INVALID_LIFECYCLE',
    );
  }

  const pin = pins.get(slot.id);
  const profile = pin
    ? releases.get(pin)
    : findActive({ sportId: slot.sport.id, divisionKey: slot.divisionKey });
  requireResult(profile?.approvalRef, 'VALIDATION_ERROR', 'INVALID_PROFILE');
  requireResult(!profile.suspendedAt, 'CONFLICT', 'SUSPENDED_PROFILE');
  requireResult(
    (kind !== 'provisional' || profile.allowProvisional) &&
      (kind !== 'published' || profile.allowFinal),
    'VALIDATION_ERROR',
    'INVALID_PROFILE',
  );
  const { homeScore, awayScore } = publishing ? latest! : input;
  requireResult(
    homeScore >= profile.minScore &&
      homeScore <= profile.maxScore &&
      awayScore >= profile.minScore &&
      awayScore <= profile.maxScore &&
      (profile.allowTies || homeScore !== awayScore),
    'VALIDATION_ERROR',
    'INVALID_SCORE',
  );
  const time = new Date().toISOString();
  const next: MatchResultRevision = {
    homeScore,
    awayScore,
    kind,
    revisionNo,
    previousRevisionNo: latest?.revisionNo ?? null,
    recordedAt: time,
    publishedAt: kind === 'published' ? time : null,
    recordedBy: actor,
    profileId: profile.id,
    profileVersion: profile.version,
    reason: 'reason' in input ? input.reason.replace(/^ +| +$/g, '') : null,
  };
  const updated = [...rows, next];
  pins.set(slot.id, profile.id);
  markMockMatchScored(fixture.id);
  histories.set(fixture.id, updated);
  return adminProjection(context, updated);
}

function changeProfile(input: SetScoreProfileActiveInput | SuspendScoreProfileInput) {
  const target = releases.get(input.profileId);
  requireResult(target, 'NOT_FOUND', 'INVALID_PROFILE');
  const key = profileKey(target);
  const version = activationVersions.get(key) ?? 0;
  requireResult(input.expectedActivationStateVersion === version, 'CONFLICT', 'STALE_VERSION');
  requireResult(!target.suspendedAt, 'CONFLICT', 'SUSPENDED_PROFILE');
  const previous = findActive(target);
  const isActive = 'isActive' in input ? input.isActive : false;
  if ('isActive' in input) {
    requireResult(!isActive || target.approvalRef, 'VALIDATION_ERROR', 'INVALID_PROFILE');
    requireResult((previous?.id === target.id) !== isActive, 'CONFLICT', 'INVALID_LIFECYCLE');
    if (previous) previous.isActive = false;
  }
  target.isActive = isActive;
  activationVersions.set(key, version + 1);
  return {
    target,
    receipt: {
      profileId: target.id,
      profileVersion: target.version,
      isActive,
      previousActiveVersion: previous?.version ?? null,
      activationStateVersion: version + 1,
    },
  };
}

export const mockMatchResults: MatchResultsRepository = {
  async listAdminDashboard(input = {}) {
    await administrator();
    const filters = parseResultInput(resultDashboardFilters, input);
    const search = filters.search?.toLowerCase();
    const items: ResultDashboardRow[] = [];
    for (const { fixture, edition, slot } of listMockResultFixtures()) {
      const { homeCollege, awayCollege } = fixture;
      const latest = histories.get(fixture.id)?.at(-1);
      const status = latest?.kind ?? 'none';
      if (
        (filters.matchId && filters.matchId !== fixture.id) ||
        (filters.seasonId && filters.seasonId !== edition.seasonId) ||
        (filters.competitionId && filters.competitionId !== edition.id) ||
        (filters.sportId && filters.sportId !== slot.sport.id) ||
        (filters.collegeId && ![homeCollege.id, awayCollege.id].includes(filters.collegeId)) ||
        (filters.status && filters.status !== status) ||
        (search &&
          ![
            fixture.id,
            fixture.fixtureKey,
            homeCollege.name.en,
            homeCollege.name.zh,
            awayCollege.name.en,
            awayCollege.name.zh,
          ]
            .join(' ')
            .toLowerCase()
            .includes(search))
      )
        continue;
      const pinned = pins.get(slot.id);
      const profile = pinned
        ? releases.get(pinned)
        : findActive({ sportId: slot.sport.id, divisionKey: slot.divisionKey });
      const profileStatus = profile?.suspendedAt
        ? 'suspended'
        : profile?.approvalRef
          ? 'approved'
          : 'missing';
      const eligible =
        fixture.visibility === 'published' &&
        edition.status === 'published' &&
        profileStatus === 'approved' &&
        Boolean(
          (fixture.status === 'live' && profile?.allowProvisional) ||
          (fixture.status === 'completed' && profile?.allowFinal),
        );
      items.push({
        fixture,
        competitionTitle: edition.title,
        editionStatus: edition.status,
        sportId: slot.sport.id,
        sportName: slot.sport.name,
        divisionName: slot.divisionName,
        divisionKey: slot.divisionKey,
        status,
        profileId: profile?.id ?? null,
        profilePinned: Boolean(pinned),
        profileStatus,
        eligible,
        publishedScore:
          latest?.kind === 'published'
            ? { homeScore: latest.homeScore, awayScore: latest.awayScore }
            : null,
      });
    }
    items.sort(
      (a, b) =>
        (Date.parse(a.fixture.scheduledAt ?? '') || Infinity) -
          (Date.parse(b.fixture.scheduledAt ?? '') || Infinity) ||
        a.fixture.id.localeCompare(b.fixture.id),
    );
    const cursor = filters.cursor ?? 0;
    const end = cursor + (filters.limit ?? 25);
    return structuredClone({
      items: items.slice(cursor, end),
      nextCursor: end < items.length ? end : null,
      counts: {
        eligible: items.filter((row) => row.eligible).length,
        awaiting: items.filter((row) => row.eligible && ['none', 'draft'].includes(row.status))
          .length,
        provisional: items.filter((row) => row.status === 'provisional').length,
        published: items.filter((row) => row.status === 'published').length,
        review: items.filter((row) => row.profileStatus === 'suspended' && row.status !== 'none')
          .length,
      },
    });
  },
  getPublishedResult(matchId) {
    return Promise.resolve().then(() => {
      const id = parseResultInput(resultEntityId, matchId);
      const context = getMockResultFixture(id);
      return context ? publishedProjection(context) : null;
    });
  },
  listPublishedResults(input = {}) {
    return Promise.resolve().then(() => {
      const filters = parseResultInput(publicResultFilters, input);
      const items: PublicResultItem[] = [];
      for (const context of listMockResultFixtures()) {
        const { fixture, edition, slot } = context;
        if (
          (filters.seasonId && edition.seasonId !== filters.seasonId) ||
          (filters.competitionId && edition.id !== filters.competitionId) ||
          (filters.sportId && slot.sport.id !== filters.sportId) ||
          (filters.collegeId &&
            ![fixture.homeCollege.id, fixture.awayCollege.id].includes(filters.collegeId)) ||
          (filters.status && fixture.status !== filters.status)
        )
          continue;
        const result = publishedProjection(context);
        if (!result || !fixture.scheduledAt) continue;
        const toCollege = ({ id, slug, name }: typeof fixture.homeCollege) => ({ id, slug, name });
        const position = { scheduledAt: fixture.scheduledAt, matchId: fixture.id };
        if (filters.cursor && cursorOrder(position, filters.cursor) <= 0) continue;
        items.push({
          competition: { id: edition.id, title: edition.title },
          sport: { id: slot.sport.id, name: slot.sport.name },
          division: { key: slot.divisionKey, name: slot.divisionName },
          homeCollege: toCollege(fixture.homeCollege),
          awayCollege: toCollege(fixture.awayCollege),
          scheduledAt: fixture.scheduledAt,
          venue: fixture.venue,
          result,
        });
      }
      items.sort((a, b) =>
        cursorOrder(
          { scheduledAt: a.scheduledAt, matchId: a.result.matchId },
          { scheduledAt: b.scheduledAt, matchId: b.result.matchId },
        ),
      );
      const limit = filters.limit ?? 25;
      const last = items[limit - 1];
      const nextCursor =
        last && items.length > limit
          ? { scheduledAt: last.scheduledAt, matchId: last.result.matchId }
          : null;
      return structuredClone({ items: items.slice(0, limit), nextCursor });
    });
  },
  async getAdminResult(matchId) {
    await administrator();
    const id = parseResultInput(resultEntityId, matchId);
    const context = getMockResultFixture(id);
    const rows = histories.get(id);
    return context && rows?.length ? structuredClone(adminProjection(context, rows)) : null;
  },
  async listResultHistory(value) {
    await administrator();
    const { matchId, beforeRevisionNo, limit = 25 } = parseResultInput(historyInputSchema, value);
    return structuredClone(
      (histories.get(matchId) ?? [])
        .filter(({ revisionNo }) => beforeRevisionNo === undefined || revisionNo < beforeRevisionNo)
        .slice(-limit)
        .reverse(),
    );
  },
  async listScoreProfiles(value) {
    await administrator();
    const key = profileKey(parseResultInput(profileScopeSchema, value));
    return [...releases.values()]
      .filter((profile) => profileKey(profile) === key)
      .sort((a, b) => b.version - a.version)
      .map((profile) => ({ ...profile, activationStateVersion: activationVersions.get(key) ?? 0 }));
  },
  saveMatchScore: (input) =>
    mutate('saveMatchScore', matchResultWrites.saveMatchScore, input, append),
  publishMatchResult: (input) =>
    mutate('publishMatchResult', matchResultWrites.publishMatchResult, input, append),
  correctMatchResult: (input) =>
    mutate('correctMatchResult', matchResultWrites.correctMatchResult, input, append),
  setScoreProfileActive: (input) =>
    mutate(
      'setScoreProfileActive',
      matchResultWrites.setScoreProfileActive,
      input,
      (value) => changeProfile(value).receipt,
    ),
  suspendScoreProfile: (input) =>
    mutate('suspendScoreProfile', matchResultWrites.suspendScoreProfile, input, (value) => {
      const { target, receipt } = changeProfile(value);
      target.suspendedAt = new Date().toISOString();
      return {
        ...receipt,
        suspendedAt: target.suspendedAt,
        reason: value.reason.replace(/^ +| +$/g, ''),
      };
    }),
};
