import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { Button, Card, DataTable, EmptyState, Input, Spinner } from '@/components/ui';
import { repositories } from '@/data/adapters';
import { RepositoryError } from '@/data/contracts';
import {
  dashboardResultStatus,
  type ResultDashboardFilters,
} from '@/data/contracts/resultDashboard';
import { Choice, PageMore, SportsStatus } from '../competitions/CompetitionUi';
import { collectOptions } from '../competitions/sportsUi';
import { ResultAvailability, ResultLoadError, ResultStatus } from './ResultWidgets';
import { useAdminResults, useResultCopy, useResultDenial, isResultDenied } from './resultUi';

export function ResultDashboardPage() {
  const { t, label, date } = useResultCopy();
  const key = useAdminResults();
  const [filters, setFilters] = useState<ResultDashboardFilters>({});
  const refs = useQuery({
    queryKey: [...key, 'references'],
    retry: false,
    queryFn: async ({ signal }) => {
      const [seasons, competitions, sports, colleges] = await Promise.all([
        repositories.sports.listSeasons(),
        collectOptions(
          (cursor) => repositories.sports.listCompetitions({ scope: 'admin', limit: 100, cursor }),
          signal,
        ),
        collectOptions(
          (cursor) => repositories.sports.listSports({ scope: 'admin', limit: 100, cursor }),
          signal,
        ),
        repositories.profile.listColleges(),
      ]);
      return { seasons, competitions, sports, colleges };
    },
  });
  const dashboard = useInfiniteQuery({
    queryKey: [...key, 'dashboard', filters],
    retry: false,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) =>
      repositories.results.listAdminDashboard({ ...filters, cursor: pageParam }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const denied = useResultDenial([refs.error, dashboard.error].find(isResultDenied));
  const data = refs.data;
  const page = dashboard.data?.pages[0];
  const counts = page?.counts;
  const items = dashboard.data?.pages.flatMap((entry) => entry.items) ?? [];
  const options = (rows: { value: string; label: string }[]) => [
    { value: 'all', label: t('all') },
    ...rows,
  ];
  const select = (name: 'seasonId' | 'competitionId' | 'sportId' | 'collegeId', value: string) =>
    setFilters((current) => ({
      ...current,
      [name]: value === 'all' ? undefined : value,
      ...(name === 'seasonId' && { competitionId: undefined }),
    }));
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const field = new FormData(event.currentTarget).get('search');
    if (typeof field === 'string')
      setFilters((current) => ({ ...current, search: field.trim() || undefined }));
  }

  return (
    <PageContainer>
      <SectionHeading title={t('title')} />
      {denied ? (
        <ResultLoadError error={new RepositoryError('FORBIDDEN')} />
      ) : (
        <div className="grid grid-cols-1 gap-5">
          <nav className="flex flex-wrap gap-4" aria-label={t('navigation')}>
            <Link className="text-link" to="/admin">
              {t('backAdmin')}
            </Link>
            <Link className="text-link" to="/admin/matches">
              {t('manageFixtures')}
            </Link>
          </nav>
          {data && !refs.error && (
            <Card className="grid gap-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Choice
                  label={t('season')}
                  value={filters.seasonId ?? 'all'}
                  onChange={(value) => select('seasonId', value)}
                  options={options(data.seasons.map((row) => ({ value: row.id, label: row.name })))}
                />
                <Choice
                  label={t('competition')}
                  value={filters.competitionId ?? 'all'}
                  onChange={(value) => select('competitionId', value)}
                  options={options(
                    data.competitions
                      .filter((row) => !filters.seasonId || row.seasonId === filters.seasonId)
                      .map((row) => ({ value: row.id, label: label(row.title) })),
                  )}
                />
                <Choice
                  label={t('sport')}
                  value={filters.sportId ?? 'all'}
                  onChange={(value) => select('sportId', value)}
                  options={options(
                    data.sports.map((row) => ({ value: row.id, label: label(row.name) })),
                  )}
                />
                <Choice
                  label={t('college')}
                  value={filters.collegeId ?? 'all'}
                  onChange={(value) => select('collegeId', value)}
                  options={options(
                    data.colleges.map((row) => ({
                      value: row.id,
                      label: label({ en: row.nameEn, zh: row.nameZh }),
                    })),
                  )}
                />
                <Choice
                  label={t('resultStatus')}
                  value={filters.status ?? 'all'}
                  options={options(
                    dashboardResultStatus.options.map((value) => ({
                      value,
                      label: t('status.' + value),
                    })),
                  )}
                  onChange={(value) => {
                    const status = dashboardResultStatus.safeParse(value);
                    setFilters((current) => ({
                      ...current,
                      status: status.success ? status.data : undefined,
                    }));
                  }}
                />
                <form onSubmit={search} className="grid min-w-0 gap-2">
                  <label className="grid gap-2">
                    {t('search')}
                    <Input name="search" type="search" maxLength={120} />
                  </label>
                  <Button type="submit" variant="secondary">
                    {t('applySearch')}
                  </Button>
                </form>
              </div>
            </Card>
          )}
          {refs.error && <ResultLoadError error={refs.error} retry={() => void refs.refetch()} />}
          {dashboard.isPending || refs.isPending ? (
            <Spinner label={t('loading')} />
          ) : dashboard.error ? (
            <ResultLoadError error={dashboard.error} retry={() => void dashboard.refetch()} />
          ) : (
            <>
              {counts && (
                <dl
                  className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
                  aria-label={t('overview')}
                >
                  {(['eligible', 'awaiting', 'provisional', 'published', 'review'] as const).map(
                    (name) => (
                      <Card key={name} className="grid gap-1">
                        <dt>{t('counts.' + name)}</dt>
                        <dd className="font-bold tabular-nums">{counts[name]}</dd>
                      </Card>
                    ),
                  )}
                </dl>
              )}
              {items.length === 0 ? (
                <EmptyState title={t('empty')} />
              ) : (
                <div className="min-w-0 [&_.data-table]:min-w-3xl">
                  <DataTable
                    headers={[
                      t('fixture'),
                      t('competition'),
                      t('matchDate'),
                      t('fixtureStatus'),
                      t('resultStatus'),
                      t('publishedScore'),
                    ]}
                    rows={items.map((row) => {
                      const fixture = row.fixture;
                      return [
                        <div key="fixture" className="grid gap-1">
                          <Link className="text-link" to={'/admin/results/' + fixture.id}>
                            {label(fixture.homeCollege.name)} – {label(fixture.awayCollege.name)}
                          </Link>
                          <small>{fixture.fixtureKey}</small>
                          {fixture.isDemo && <small>{t('simulation')}</small>}
                        </div>,
                        <div key="competition" className="grid gap-1">
                          {label(row.competitionTitle)}
                          <small>
                            {label(row.sportName)} ·{' '}
                            {row.divisionName ? label(row.divisionName) : row.divisionKey}
                          </small>
                        </div>,
                        date(fixture.scheduledAt),
                        <SportsStatus key="status" value={fixture.status} />,
                        <div key="result" className="grid justify-items-start gap-2">
                          <ResultStatus status={row.status} />
                          <ResultAvailability row={row} />
                        </div>,
                        row.publishedScore
                          ? `${row.publishedScore.homeScore} – ${row.publishedScore.awayScore}`
                          : '—',
                      ];
                    })}
                  />
                </div>
              )}
              <PageMore
                more={dashboard.hasNextPage}
                busy={dashboard.isFetchingNextPage}
                load={() => void dashboard.fetchNextPage()}
              />
            </>
          )}
        </div>
      )}
    </PageContainer>
  );
}
