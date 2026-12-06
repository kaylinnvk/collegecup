import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CollegeEmblem } from '@/components/shared';
import { Button } from '@/components/ui';
import { COLLEGES } from '@/constants/product';
import type { HighlightEvent, HighlightPlacing } from '../data/highlights';
import { usePublicCopy } from '../lib/usePublicCopy';

const PHOTO_SIZES = '(min-width: 900px) 58vw, 100vw';

/** Full-width event row: photo carousel on the left, event copy and placings on the right. */
export function HighlightEventCard({
  event,
  showPlacings,
  headingLevel = 2,
}: {
  event: HighlightEvent;
  showPlacings: boolean;
  /** 2 on the highlights page; 3 where the card sits under a section heading. */
  headingLevel?: 2 | 3;
}) {
  const Title = headingLevel === 2 ? 'h2' : 'h3';
  const Subtitle = headingLevel === 2 ? 'h3' : 'h4';
  const { t, label, dateRange } = usePublicCopy();
  const [index, setIndex] = useState(0);
  const total = event.photos.length;
  const current = event.photos[Math.min(index, total - 1)]!;
  const title = t(`highlightEvents.${event.id}.title`);
  const headingId = `highlight-${event.id}`;
  const step = (delta: number) => setIndex((value) => (value + delta + total) % total);

  const placingLabel = (placing: HighlightPlacing) =>
    placing.division
      ? `${t(`highlights.place.${placing.place}`)} · ${t(`highlights.division.${placing.division}`)}`
      : t(`highlights.place.${placing.place}`);

  return (
    <article className="highlight-event" aria-labelledby={headingId}>
      <div
        className="highlight-event__media"
        role="group"
        aria-roledescription={total > 1 ? 'carousel' : undefined}
        aria-label={t('highlights.photosLabel', { title })}
      >
        <img
          src={current.src}
          srcSet={current.srcSet}
          sizes={PHOTO_SIZES}
          width={current.width}
          height={current.height}
          alt={t(`photos.${current.id}`)}
          loading="lazy"
          decoding="async"
        />
        {total > 1 && (
          <>
            <Button
              type="button"
              variant="icon"
              className="highlight-event__nav highlight-event__nav--previous"
              aria-label={t('highlights.previous')}
              onClick={() => step(-1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="icon"
              className="highlight-event__nav highlight-event__nav--next"
              aria-label={t('highlights.next')}
              onClick={() => step(1)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
            <span className="highlight-event__count" aria-live="polite">
              {t('highlights.position', { current: index + 1, total })}
            </span>
          </>
        )}
      </div>
      <div className="highlight-event__body">
        <div className="highlight-event__meta">
          <ul className="chip-list">
            <li>{t(`sports.${event.sport}`)}</li>
          </ul>
          <time dateTime={event.date}>{dateRange(`${event.date}T12:00:00+08:00`, null)}</time>
        </div>
        <Title id={headingId} className="highlight-event__title">
          {title}
        </Title>
        <p className="highlight-event__description">
          {t(`highlightEvents.${event.id}.description`)}
        </p>
        {showPlacings && event.placings.length > 0 && (
          <section className="highlight-event__placings" aria-labelledby={`${headingId}-winners`}>
            <Subtitle id={`${headingId}-winners`}>{t('highlights.winners')}</Subtitle>
            <ul>
              {event.placings.map((placing) => {
                const college = COLLEGES.find((item) => item.slug === placing.college);
                if (!college) return null;
                return (
                  <li key={`${placing.place}-${placing.division ?? 'open'}`}>
                    <CollegeEmblem college={college} size="sm" decorative />
                    <span>
                      <strong>{label({ en: college.nameEn, zh: college.nameZh })}</strong>
                      <small>{placingLabel(placing)}</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {current.credit && (
          <p className="highlight-event__credit">
            {t('highlights.credit', { name: current.credit })}
          </p>
        )}
      </div>
    </article>
  );
}
