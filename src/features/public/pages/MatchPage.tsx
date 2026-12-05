import { ChevronLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageContainer } from '@/components/layout/PageContainer';
import { MatchCard } from '@/components/shared';
import { EmptyState } from '@/components/ui';
import { RepositoryError } from '@/data/contracts';
import { QueryBoundary } from '../components/QueryBoundary';
import { collegeSlugOf, crestFor, scoreText, slotLabel } from '../lib/sportsRead';
import { usePublicCopy } from '../lib/usePublicCopy';
import { useMatchResult } from '../lib/usePublicResults';
import { useCompetition, useMatch } from '../lib/usePublicSports';

const cardStatus = {
  scheduled: 'upcoming',
  live: 'live',
  completed: 'completed',
  postponed: 'postponed',
  cancelled: 'cancelled',
} as const;

export function MatchPage() {
  const { id = '' } = useParams();
  const { t, label, dateTime } = usePublicCopy();
  const match = useMatch(id);
  const competition = useCompetition(match.data?.competitionId ?? '', Boolean(match.data));
  const result = useMatchResult(id, Boolean(match.data)).data;
  const data = match.data;
  // Repositories answer `null` for a missing or unpublished record; NOT_FOUND is accepted too.
  const notFound =
    (match.isSuccess && match.data === null) ||
    (match.error instanceof RepositoryError && match.error.code === 'NOT_FOUND');
  const edition = competition.data;
  const slot = edition?.sportSlots.find((item) => item.id === data?.competitionSportId);

  return (
    <PageContainer className="public-page">
      <Link
        className="text-link public-back"
        to={data ? `/competitions/${data.competitionId}` : '/competitions'}
      >
        <ChevronLeft aria-hidden="true" />
        {edition ? label(edition.title) : t('competition.all')}
      </Link>
      {notFound ? (
        <EmptyState title={t('match.notFoundTitle')} description={t('match.notFoundDescription')} />
      ) : (
        <QueryBoundary query={match}>
          {data && (
            <>
              <h1 className="sr-only">
                {t('match.ariaLabel', {
                  home: label(data.homeCollege.name),
                  away: label(data.awayCollege.name),
                })}
              </h1>
              <MatchCard
                title={edition ? label(edition.title) : ''}
                status={cardStatus[data.status]}
                statusLabel={t(`match.status.${data.status}`)}
                home={{
                  name: label(data.homeCollege.name),
                  logoSrc: crestFor(data.homeCollege.slug),
                  collegeSlug: collegeSlugOf(data.homeCollege.slug),
                }}
                away={{
                  name: label(data.awayCollege.name),
                  logoSrc: crestFor(data.awayCollege.slug),
                  collegeSlug: collegeSlugOf(data.awayCollege.slug),
                }}
                score={scoreText(result)}
                detail={
                  result?.isDemo
                    ? `${dateTime(data.scheduledAt) ?? t('match.timeTbc')} · ${t('match.demoResult')}`
                    : (dateTime(data.scheduledAt) ?? t('match.timeTbc'))
                }
                venue={data.venue ? label(data.venue) : undefined}
                sport={edition && slot ? slotLabel(slot, edition.sportSlots, label) : undefined}
              />
            </>
          )}
        </QueryBoundary>
      )}
    </PageContainer>
  );
}
