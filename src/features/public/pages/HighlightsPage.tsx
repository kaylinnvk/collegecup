import { useMemo, useState } from 'react';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { EmptyState, SegmentedControl } from '@/components/ui';
import { HighlightGrid } from '../components/HighlightGrid';
import { highlights, highlightSports } from '../data/highlights';
import { usePublicCopy } from '../lib/usePublicCopy';

export function HighlightsPage() {
  const { t } = usePublicCopy();
  const [sport, setSport] = useState('all');
  const items = useMemo(
    () => (sport === 'all' ? highlights : highlights.filter((item) => item.sport === sport)),
    [sport],
  );

  return (
    <PageContainer className="public-page">
      <SectionHeading title={t('highlights.title')} />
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
      {items.length === 0 ? (
        <EmptyState description={t('highlights.empty')} />
      ) : (
        <HighlightGrid items={items} />
      )}
    </PageContainer>
  );
}
