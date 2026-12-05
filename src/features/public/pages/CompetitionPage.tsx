import { useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageContainer } from '@/components/layout/PageContainer';
import { EmptyState, SegmentedControl, StatusBadge } from '@/components/ui';
import { RepositoryError } from '@/data/contracts';
import { FixtureCard } from '../components/FixtureCard';
import { QueryBoundary } from '../components/QueryBoundary';
import { competitionPhase, groupFixtures, slotLabel, sortFixturesByTime } from '../lib/sportsRead';
import { usePublicCopy } from '../lib/usePublicCopy';
import { useCompetitionResults } from '../lib/usePublicResults';
import { useCompetition, useCompetitionFixtures } from '../lib/usePublicSports';

const phaseTone = { ongoing: 'live', upcoming: 'warning', past: 'neutral' } as const;

export function CompetitionPage() {
  const { id = '' } = useParams();
  const { t, label, dateRange } = usePublicCopy();
  const competition = useCompetition(id);
  const fixtures = useCompetitionFixtures(id, Boolean(competition.data));
  const results = useCompetitionResults(id, Boolean(competition.data));
  const [slotId, setSlotId] = useState('all');

  const data = competition.data;
  const slots = useMemo(() => data?.sportSlots ?? [], [data]);
  const filtered = useMemo(() => {
    const rows = sortFixturesByTime(fixtures.data ?? []);
    return slotId === 'all' ? rows : rows.filter((row) => row.competitionSportId === slotId);
  }, [fixtures.data, slotId]);
  const groups = useMemo(() => groupFixtures(filtered), [filtered]);

  // Repositories answer `null` for a missing or unpublished record; NOT_FOUND is accepted too.
  const notFound =
    (competition.isSuccess && competition.data === null) ||
    (competition.error instanceof RepositoryError && competition.error.code === 'NOT_FOUND');
  const phase = data ? competitionPhase(data) : null;

  return (
    <PageContainer className="public-page">
      <Link className="text-link public-back" to="/competitions">
        <ChevronLeft aria-hidden="true" />
        {t('competition.all')}
      </Link>

      {notFound ? (
        <EmptyState
          title={t('competition.notFoundTitle')}
          description={t('competition.notFoundDescription')}
        />
      ) : (
        <QueryBoundary query={competition}>
          {data && (
            <>
              <header className="section-heading">
                <div className="competition-tile__meta">
                  {phase && (
                    <StatusBadge tone={phaseTone[phase]}>{t(`events.phase.${phase}`)}</StatusBadge>
                  )}
                  <span>{dateRange(data.startsAt, data.endsAt)}</span>
                </div>
                <h1>{label(data.title)}</h1>
                {label(data.description) && <p>{label(data.description)}</p>}
              </header>

              <section className="public-section" aria-labelledby="competition-fixtures">
                <h2 id="competition-fixtures">{t('competition.fixtures')}</h2>
                {slots.length > 1 && (
                  <div className="public-filter-scroll">
                    <SegmentedControl
                      ariaLabel={t('competition.sportFilter')}
                      value={slotId}
                      onValueChange={setSlotId}
                      items={[
                        { value: 'all', label: t('events.allSports') },
                        ...slots.map((slot) => ({
                          value: slot.id,
                          label: slotLabel(slot, slots, label),
                        })),
                      ]}
                    />
                  </div>
                )}
                <QueryBoundary query={fixtures}>
                  {groups.length === 0 ? (
                    <EmptyState
                      description={
                        slotId === 'all'
                          ? t('competition.emptyFixtures')
                          : t('competition.emptySportFixtures')
                      }
                    />
                  ) : (
                    groups.map(({ group, rows }) => (
                      <div className="public-fixture-group" key={group}>
                        <h3>{t(`competition.groups.${group}`)}</h3>
                        <div className="fixture-grid">
                          {rows.map((fixture) => (
                            <FixtureCard
                              key={fixture.id}
                              fixture={fixture}
                              competition={data}
                              result={results.data?.get(fixture.id)}
                            />
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </QueryBoundary>
              </section>
            </>
          )}
        </QueryBoundary>
      )}
    </PageContainer>
  );
}
