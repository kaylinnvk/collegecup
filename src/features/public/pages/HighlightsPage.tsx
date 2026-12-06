import { useMemo, useState } from 'react';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { EmptyState, SegmentedControl } from '@/components/ui';
import { isMockMode } from '@/data/adapters';
import { HighlightEventCard } from '../components/HighlightEventCard';
import { highlightEvents, highlightSports } from '../data/highlights';
import { usePublicCopy } from '../lib/usePublicCopy';

export function HighlightsPage() {
  const { t } = usePublicCopy();
  const [sport, setSport] = useState('all');
  const events = useMemo(
    () =>
      !isMockMode
        ? []
        : sport === 'all'
          ? highlightEvents
          : highlightEvents.filter((event) => event.sport === sport),
    [sport],
  );

  return (
    <PageContainer className="public-page">
      <SectionHeading title={t('highlights.title')} />
      {isMockMode && (
        <div className="public-filter-scroll">
          <SegmentedControl
            ariaLabel={t('highlights.filterLabel')}
            value={sport}
            onValueChange={setSport}
            items={[
              { value: 'all', label: t('highlights.all') },
              ...highlightSports.map((value) => ({ value, label: t(`sports.${value}`) })),
            ]}
          />
        </div>
      )}
      {events.length === 0 ? (
        <EmptyState description={t('highlights.empty')} />
      ) : (
        <div className="highlight-events">
          {events.map((event) => (
            // Placings are demo content, so they stay out of Supabase builds.
            <HighlightEventCard key={event.id} event={event} showPlacings={isMockMode} />
          ))}
        </div>
      )}
    </PageContainer>
  );
}
