import { z } from 'zod';

const instant = z.iso.datetime({ offset: true });
export const resultInteger = z.int().min(0).max(2_147_483_647);
export const revisionNumber = resultInteger.min(1);

// Phase 2's in-memory fixtures also have stable demo-* IDs.
export const resultEntityId = z.union([z.guid(), z.string().regex(/^demo-[a-z0-9-]+$/)]);
export const divisionKey = z
  .string()
  .max(60)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

const score = { homeScore: resultInteger, awayScore: resultInteger };
const revision = {
  ...score,
  revisionNo: revisionNumber,
  recordedAt: instant,
};
export const publicMatchResultSchema = z.strictObject({
  ...revision,
  matchId: resultEntityId,
  kind: z.literal('published'),
  isDemo: z.boolean(),
});
export const visibleMatchResultSchema = publicMatchResultSchema.extend({
  kind: z.enum(['provisional', 'published']),
});
export const matchResultRevisionSchema = z.strictObject({
  ...revision,
  kind: z.enum(['draft', 'provisional', 'published']),
  previousRevisionNo: revisionNumber.nullable(),
  recordedBy: resultEntityId,
  profileId: z.guid(),
  profileVersion: revisionNumber,
  reason: z.string().nullable(),
  publishedAt: instant.nullable(),
});
export const adminMatchResultSchema = z.strictObject({
  matchId: resultEntityId,
  version: revisionNumber,
  latest: matchResultRevisionSchema,
  visible: visibleMatchResultSchema.nullable(),
  updatedAt: instant,
});
export const matchResultHistorySchema = z.array(matchResultRevisionSchema);

const reason = z
  .string()
  .refine((value) => /\S/u.test(value) && [...value.replace(/^ +| +$/g, '')].length <= 300);
const resultWrite = {
  matchId: resultEntityId,
  requestId: z.guid(),
  expectedMatchVersion: revisionNumber,
  expectedResultVersion: resultInteger,
};
const profileWrite = {
  profileId: z.guid(),
  requestId: z.guid(),
  expectedActivationStateVersion: resultInteger,
};
export const matchResultWrites = {
  saveMatchScore: z.strictObject({
    ...resultWrite,
    ...score,
    kind: z.enum(['draft', 'provisional']),
  }),
  publishMatchResult: z.strictObject({ ...resultWrite, revisionNo: revisionNumber }),
  correctMatchResult: z.strictObject({ ...resultWrite, ...score, reason }),
  setScoreProfileActive: z.strictObject({ ...profileWrite, isActive: z.boolean() }),
  suspendScoreProfile: z.strictObject({ ...profileWrite, reason }),
};
export const historyInputSchema = z.strictObject({
  matchId: resultEntityId,
  beforeRevisionNo: revisionNumber.optional(),
  limit: z.int().min(1).max(100).optional(),
});
export const profileScopeSchema = z.strictObject({
  sportId: resultEntityId,
  divisionKey,
});

export const scoreProfileSchema = z.strictObject({
  id: z.guid(),
  sportId: resultEntityId,
  divisionKey,
  version: revisionNumber,
  scoreFormat: z.literal('integer_pair'),
  units: z.string(),
  minScore: resultInteger,
  maxScore: resultInteger,
  allowTies: z.boolean(),
  allowProvisional: z.boolean(),
  allowFinal: z.boolean(),
  approvalRef: z.string().nullable(),
  isActive: z.boolean(),
  isDemo: z.boolean(),
  createdAt: instant,
  activationStateVersion: resultInteger,
  suspendedAt: instant.nullable(),
});
export const scoreProfileChangeSchema = z.strictObject({
  profileId: z.guid(),
  profileVersion: revisionNumber,
  previousActiveVersion: revisionNumber.nullable(),
  isActive: z.boolean(),
  activationStateVersion: revisionNumber,
});
export const scoreProfileSuspensionSchema = scoreProfileChangeSchema.extend({
  suspendedAt: instant,
  reason: z.string(),
});

export type PublicMatchResult = z.infer<typeof publicMatchResultSchema>;
export type VisibleMatchResult = z.infer<typeof visibleMatchResultSchema>;
export type AdminMatchResult = z.infer<typeof adminMatchResultSchema>;
export type MatchResultRevision = z.infer<typeof matchResultRevisionSchema>;
export type MatchResultHistory = z.infer<typeof matchResultHistorySchema>;
export type ResultMutationReceipt = AdminMatchResult;
export type SaveMatchScoreInput = z.infer<typeof matchResultWrites.saveMatchScore>;
export type PublishMatchResultInput = z.infer<typeof matchResultWrites.publishMatchResult>;
export type CorrectMatchResultInput = z.infer<typeof matchResultWrites.correctMatchResult>;
export type SetScoreProfileActiveInput = z.infer<typeof matchResultWrites.setScoreProfileActive>;
export type SuspendScoreProfileInput = z.infer<typeof matchResultWrites.suspendScoreProfile>;
export type MatchResultHistoryInput = z.infer<typeof historyInputSchema>;
export type ScoreProfileScope = z.infer<typeof profileScopeSchema>;
export type ScoreProfile = z.infer<typeof scoreProfileSchema>;
export type ScoreProfileChange = z.infer<typeof scoreProfileChangeSchema>;
export type ScoreProfileSuspension = z.infer<typeof scoreProfileSuspensionSchema>;
