/* eslint-disable react-refresh/only-export-components */
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/ui';
import { cn } from '@/lib/cn';
import { AnimatedNumber } from './index';

export const championshipSpring = { stiffness: 260, damping: 24, mass: 0.9 } as const;

function pointerProgress(event: PointerEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
  };
}

export function TiltCard({
  children,
  className,
  intensity = 7,
}: {
  children: ReactNode;
  className?: string;
  intensity?: number;
}) {
  const reduced = useReducedMotion();
  const rotateX = useSpring(useMotionValue(0), championshipSpring);
  const rotateY = useSpring(useMotionValue(0), championshipSpring);
  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    if (reduced || event.pointerType === 'touch') return;
    const point = pointerProgress(event);
    rotateX.set((0.5 - point.y) * intensity);
    rotateY.set((point.x - 0.5) * intensity);
  };
  const reset = () => {
    rotateX.set(0);
    rotateY.set(0);
  };
  return (
    <motion.div
      className={cn('tilt-card', className)}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      onPointerMove={handleMove}
      onPointerLeave={reset}
    >
      {children}
    </motion.div>
  );
}

export function MagneticButton({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const x = useSpring(useMotionValue(0), championshipSpring);
  const y = useSpring(useMotionValue(0), championshipSpring);
  const handleMove = (event: PointerEvent<HTMLSpanElement>) => {
    if (reduced || event.pointerType === 'touch') return;
    const point = pointerProgress(event);
    x.set((point.x - 0.5) * 14);
    y.set((point.y - 0.5) * 10);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };
  return (
    <motion.span
      className={cn('magnetic', className)}
      style={{ x, y }}
      onPointerMove={handleMove}
      onPointerLeave={reset}
    >
      {children}
    </motion.span>
  );
}

export function ParallaxLayer({
  children,
  className,
  depth = 16,
}: {
  children: ReactNode;
  className?: string;
  depth?: number;
}) {
  const reduced = useReducedMotion();
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const x = useSpring(useTransform(pointerX, [-0.5, 0.5], [-depth, depth]), championshipSpring);
  const y = useSpring(
    useTransform(pointerY, [-0.5, 0.5], [-depth * 0.6, depth * 0.6]),
    championshipSpring,
  );
  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    const handlePointer = (event: globalThis.PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        pointerX.set(event.clientX / window.innerWidth - 0.5);
        pointerY.set(event.clientY / window.innerHeight - 0.5);
      });
    };
    window.addEventListener('pointermove', handlePointer, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', handlePointer);
    };
  }, [pointerX, pointerY, reduced]);
  return (
    <motion.div className={className} style={reduced ? undefined : { x, y }}>
      {children}
    </motion.div>
  );
}

export interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  color?: string;
  fadeDuration?: string;
  intensity?: number;
  radius?: string;
  surface?: 'light' | 'dark';
}

export function SpotlightCard({
  children,
  className,
  color = '37, 99, 235',
  fadeDuration = '300ms',
  intensity = 0.32,
  radius = 'clamp(200px, 32vw, 350px)',
  surface = 'light',
}: SpotlightCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const updatePointer = (event: PointerEvent<HTMLDivElement>) => {
    if (reduced || event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.min(Math.max(event.clientX - rect.left, 0), rect.width);
    const y = Math.min(Math.max(event.clientY - rect.top, 0), rect.height);
    const card = ref.current;
    card?.style.setProperty('--spotlight-x', `${x}px`);
    card?.style.setProperty('--spotlight-y', `${y}px`);
    card?.classList.add('is-spotlight-active');
  };
  const clearPointer = () => ref.current?.classList.remove('is-spotlight-active');

  const style = {
    '--spotlight-color': color,
    '--spotlight-fade-duration': fadeDuration,
    '--spotlight-intensity': String(Math.min(Math.max(intensity, 0), 1)),
    '--spotlight-radius': radius,
  } as SpotlightStyle;

  return (
    <div
      ref={ref}
      className={cn('spotlight-card', 'cursor-spotlight', `spotlight-card--${surface}`, className)}
      style={style}
      onPointerEnter={updatePointer}
      onPointerMove={updatePointer}
      onPointerLeave={clearPointer}
    >
      <div className="spotlight-card__content">{children}</div>
    </div>
  );
}

/** @deprecated Use SpotlightCard for the reusable card-lighting contract. */
export const CursorSpotlight = SpotlightCard;

export function ImagePlaceholder({
  label,
  className,
  src,
}: {
  label: string;
  className?: string;
  src?: string;
}) {
  const fallback = '/images/placeholders/sports-photo-fallback.png';

  return (
    <div className={cn('image-placeholder', className)}>
      <img
        src={src ?? fallback}
        alt={label}
        onError={(event) => {
          event.currentTarget.src = fallback;
        }}
      />
      <span className="sr-only">Replace with authorized event photo</span>
    </div>
  );
}

export function ImageReveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const reduced = useReducedMotion();
  return (
    <motion.div
      ref={ref}
      className={cn('image-reveal', className)}
      initial={reduced ? false : { clipPath: 'inset(0 100% 0 0)', scale: 1.04 }}
      animate={inView ? { clipPath: 'inset(0 0% 0 0)', scale: 1 } : undefined}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedScore({ value, label }: { value: number; label: string }) {
  return (
    <span className="animated-score" aria-label={`${value} ${label}`}>
      <AnimatedNumber value={value} />
      <small aria-hidden="true">{label}</small>
    </span>
  );
}

export interface PhotoItem {
  id: string;
  title: string;
  caption: string;
  category?: string;
  imageSrc?: string;
}

export function EventPhotoCard({ item, onOpen }: { item: PhotoItem; onOpen?: () => void }) {
  const { t } = useTranslation('common');
  return (
    <TiltCard className="photo-card">
      <button
        className="photo-card__button"
        type="button"
        onClick={onOpen}
        aria-label={onOpen ? t('media.open', { title: item.title }) : undefined}
      >
        <div className="photo-card__image">
          <ImagePlaceholder label={item.title} src={item.imageSrc} />
        </div>
        <div className="photo-card__copy">
          <div>
            {item.category && <small>{item.category}</small>}
            <h3>{item.title}</h3>
            <p>{item.caption}</p>
          </div>
          {onOpen && (
            <span className="photo-card__action" aria-hidden="true">
              <ArrowUpRight />
            </span>
          )}
        </div>
      </button>
    </TiltCard>
  );
}

export function PhotoGallery({ items, title }: { items: PhotoItem[]; title: string }) {
  const [selected, setSelected] = useState<PhotoItem | null>(null);
  return (
    <>
      <div className="photo-gallery">
        {items.map((item) => (
          <EventPhotoCard key={item.id} item={item} onOpen={() => setSelected(item)} />
        ))}
      </div>
      <Dialog
        open={Boolean(selected)}
        title={selected?.title ?? title}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="gallery-dialog">
            <ImagePlaceholder label={selected.title} src={selected.imageSrc} />
            <p>{selected.caption}</p>
          </div>
        )}
      </Dialog>
    </>
  );
}

export type SpotlightStyle = CSSProperties &
  Partial<
    Record<
      | '--spotlight-x'
      | '--spotlight-y'
      | '--spotlight-color'
      | '--spotlight-fade-duration'
      | '--spotlight-intensity'
      | '--spotlight-radius',
      string
    >
  >;
