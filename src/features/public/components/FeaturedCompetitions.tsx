import { EmptyState } from '@/components/ui';
import { sortCompetitions } from '../lib/sportsRead';
import { usePublicCopy } from '../lib/usePublicCopy';
import { useCompetitions } from '../lib/usePublicSports';
import { CompetitionTile } from './CompetitionTile';

const FEATURED_COUNT = 3;

/** Landing-page strip of the most relevant competitions; silent while loading. */
export function FeaturedCompetitions() {
  const { t } = usePublicCopy();
  const query = useCompetitions();
  if (!query.data) return null;
  const rows = sortCompetitions(query.data).slice(0, FEATURED_COUNT);
  if (!rows.length) {
    return <EmptyState title={t('events.emptyTitle')} description={t('events.emptyDescription')} />;
  }
  return (
    <div className="competition-grid">
      {rows.map((competition) => (
        <CompetitionTile key={competition.id} competition={competition} />
      ))}
    </div>
  );
}
