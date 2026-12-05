import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Dialog } from '@/components/ui';
import type { Highlight } from '../data/highlights';
import { usePublicCopy } from '../lib/usePublicCopy';

const TILE_SIZES = '(min-width: 1100px) 360px, (min-width: 640px) 33vw, 50vw';

/** Responsive photo tiles. Each opens an enlarged viewer with previous/next controls. */
export function HighlightGrid({ items }: { items: Highlight[] }) {
  const { t } = usePublicCopy();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const close = useCallback(() => setOpenIndex(null), []);
  const step = useCallback(
    (delta: number) =>
      setOpenIndex((index) =>
        index === null ? index : (index + delta + items.length) % items.length,
      ),
    [items.length],
  );

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openIndex, step]);

  const current = openIndex === null ? undefined : items[openIndex];

  return (
    <>
      <ul className="highlight-grid">
        {items.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              className="highlight-tile"
              aria-label={t('highlights.open', { sport: t(`sports.${item.sport}`) })}
              onClick={() => setOpenIndex(index)}
            >
              <img
                src={item.src}
                srcSet={item.srcSet}
                sizes={TILE_SIZES}
                width={item.width}
                height={item.height}
                alt=""
                loading="lazy"
                decoding="async"
              />
              <span className="highlight-tile__label">{t(`sports.${item.sport}`)}</span>
            </button>
          </li>
        ))}
      </ul>
      <Dialog
        open={Boolean(current)}
        onClose={close}
        closeLabel={t('highlights.close')}
        className="highlight-dialog"
        title={current ? t(`sports.${current.sport}`) : ''}
      >
        {current && openIndex !== null && (
          <figure className="highlight-viewer">
            <img
              src={current.largeSrc}
              width={current.width}
              height={current.height}
              alt={t(`photos.${current.id}`)}
            />
            <figcaption>
              {current.credit && <span>{t('highlights.credit', { name: current.credit })}</span>}
              <span aria-live="polite">
                {t('highlights.position', { current: openIndex + 1, total: items.length })}
              </span>
            </figcaption>
            <div className="highlight-viewer__controls">
              <Button type="button" variant="secondary" onClick={() => step(-1)}>
                <ChevronLeft aria-hidden="true" />
                {t('highlights.previous')}
              </Button>
              <Button type="button" variant="secondary" onClick={() => step(1)}>
                {t('highlights.next')}
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </figure>
        )}
      </Dialog>
    </>
  );
}
