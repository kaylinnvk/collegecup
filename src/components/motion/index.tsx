/* eslint-disable react-refresh/only-export-components */
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  type Variants,
} from 'motion/react';
import { useEffect, useRef, type HTMLAttributes, type ReactNode } from 'react';

export const motionPresets: Record<
  'reveal' | 'stagger' | 'item' | 'page' | 'menu' | 'score',
  Variants
> = {
  reveal: {
    hidden: { opacity: 0, y: 24, rotate: -1 },
    visible: { opacity: 1, y: 0, rotate: 0, transition: { duration: 0.45 } },
  },
  stagger: { hidden: {}, visible: { transition: { staggerChildren: 0.08 } } },
  item: {
    hidden: { opacity: 0, y: 16 },
    visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 24 } },
  },
  page: {
    hidden: { opacity: 0, x: 12 },
    visible: { opacity: 1, x: 0, transition: { duration: 0.3 } },
  },
  menu: {
    hidden: { opacity: 0, x: 32, rotate: 3 },
    visible: {
      opacity: 1,
      x: 0,
      rotate: 0,
      transition: { type: 'spring', stiffness: 260, damping: 24 },
    },
  },
  score: {
    hidden: { scale: 0.94 },
    visible: { scale: 1, transition: { type: 'spring', stiffness: 260, damping: 20 } },
  },
};
export function MotionReveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const reduced = useReducedMotion();
  return (
    <motion.div
      ref={ref}
      className={className}
      variants={reduced ? undefined : motionPresets.reveal}
      initial={reduced ? undefined : 'hidden'}
      animate={inView ? 'visible' : 'hidden'}
    >
      {children}
    </motion.div>
  );
}
export function StaggerContainer({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      variants={reduced ? undefined : motionPresets.stagger}
      initial="hidden"
      animate="visible"
    >
      {children}
    </motion.div>
  );
}
export const MotionItem = motion.create(
  ({ children, ...props }: HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
);
export function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const count = useMotionValue(0);
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) {
      if (ref.current) ref.current.textContent = `${value}${suffix}`;
      return;
    }
    const controls = animate(count, value, {
      duration: 0.6,
      onUpdate: (latest) => {
        if (ref.current) ref.current.textContent = `${Math.round(latest)}${suffix}`;
      },
    });
    return () => controls.stop();
  }, [count, reduced, suffix, value]);
  return (
    <span ref={ref} className="tabular">
      0{suffix}
    </span>
  );
}
