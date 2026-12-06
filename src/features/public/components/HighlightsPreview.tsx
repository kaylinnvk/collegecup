import { useCallback, useEffect, useRef, useState, type FocusEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { isMockMode } from '@/data/adapters';
import { highlightEvents } from '../data/highlights';
import { usePublicCopy } from '../lib/usePublicCopy';
import { HighlightEventCard } from './HighlightEventCard';

const PREVIEW_COUNT = 4;
const AUTOPLAY_MS = 4000;
const SWIPE_PX = 40;

/** Ring positions, by distance from the front event. With four events every slot is filled. */
type RingPosition = 'front' | 'right' | 'back' | 'left';

function ringPosition(index: number, active: number, total: number): RingPosition {
  const offset = (index - active + total) % total;
  if (offset === 0) return 'front';
  if (offset === 1) return 'right';
  if (offset === total - 1) return 'left';
  return 'back';
}

/** Keyboard focus pauses the ring; a mouse click leaving focus on a button should not. */
const isKeyboardFocus = (element: Element) => {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
};

const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Landing-page ring of the most recent events: one in front, one peeking on each side, one
 * behind. It turns one step at a time in the same direction, so the last event flows into the
 * first. Hovering, touching or focusing pauses it; reduced-motion users get no autoplay.
 */
export function HighlightsPreview() {
  const { t } = usePublicCopy();
  const events = isMockMode ? highlightEvents.slice(0, PREVIEW_COUNT) : [];
  const total = events.length;
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [touched, setTouched] = useState(false);
  const [focused, setFocused] = useState(false);
  const touchStart = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  /** Side whose button was activated from the keyboard; focus follows to the button now there. */
  const refocus = useRef<'left' | 'right' | null>(null);
  const paused = hovered || touched || focused;

  const go = useCallback(
    (delta: number) => setActive((value) => (value + delta + total) % total),
    [total],
  );

  // Restarts on every turn, so a manual step always gets a full interval before the next one.
  useEffect(() => {
    if (paused || total < 2 || prefersReducedMotion()) return;
    const timer = window.setTimeout(() => go(1), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [go, paused, total, active]);

  // The activated side button unmounts once its event comes to the front, without a blur event.
  useEffect(() => {
    const root = rootRef.current;
    const side = refocus.current;
    refocus.current = null;
    if (!root) return;
    if (side) {
      root.querySelector<HTMLElement>(`[data-position="${side}"] .highlight-ring__peek`)?.focus();
    } else if (!root.contains(document.activeElement)) {
      setFocused(false);
    }
  }, [active]);

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  };

  if (total === 0) return null;

  return (
    <div
      ref={rootRef}
      className="highlight-ring"
      role="region"
      aria-roledescription="carousel"
      aria-label={t('highlights.recentLabel')}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={(event) => {
        setTouched(true);
        touchStart.current = event.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(event) => {
        setTouched(false);
        const start = touchStart.current;
        const end = event.changedTouches[0]?.clientX;
        touchStart.current = null;
        if (start === null || end === undefined || Math.abs(end - start) < SWIPE_PX) return;
        go(end < start ? 1 : -1);
      }}
      onFocus={(event) => setFocused(isKeyboardFocus(event.target))}
      onBlur={onBlur}
    >
      {events.map((event, index) => {
        const position = ringPosition(index, active, total);
        const title = t(`highlightEvents.${event.id}.title`);
        const isSide = position === 'left' || position === 'right';
        return (
          <div
            key={event.id}
            className="highlight-ring__slide"
            data-position={position}
            role="group"
            aria-roledescription="slide"
            aria-label={t('highlights.position', { current: index + 1, total })}
            aria-hidden={position === 'back' ? true : undefined}
          >
            <div className="highlight-ring__card" inert={position !== 'front'}>
              {/* Placings are demo content, so they stay out of Supabase builds. */}
              <HighlightEventCard event={event} showPlacings={isMockMode} headingLevel={3} />
            </div>
            {isSide && (
              <button
                type="button"
                className="highlight-ring__peek"
                aria-label={t(
                  position === 'right' ? 'highlights.nextEvent' : 'highlights.previousEvent',
                  { title },
                )}
                onClick={(click) => {
                  // detail is 0 for keyboard activation.
                  if (click.detail === 0) refocus.current = position;
                  go(position === 'right' ? 1 : -1);
                }}
              >
                <span className="highlight-ring__chevron" aria-hidden="true">
                  {position === 'right' ? <ChevronRight /> : <ChevronLeft />}
                </span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
