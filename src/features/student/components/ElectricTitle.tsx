import { useCallback, useEffect, useRef } from 'react';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

function randomBetween(minimum: number, maximum: number) {
  return minimum + Math.random() * (maximum - minimum);
}

function createHorizontalArc(y: number) {
  const startX = randomBetween(35, 780);
  const width = randomBetween(90, 215);
  const direction = Math.random() > 0.5 ? 1 : -1;
  const points = Array.from({ length: 6 }, (_, index) => {
    const progress = index / 5;
    const x = startX + width * progress;
    const edgePull = Math.sin(progress * Math.PI) * randomBetween(7, 20) * direction;
    const jitter = index === 0 || index === 5 ? 0 : randomBetween(-7, 7);
    return `${x.toFixed(1)},${(y + edgePull + jitter).toFixed(1)}`;
  });

  return `M ${points.join(' L ')}`;
}

function createVerticalArc(x: number) {
  const startY = randomBetween(45, 155);
  const height = randomBetween(55, 110);
  const direction = Math.random() > 0.5 ? 1 : -1;
  const points = Array.from({ length: 6 }, (_, index) => {
    const progress = index / 5;
    const y = startY + height * progress;
    const edgePull = Math.sin(progress * Math.PI) * randomBetween(6, 16) * direction;
    const jitter = index === 0 || index === 5 ? 0 : randomBetween(-6, 6);
    return `${(x + edgePull + jitter).toFixed(1)},${y.toFixed(1)}`;
  });

  return `M ${points.join(' L ')}`;
}

function createArcPath() {
  const edge = Math.floor(Math.random() * 4);

  if (edge === 0) return createHorizontalArc(randomBetween(35, 58));
  if (edge === 1) return createHorizontalArc(randomBetween(222, 245));
  if (edge === 2) return createVerticalArc(randomBetween(18, 42));
  return createVerticalArc(randomBetween(958, 982));
}

function appendPath(svg: SVGSVGElement, pathData: string, className: string) {
  const path = document.createElementNS(SVG_NAMESPACE, 'path');
  path.setAttribute('d', pathData);
  path.setAttribute('class', className);
  path.setAttribute('pathLength', '1');
  svg.append(path);
  return path;
}

export function ElectricTitle({ id, children }: { id: string; children: string }) {
  const rootRef = useRef<HTMLHeadingElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const activeRef = useRef(false);
  const spawnTimerRef = useRef<number | undefined>(undefined);
  const cleanupTimersRef = useRef<Set<number>>(new Set());

  const clearSpawnTimer = useCallback(() => {
    if (spawnTimerRef.current !== undefined) {
      window.clearTimeout(spawnTimerRef.current);
      spawnTimerRef.current = undefined;
    }
  }, []);

  const spawnArc = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const pathData = createArcPath();
    const lifetime = Math.round(randomBetween(75, 175));
    const glow = appendPath(svg, pathData, 'electric-title__arc electric-title__arc--glow');
    const core = appendPath(svg, pathData, 'electric-title__arc electric-title__arc--core');
    glow.style.setProperty('--arc-lifetime', `${lifetime}ms`);
    core.style.setProperty('--arc-lifetime', `${lifetime}ms`);

    const cleanupTimer = window.setTimeout(() => {
      glow.remove();
      core.remove();
      cleanupTimersRef.current.delete(cleanupTimer);
    }, lifetime);
    cleanupTimersRef.current.add(cleanupTimer);
  }, []);

  const activate = useCallback(() => {
    if (
      activeRef.current ||
      window.matchMedia(REDUCED_MOTION_QUERY).matches ||
      !window.matchMedia(FINE_POINTER_QUERY).matches
    ) {
      return;
    }

    activeRef.current = true;
    rootRef.current?.classList.add('is-charged', 'is-flashing');
    spawnArc();
    spawnArc();
    function scheduleArc() {
      if (!activeRef.current) return;
      spawnArc();
      if (Math.random() > 0.55) spawnArc();
      spawnTimerRef.current = window.setTimeout(scheduleArc, randomBetween(42, 88));
    }
    spawnTimerRef.current = window.setTimeout(scheduleArc, randomBetween(35, 60));
    const flashTimer = window.setTimeout(() => {
      rootRef.current?.classList.remove('is-flashing');
      cleanupTimersRef.current.delete(flashTimer);
    }, 140);
    cleanupTimersRef.current.add(flashTimer);
  }, [spawnArc]);

  const deactivate = useCallback(() => {
    activeRef.current = false;
    clearSpawnTimer();
    rootRef.current?.classList.remove('is-charged', 'is-flashing');
  }, [clearSpawnTimer]);

  useEffect(() => {
    const root = rootRef.current;
    const cleanupTimers = cleanupTimersRef.current;
    if (!root) return;

    root.addEventListener('pointerenter', activate);
    root.addEventListener('pointerleave', deactivate);
    return () => {
      root.removeEventListener('pointerenter', activate);
      root.removeEventListener('pointerleave', deactivate);
      activeRef.current = false;
      clearSpawnTimer();
      cleanupTimers.forEach((timer) => window.clearTimeout(timer));
      cleanupTimers.clear();
    };
  }, [activate, clearSpawnTimer, deactivate]);

  return (
    <h1 ref={rootRef} id={id} className="campaign-title">
      <span className="campaign-title__text">{children}</span>
      <svg
        ref={svgRef}
        className="electric-title__arcs"
        viewBox="0 0 1000 280"
        preserveAspectRatio="none"
        aria-hidden="true"
      />
    </h1>
  );
}
