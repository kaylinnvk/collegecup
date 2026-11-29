import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { Card } from '@/components/ui';
import { repositories } from '@/data/adapters';
import { PageMore, SportsQueryState, SportsStatus } from './CompetitionUi';
import { publicSportsKey, useSportsCopy } from './sportsUi';

export function PublicCompetitionsPage() {
  const { t, label } = useSportsCopy();
  const query = useInfiniteQuery({
    queryKey: [...publicSportsKey, 'editions'],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => repositories.sports.listCompetitions({ cursor: pageParam }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const rows = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <PageContainer>
      <SectionHeading title={t('publicCompetitions')} />
      <div className="grid gap-4">
        <SportsQueryState
          pending={query.isPending}
          error={query.error}
          empty={!rows.length}
          retry={() => void query.refetch()}
        >
          {rows.map((row) => (
            <Card className="grid gap-2" key={row.id}>
              <h2>
                <Link className="text-link" to={'/competitions/' + row.id}>
                  {label(row.title)}
                </Link>
              </h2>
              {row.isDemo && <p>{t('demo')}</p>}
              <p>{label(row.description)}</p>
            </Card>
          ))}
          <PageMore
            more={query.hasNextPage}
            busy={query.isFetchingNextPage}
            load={() => void query.fetchNextPage()}
          />
        </SportsQueryState>
      </div>
    </PageContainer>
  );
}

export function PublicCompetitionPage() {
  const { id = '' } = useParams();
  const { t, label, date } = useSportsCopy();
  const edition = useQuery({
    queryKey: [...publicSportsKey, 'edition', id],
    queryFn: () => repositories.sports.getCompetition({ id }),
  });
  const fixtures = useInfiniteQuery({
    queryKey: [...publicSportsKey, 'fixtures', id],
    initialPageParam: undefined as string | undefined,
    enabled: Boolean(edition.data),
    queryFn: ({ pageParam }) =>
      repositories.sports.listMatches({ competitionId: id, cursor: pageParam }),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
  const rows = fixtures.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <PageContainer>
      <SectionHeading title={edition.data ? label(edition.data.title) : t('edition')} />
      <div className="grid gap-4">
        <Link className="text-link" to="/competitions">
          {t('publicCompetitions')}
        </Link>
        <SportsQueryState
          pending={edition.isPending}
          error={edition.error}
          empty={!edition.data}
          retry={() => void edition.refetch()}
        >
          {edition.data && (
            <Card className="grid gap-3">
              {edition.data.isDemo && <p>{t('demo')}</p>}
              <p>{label(edition.data.description)}</p>
              <h2>{t('slots')}</h2>
              <ul className="grid gap-2">
                {edition.data.sportSlots.map((slot) => (
                  <li key={slot.id}>
                    {label(slot.sport.name)} ·{' '}
                    {slot.divisionName ? label(slot.divisionName) : slot.divisionKey}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <h2>{t('fixtures')}</h2>
          <SportsQueryState
            pending={fixtures.isPending}
            error={fixtures.error}
            empty={!rows.length}
            retry={() => void fixtures.refetch()}
          >
            {rows.map((row) => (
              <Card className="grid gap-2" key={row.id}>
                <Link className="text-link" to={'/matches/' + row.id}>
                  {label(row.homeCollege.name)} / {label(row.awayCollege.name)}
                </Link>
                <p>{date(row.scheduledAt)}</p>
                <div>
                  <SportsStatus value={row.status} />
                </div>
              </Card>
            ))}
            <PageMore
              more={fixtures.hasNextPage}
              busy={fixtures.isFetchingNextPage}
              load={() => void fixtures.fetchNextPage()}
            />
          </SportsQueryState>
        </SportsQueryState>
      </div>
    </PageContainer>
  );
}

export function PublicMatchPage() {
  const { id = '' } = useParams();
  const { t, label, date } = useSportsCopy();
  const query = useQuery({
    queryKey: [...publicSportsKey, 'match', id],
    queryFn: () => repositories.sports.getMatch({ id }),
  });
  const match = query.data;
  return (
    <PageContainer>
      <SectionHeading
        title={
          match
            ? label(match.homeCollege.name) + ' / ' + label(match.awayCollege.name)
            : t('fixtures')
        }
      />
      <SportsQueryState
        pending={query.isPending}
        error={query.error}
        empty={!match}
        retry={() => void query.refetch()}
      >
        {match && (
          <Card className="grid gap-3">
            {match.isDemo && <p>{t('demo')}</p>}
            <p>{date(match.scheduledAt)}</p>
            {match.venue && <p>{label(match.venue)}</p>}
            <div>
              <SportsStatus value={match.status} />
            </div>
            <Link className="text-link" to={'/competitions/' + match.competitionId}>
              {t('edition')}
            </Link>
          </Card>
        )}
      </SportsQueryState>
    </PageContainer>
  );
}
