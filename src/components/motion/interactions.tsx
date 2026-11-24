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
import { Expand, Image as ImageIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog } from '@/components/ui';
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

export function CursorSpotlight({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    if (reduced || event.pointerType === 'touch') return;
    const point = pointerProgress(event);
    ref.current?.style.setProperty('--spotlight-x', `${point.x * 100}%`);
    ref.current?.style.setProperty('--spotlight-y', `${point.y * 100}%`);
  };
  return (
    <div ref={ref} className={cn('cursor-spotlight', className)} onPointerMove={handleMove}>
      {children}
    </div>
  );
}

export function ImagePlaceholder({
  label,
  className,
  tone = 'blue',
}: {
  label: string;
  className?: string;
  tone?: 'blue' | 'amber' | 'navy';
}) {
  const { t } = useTranslation('common');
  return (
    <div
      className={cn('image-placeholder', `image-placeholder--${tone}`, className)}
      role="img"
      aria-label={label}
    >
      <div className="image-placeholder__court" aria-hidden="true" />
      <ImageIcon aria-hidden="true" />
      <span>{label}</span>
      <small>{t('media.replacePhoto')}</small>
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
  tone?: 'blue' | 'amber' | 'navy';
}

export function EventPhotoCard({ item, onOpen }: { item: PhotoItem; onOpen?: () => void }) {
  const { t } = useTranslation('common');
  return (
    <TiltCard className="photo-card">
      <ImageReveal>
        <ImagePlaceholder label={item.title} tone={item.tone} />
      </ImageReveal>
      <div className="photo-card__copy">
        <div>
          <small>{t('media.concept')}</small>
          <h3>{item.title}</h3>
          <p>{item.caption}</p>
        </div>
        {onOpen && (
          <Button
            variant="secondary"
            onClick={onOpen}
            aria-label={t('media.open', { title: item.title })}
          >
            <Expand aria-hidden="true" />
          </Button>
        )}
      </div>
    </TiltCard>
  );
}

export function PhotoGallery({ items, title }: { items: PhotoItem[]; title: string }) {
  const [selected, setSelected] = useState<PhotoItem | null>(null);
  const { t } = useTranslation('common');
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
            <ImagePlaceholder label={selected.title} tone={selected.tone} />
            <p>{selected.caption}</p>
            <p className="placeholder-credit">{t('media.disclaimer')}</p>
          </div>
        )}
      </Dialog>
    </>
  );
}

export type SpotlightStyle = CSSProperties & Record<'--spotlight-x' | '--spotlight-y', string>;
