import { Link } from 'react-router-dom';
import { MatchCard } from '@/components/shared';
import type { CompetitionEdition, Fixture } from '@/data/contracts/sports';
import type { PublicMatchResult } from '@/types/matchResults';
import { collegeSlugOf, crestFor, scoreText, slotLabel, sportSlotOf } from '../lib/sportsRead';
import { usePublicCopy } from '../lib/usePublicCopy';

const cardStatus = {
  scheduled: 'upcoming',
  live: 'live',
  completed: 'completed',
  postponed: 'postponed',
  cancelled: 'cancelled',
} as const;

/** Shared MatchCard plus a stretched link to the match page. Shows a score once one is published. */
export function FixtureCard({
  fixture,
  competition,
  result,
}: {
  fixture: Fixture;
  competition?: CompetitionEdition;
  result?: PublicMatchResult | null;
}) {
  const { t, label, dateTime } = usePublicCopy();
  const slot = sportSlotOf(fixture, competition);
  const home = label(fixture.homeCollege.name);
  const away = label(fixture.awayCollege.name);
  const sport = slot && competition ? slotLabel(slot, competition.sportSlots, label) : undefined;

  return (
    <div className="fixture-card">
      <MatchCard
        title={competition ? label(competition.title) : `${home} / ${away}`}
        status={cardStatus[fixture.status]}
        statusLabel={t(`match.status.${fixture.status}`)}
        home={{
          name: home,
          logoSrc: crestFor(fixture.homeCollege.slug),
          collegeSlug: collegeSlugOf(fixture.homeCollege.slug),
        }}
        away={{
          name: away,
          logoSrc: crestFor(fixture.awayCollege.slug),
          collegeSlug: collegeSlugOf(fixture.awayCollege.slug),
        }}
        score={scoreText(result)}
        detail={
          result?.isDemo
            ? `${dateTime(fixture.scheduledAt) ?? t('match.timeTbc')} · ${t('match.demoResult')}`
            : (dateTime(fixture.scheduledAt) ?? t('match.timeTbc'))
        }
        venue={fixture.venue ? label(fixture.venue) : undefined}
        sport={sport}
      />
      <Link
        className="fixture-card__link"
        to={`/matches/${fixture.id}`}
        aria-label={t('match.ariaLabel', { home, away })}
      />
    </div>
  );
}
