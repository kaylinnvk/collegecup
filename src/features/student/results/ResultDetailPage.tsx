import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import {
  Button,
  Card,
  DataTable,
  Dialog,
  EmptyState,
  Input,
  Spinner,
  StatusBadge,
  Textarea,
  Toast,
} from '@/components/ui';
import { repositories } from '@/data/adapters';
import { RepositoryError } from '@/data/contracts';
import { publicResultKeys } from '@/data/contracts/publicMatchResults';
import type { ResultDashboardRow } from '@/data/contracts/resultDashboard';
import type {
  AdminMatchResult,
  MatchResultHistory,
  ResultMutationReceipt,
  ScoreProfile,
  ScoreProfileChange,
} from '@/types/matchResults';
import { PageMore, SportsStatus } from '../competitions/CompetitionUi';
import { ResultAvailability, ResultLoadError, ResultStatus } from './ResultWidgets';
import { isResultDenied, useAdminResults, useResultCopy, useResultDenial } from './resultUi';

type Receipt = ResultMutationReceipt | ScoreProfileChange;
interface Action {
  signature: string;
  title: string;
  summary: string;
  reason?: boolean;
  destructive?: boolean;
  run: (requestId: string, reason: string) => Promise<Receipt>;
}

function ResultConfirmation({
  action,
  requestId,
  onClose,
  onSuccess,
  onFailure,
}: {
  action: Action;
  requestId: (signature: string, reason: string) => string;
  onClose: () => void;
  onSuccess: (receipt: Receipt) => void;
  onFailure: (error: unknown) => void;
}) {
  const { t, errorText } = useResultCopy();
  const [badReason, setBadReason] = useState(false);
  const mutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => action.run(id, reason),
    onSuccess,
    onError: onFailure,
  });
  const close = useCallback(() => {
    if (!mutation.isPending) onClose();
  }, [mutation.isPending, onClose]);
  const conflict = mutation.error instanceof RepositoryError && mutation.error.code === 'CONFLICT';
  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending || conflict) return;
    const value = new FormData(event.currentTarget).get('reason');
    const reason = typeof value === 'string' ? value.trim() : '';
    if (action.reason && !reason) {
      setBadReason(true);
      return;
    }
    setBadReason(false);
    mutation.mutate({ id: requestId(action.signature, reason), reason });
  }
  return (
    <Dialog open title={action.title} onClose={close}>
      <form className="grid gap-4" onSubmit={confirm}>
        <p className="break-words whitespace-pre-line">{action.summary}</p>
        {action.reason && (
          <label className="grid gap-2">
            {t('suspensionReason')}
            <Textarea
              name="reason"
              required
              maxLength={300}
              disabled={mutation.isPending || conflict}
            />
          </label>
        )}
        {badReason && <p role="alert">{t('errors.INVALID_REASON')}</p>}
        {mutation.isError && <p role="alert">{errorText(mutation.error)}</p>}
        <div className="flex flex-wrap gap-3">
          <Button
            type="submit"
            variant={action.destructive ? 'destructive' : 'primary'}
            disabled={conflict}
            loading={mutation.isPending}
          >
            {t('confirm')}
          </Button>
          <Button type="button" variant="secondary" onClick={close} disabled={mutation.isPending}>
            {t('dismiss')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function ScoreForm({
  row,
  profile,
  result,
  teams,
  onAction,
}: {
  row: ResultDashboardRow;
  profile: ScoreProfile;
  result: AdminMatchResult | null;
  teams: string;
  onAction: (action: Action) => void;
}) {
  const { t, label } = useResultCopy();
  const [error, setError] = useState('');
  const [correcting, setCorrecting] = useState(false);
  const { fixture } = row;
  const latest = result?.latest;
  const final = latest?.kind === 'published';
  const versions = {
    matchId: fixture.id,
    expectedMatchVersion: fixture.version,
    expectedResultVersion: result?.version ?? 0,
  };
  const wantProvisional = fixture.status === 'live';
  const canPublish = Boolean(
    latest && !final && fixture.status === 'completed' && profile.allowFinal,
  );
  const canEnter =
    profile.scoreFormat === 'integer_pair' &&
    row.eligible &&
    (wantProvisional ? profile.allowProvisional : profile.allowFinal);
  const scoreText = (homeScore: number, awayScore: number) => `${homeScore} – ${awayScore}`;
  const context = `${teams}\n${label(row.competitionTitle)}`;

  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const home = data.get('homeScore');
    const away = data.get('awayScore');
    const homeScore = Number(home);
    const awayScore = Number(away);
    const reasonValue = data.get('reason');
    const reason = typeof reasonValue === 'string' ? reasonValue.trim() : '';
    if (
      !home ||
      !away ||
      !Number.isInteger(homeScore) ||
      !Number.isInteger(awayScore) ||
      homeScore < profile.minScore ||
      awayScore < profile.minScore ||
      homeScore > profile.maxScore ||
      awayScore > profile.maxScore ||
      (!profile.allowTies && homeScore === awayScore)
    ) {
      setError(t('errors.INVALID_SCORE'));
      return;
    }
    if (final && !reason) {
      setError(t('errors.MISSING_CORRECTION_REASON'));
      return;
    }
    setError('');
    const payload = { ...versions, homeScore, awayScore };
    const score = scoreText(homeScore, awayScore);
    onAction(
      final
        ? {
            signature: JSON.stringify(['correct', payload, reason]),
            title: t('reviewCorrection'),
            summary: `${context}\n${t('previousScore')}: ${scoreText(latest.homeScore, latest.awayScore)}\n${t('newScore')}: ${score}\n${reason}`,
            destructive: true,
            run: (requestId) =>
              repositories.results.correctMatchResult({ ...payload, requestId, reason }),
          }
        : {
            signature: JSON.stringify([wantProvisional ? 'provisional' : 'draft', payload]),
            title: t(wantProvisional ? 'reviewProvisional' : 'reviewDraft'),
            summary: `${context}\n${score}`,
            run: (requestId) =>
              repositories.results.saveMatchScore({
                ...payload,
                requestId,
                kind: wantProvisional ? 'provisional' : 'draft',
              }),
          },
    );
  }
  return (
    <>
      {canPublish && latest && (
        <Button
          onClick={() =>
            onAction({
              signature: JSON.stringify(['publish', versions, latest.revisionNo]),
              title: t('reviewPublication'),
              summary: `${context}\n${scoreText(latest.homeScore, latest.awayScore)}\n${t('publishWarning')}`,
              run: (requestId) =>
                repositories.results.publishMatchResult({
                  ...versions,
                  revisionNo: latest.revisionNo,
                  requestId,
                }),
            })
          }
        >
          {t('publish')}
        </Button>
      )}
      {canEnter && final && !correcting && (
        <Button variant="secondary" onClick={() => setCorrecting(true)}>
          {t('correct')}
        </Button>
      )}
      {canEnter && (!final || correcting) && (
        <form className="grid gap-3" onSubmit={review}>
          {final && (
            <p>
              {t('previousScore')}
              {' · '}
              {scoreText(latest.homeScore, latest.awayScore)}
            </p>
          )}
          <p id="score-profile-hint">
            {t('range', { min: profile.minScore, max: profile.maxScore, units: profile.units })}{' '}
            {t(profile.allowTies ? 'tiesAllowed' : 'tiesDenied')}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {(['homeScore', 'awayScore'] as const).map((name) => (
              <label key={name} className="grid gap-2">
                {t(name)}
                <Input
                  name={name}
                  type="number"
                  min={profile.minScore}
                  max={profile.maxScore}
                  step={1}
                  required
                  defaultValue={latest?.[name]}
                  aria-describedby="score-profile-hint"
                />
              </label>
            ))}
          </div>
          {final && (
            <label className="grid gap-2">
              {t('correctionReason')}
              <Textarea name="reason" required maxLength={300} />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="submit">
              {t(
                final ? 'reviewCorrection' : wantProvisional ? 'reviewProvisional' : 'reviewDraft',
              )}
            </Button>
            {final && (
              <Button
                variant="secondary"
                onClick={() => {
                  setCorrecting(false);
                  setError('');
                }}
              >
                {t('dismiss')}
              </Button>
            )}
          </div>
        </form>
      )}
    </>
  );
}

function History({ rows, current }: { rows: MatchResultHistory; current?: number }) {
  const { t, date } = useResultCopy();
  if (!rows.length) return <EmptyState title={t('historyEmpty')} />;
  return (
    <div className="min-w-0 [&_.data-table]:min-w-3xl">
      <DataTable
        headers={[
          t('revision'),
          t('score'),
          t('resultStatus'),
          t('recordedAt'),
          t('recordedBy'),
          t('correctionReason'),
          t('publication'),
        ]}
        rows={rows.map((row) => [
          <span key="revision">
            {row.revisionNo}
            {row.revisionNo === current && <> · {t('current')}</>}
          </span>,
          `${row.homeScore} – ${row.awayScore}`,
          <ResultStatus key="status" status={row.kind} />,
          date(row.recordedAt),
          <span key="actor" className="break-all">
            {row.recordedBy}
          </span>,
          <span key="reason" className="break-words">
            {row.reason ?? '—'}
          </span>,
          row.publishedAt ? date(row.publishedAt) : t('notPublished'),
        ])}
      />
    </div>
  );
}

export function ResultDetailPage() {
  const { t, label, date } = useResultCopy();
  const { matchId = '' } = useParams();
  const key = useAdminResults();
  const queryClient = useQueryClient();
  const [action, setAction] = useState<Action>();
  const [notice, setNotice] = useState('');
  const [commandError, setCommandError] = useState<unknown>();
  const receipts = useRef(new Map<string, string>());
  function requestId(signature: string, reason: string) {
    const identity = JSON.stringify([signature, reason]);
    const saved = receipts.current.get(identity);
    if (saved) return saved;
    const next = crypto.randomUUID();
    receipts.current.set(identity, next);
    return next;
  }
  const summary = useQuery({
    queryKey: [...key, 'fixture', matchId],
    retry: false,
    queryFn: () => repositories.results.listAdminDashboard({ matchId, limit: 1 }),
  });
  const row = summary.data?.items[0];
  const result = useQuery({
    queryKey: [...key, 'result', matchId],
    retry: false,
    queryFn: () => repositories.results.getAdminResult(matchId),
  });
  const profiles = useQuery({
    queryKey: [...key, 'profiles', row?.sportId, row?.divisionKey],
    enabled: Boolean(row),
    retry: false,
    queryFn: () =>
      repositories.results.listScoreProfiles({
        sportId: row!.sportId,
        divisionKey: row!.divisionKey,
      }),
  });
  const history = useInfiniteQuery({
    queryKey: [...key, 'history', matchId],
    enabled: Boolean(row),
    retry: false,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) =>
      repositories.results.listResultHistory({ matchId, beforeRevisionNo: pageParam, limit: 25 }),
    getNextPageParam: (page) => (page.length === 25 ? page.at(-1)?.revisionNo : undefined),
  });
  const denied = useResultDenial(
    [summary.error, result.error, profiles.error, history.error, commandError].find(isResultDenied),
  );
  const error = summary.error ?? result.error ?? profiles.error;
  const busy = summary.isPending || result.isPending || (Boolean(row) && profiles.isPending);
  const profile = profiles.data?.find((entry) => entry.id === row?.profileId);
  const latest = result.data?.latest;
  const profileMatches = !latest || latest.profileId === row?.profileId;

  function start(selected: Action) {
    setNotice('');
    setAction(selected);
  }
  function success(receipt: Receipt) {
    setAction(undefined);
    setNotice(
      'latest' in receipt
        ? t('revisionSaved', { revision: receipt.latest.revisionNo })
        : t('profileSaved'),
    );
    void queryClient.invalidateQueries({ queryKey: key });
    if ('latest' in receipt && receipt.latest.kind === 'published') {
      void queryClient.invalidateQueries({ queryKey: publicResultKeys.all });
    }
  }
  function failure(value: unknown) {
    if (isResultDenied(value)) setCommandError(value);
    if (
      value instanceof RepositoryError &&
      (value.code === 'CONFLICT' || value.code === 'VALIDATION_ERROR')
    )
      void queryClient.invalidateQueries({ queryKey: key });
  }
  const close = useCallback(() => setAction(undefined), []);
  const fixture = row?.fixture;
  const teams = fixture
    ? `${label(fixture.homeCollege.name)} – ${label(fixture.awayCollege.name)}`
    : '';
  const canManage = Boolean(
    row?.eligible && profile?.approvalRef && !profile.suspendedAt && profileMatches,
  );
  return (
    <PageContainer>
      <SectionHeading title={teams && !denied ? teams : t('title')} />
      <div className="grid grid-cols-1 gap-5">
        <nav className="flex flex-wrap gap-4" aria-label={t('navigation')}>
          <Link className="text-link" to="/admin/results">
            {t('backResults')}
          </Link>
          {fixture && !denied && (
            <Link className="text-link" to={'/admin/matches?competition=' + fixture.competitionId}>
              {t('manageFixtures')}
            </Link>
          )}
        </nav>
        {denied ? (
          <ResultLoadError error={new RepositoryError('FORBIDDEN')} />
        ) : busy ? (
          <Spinner label={t('loading')} />
        ) : error ? (
          <ResultLoadError
            error={error}
            retry={() => {
              void summary.refetch();
              void result.refetch();
              if (row) void profiles.refetch();
            }}
          />
        ) : !row || !fixture ? (
          <EmptyState title={t('errors.MATCH_NOT_FOUND')} />
        ) : (
          <>
            {notice && <Toast>{notice}</Toast>}
            <Card className="grid gap-3">
              <h2>{label(row.competitionTitle)}</h2>
              <p>
                {label(row.sportName)} ·{' '}
                {row.divisionName ? label(row.divisionName) : row.divisionKey}
              </p>
              <p>
                {date(fixture.scheduledAt)} · {fixture.fixtureKey}
              </p>
              {fixture.isDemo && <p>{t('simulation')}</p>}
              <div className="flex flex-wrap gap-2">
                <SportsStatus value={fixture.status} />
                <ResultStatus status={latest?.kind ?? 'none'} />
                <ResultAvailability row={row} />
              </div>
            </Card>
            <Card className="grid gap-3">
              <h2>{t('score')}</h2>
              {latest && (
                <p>
                  {t('revisionValue', { revision: latest.revisionNo })} · {latest.homeScore} –{' '}
                  {latest.awayScore}
                </p>
              )}
              {result.data?.visible && result.data.visible.revisionNo !== latest?.revisionNo && (
                <p>
                  {t('visibleScore')} · {result.data.visible.homeScore} –{' '}
                  {result.data.visible.awayScore}
                </p>
              )}
              {canManage && profile ? (
                <ScoreForm
                  key={`${fixture.version}:${latest?.revisionNo}:${profile.id}`}
                  row={row}
                  profile={profile}
                  result={result.data ?? null}
                  teams={teams}
                  onAction={start}
                />
              ) : (
                <p>
                  {t(
                    row.profileStatus === 'suspended'
                      ? 'suspendedHelp'
                      : row.profileStatus === 'missing'
                        ? 'missingProfileHelp'
                        : !profileMatches || !profile
                          ? 'refreshHelp'
                          : 'ineligibleHelp',
                  )}
                </p>
              )}
            </Card>
            <Card className="grid gap-3">
              <h2>{t('profiles')}</h2>
              {!profiles.data?.length && <p>{t('missingProfileHelp')}</p>}
              {profiles.data?.map((entry) => (
                <div
                  key={entry.id}
                  className="grid gap-2 border-b border-slate-200 pb-3 last:border-b-0"
                >
                  <h3>{t('profileVersion', { version: entry.version })}</h3>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge tone={entry.approvalRef ? 'success' : 'warning'}>
                      {t(entry.approvalRef ? 'approved' : 'unapproved')}
                    </StatusBadge>
                    <StatusBadge>{t(entry.isActive ? 'active' : 'inactive')}</StatusBadge>
                    {entry.suspendedAt && <StatusBadge tone="error">{t('suspended')}</StatusBadge>}
                    {entry.id === row.profileId && (
                      <StatusBadge>{t(row.profilePinned ? 'pinned' : 'applicable')}</StatusBadge>
                    )}
                  </div>
                  <p>
                    {t('range', { min: entry.minScore, max: entry.maxScore, units: entry.units })}
                  </p>
                  {entry.approvalRef && !entry.suspendedAt && (
                    <div className="flex flex-wrap gap-3">
                      <Button
                        variant="secondary"
                        onClick={() =>
                          start({
                            signature: JSON.stringify([
                              'activation',
                              entry.id,
                              entry.activationStateVersion,
                              !entry.isActive,
                            ]),
                            title: t(entry.isActive ? 'deactivate' : 'activate'),
                            summary: t('activationHelp', { version: entry.version }),
                            run: (requestId) =>
                              repositories.results.setScoreProfileActive({
                                requestId,
                                profileId: entry.id,
                                expectedActivationStateVersion: entry.activationStateVersion,
                                isActive: !entry.isActive,
                              }),
                          })
                        }
                      >
                        {t(entry.isActive ? 'deactivate' : 'activate')}
                      </Button>
                      <Button
                        variant="secondary"
                        onClick={() =>
                          start({
                            signature: JSON.stringify([
                              'suspend',
                              entry.id,
                              entry.activationStateVersion,
                            ]),
                            title: t('suspend'),
                            summary: t('suspensionHelp', { version: entry.version }),
                            reason: true,
                            destructive: true,
                            run: (requestId, reason) =>
                              repositories.results.suspendScoreProfile({
                                requestId,
                                reason,
                                profileId: entry.id,
                                expectedActivationStateVersion: entry.activationStateVersion,
                              }),
                          })
                        }
                      >
                        {t('suspend')}
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </Card>
            <section className="grid grid-cols-1 gap-3">
              <h2>{t('history')}</h2>
              {history.isPending ? (
                <Spinner label={t('loading')} />
              ) : history.error ? (
                <ResultLoadError error={history.error} retry={() => void history.refetch()} />
              ) : (
                <History rows={history.data?.pages.flat() ?? []} current={latest?.revisionNo} />
              )}
              <PageMore
                more={history.hasNextPage}
                busy={history.isFetchingNextPage}
                load={() => void history.fetchNextPage()}
              />
            </section>
            {action && (
              <ResultConfirmation
                action={action}
                requestId={requestId}
                onClose={close}
                onSuccess={success}
                onFailure={failure}
              />
            )}
          </>
        )}
      </div>
    </PageContainer>
  );
}
