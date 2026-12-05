import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { ButtonLink, EmptyState, SegmentedControl } from '@/components/ui';
import type { CompetitionEdition } from '@/data/contracts/sports';
import { CompetitionTile } from '../components/CompetitionTile';
import { FixtureCard } from '../components/FixtureCard';
import { HighlightsPreview } from '../components/HighlightsPreview';
import { QueryBoundary } from '../components/QueryBoundary';
import {
  competitionPhase,
  sortCompetitions,
  isAwaitingResult,
  sortFixturesByTime,
  type Phase,
} from '../lib/sportsRead';
import { usePublicCopy } from '../lib/usePublicCopy';
import { useCompetitions, useOpenFixtures } from '../lib/usePublicSports';

const UPCOMING_LIMIT = 6;
type PhaseFilter = 'all' | Phase;
const phaseFilters: PhaseFilter[] = ['all', 'ongoing', 'upcoming', 'past'];

function sportOptions(rows: CompetitionEdition[]) {
  const seen = new Map<string, CompetitionEdition['sportSlots'][number]['sport']>();
  for (const row of rows) {
    for (const slot of row.sportSlots) {
      if (!seen.has(slot.sport.id)) seen.set(slot.sport.id, slot.sport);
    }
  }
  return [...seen.values()].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.id.localeCompare(b.id),
  );
}

/** Public discovery: live matches, filterable competitions, what is next, and photo highlights. */
export function EventsPage() {
  const events = useTranslation('events');
  const { t, label } = usePublicCopy();
  const competitions = useCompetitions();
  const live = useOpenFixtures('live');
  const scheduled = useOpenFixtures('scheduled');
  const [phase, setPhase] = useState<PhaseFilter>('all');
  const [sport, setSport] = useState('all');

  const allCompetitions = useMemo(() => competitions.data ?? [], [competitions.data]);
  const byId = useMemo(
    () => new Map(allCompetitions.map((row) => [row.id, row])),
    [allCompetitions],
  );
  const sports = useMemo(() => sportOptions(allCompetitions), [allCompetitions]);
  const visible = useMemo(
    () =>
      sortCompetitions(allCompetitions).filter(
        (row) =>
          (phase === 'all' || competitionPhase(row) === phase) &&
          (sport === 'all' || row.sportSlots.some((slot) => slot.sport.id === sport)),
      ),
    [allCompetitions, phase, sport],
  );
  const upcoming = useMemo(
    () =>
      sortFixturesByTime((scheduled.data ?? []).filter((row) => !isAwaitingResult(row))).slice(
        0,
        UPCOMING_LIMIT,
      ),
    [scheduled.data],
  );
  const liveRows = live.data ?? [];

  return (
    <PageContainer className="public-page">
      <SectionHeading title={events.t('title')} description={events.t('description')} />

      {liveRows.length > 0 && (
        <section className="public-section" aria-labelledby="events-live">
          <h2 id="events-live">{t('events.liveNow')}</h2>
          <div className="fixture-grid">
            {liveRows.map((fixture) => (
              <FixtureCard
                key={fixture.id}
                fixture={fixture}
                competition={byId.get(fixture.competitionId)}
              />
            ))}
          </div>
        </section>
      )}

      <section className="public-section" aria-labelledby="events-competitions">
        <h2 id="events-competitions">{t('events.competitions')}</h2>
        <QueryBoundary query={competitions}>
          {allCompetitions.length === 0 ? (
            <EmptyState title={t('events.emptyTitle')} description={t('events.emptyDescription')} />
          ) : (
            <>
              <div className="public-filters">
                <div className="public-filter-scroll">
                  <SegmentedControl
                    ariaLabel={t('events.timeFilter')}
                    value={phase}
                    onValueChange={(value) => setPhase(value as PhaseFilter)}
                    items={phaseFilters.map((value) => ({
                      value,
                      label: t(`events.phase.${value}`),
                    }))}
                  />
                </div>
                {sports.length > 1 && (
                  <div className="public-filter-scroll">
                    <SegmentedControl
                      ariaLabel={t('events.sportFilter')}
                      value={sport}
                      onValueChange={setSport}
                      items={[
                        { value: 'all', label: t('events.allSports') },
                        ...sports.map((item) => ({ value: item.id, label: label(item.name) })),
                      ]}
                    />
                  </div>
                )}
              </div>
              {visible.length === 0 ? (
                <EmptyState description={t('events.emptyFilter')} />
              ) : (
                <div className="competition-grid">
                  {visible.map((row) => (
                    <CompetitionTile key={row.id} competition={row} />
                  ))}
                </div>
              )}
            </>
          )}
        </QueryBoundary>
      </section>

      {upcoming.length > 0 && (
        <section className="public-section" aria-labelledby="events-upcoming">
          <h2 id="events-upcoming">{t('events.upcomingFixtures')}</h2>
          <div className="fixture-grid">
            {upcoming.map((fixture) => (
              <FixtureCard
                key={fixture.id}
                fixture={fixture}
                competition={byId.get(fixture.competitionId)}
              />
            ))}
          </div>
        </section>
      )}

      <section className="public-section" aria-labelledby="events-highlights">
        <div className="public-section__head">
          <h2 id="events-highlights">{t('events.highlights')}</h2>
          <ButtonLink to="/highlights" variant="secondary">
            {t('highlights.viewAll')}
          </ButtonLink>
        </div>
        <HighlightsPreview />
      </section>
    </PageContainer>
  );
}
