import { useCallback, useEffect, useRef } from 'react';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

function randomBetween(minimum: number, maximum: number) {
  return minimum + Math.random() * (maximum - minimum);
}

interface Point {
  x: number;
  y: number;
}

interface ArcGeometry {
  main: string;
  branches: string[];
}

function pointToString(point: Point) {
  return `${point.x.toFixed(1)},${point.y.toFixed(1)}`;
}

function createCurvedPath(points: Point[]) {
  const first = points[0];
  const last = points.at(-1);
  if (points.length < 3 || !first || !last) return '';
  const commands = [`M ${pointToString(first)}`];

  for (let index = 1; index < points.length - 1; index += 1) {
    const control = points[index];
    const next = points[index + 1];
    if (!control || !next) continue;
    const midpoint = { x: (control.x + next.x) / 2, y: (control.y + next.y) / 2 };
    commands.push(`Q ${pointToString(control)} ${pointToString(midpoint)}`);
  }
  commands.push(`T ${pointToString(last)}`);
  return commands.join(' ');
}

function createBranch(origin: Point, horizontal: boolean, outward: number) {
  const length = randomBetween(28, 68);
  const lateral = randomBetween(-26, 26);
  const bend = randomBetween(-14, 14);
  const points = horizontal
    ? [
        origin,
        { x: origin.x + lateral * 0.45 + bend, y: origin.y + outward * length * 0.42 },
        { x: origin.x + lateral, y: origin.y + outward * length },
      ]
    : [
        origin,
        { x: origin.x + outward * length * 0.42, y: origin.y + lateral * 0.45 + bend },
        { x: origin.x + outward * length, y: origin.y + lateral },
      ];
  return createCurvedPath(points);
}

function createHorizontalArc(y: number, outward: number): ArcGeometry {
  const startX = randomBetween(35, 765);
  const width = randomBetween(105, 225);
  const bow = randomBetween(8, 22);
  const points = Array.from({ length: 8 }, (_, index) => {
    const progress = index / 7;
    const alternatingBend =
      index === 0 || index === 7 ? 0 : (index % 2 ? 1 : -1) * randomBetween(5, 15);
    return {
      x: startX + width * progress + randomBetween(-3, 3),
      y: y + outward * Math.sin(progress * Math.PI) * bow + alternatingBend,
    };
  });
  const branchCount = Math.random() > 0.4 ? 2 : 1;
  const branches = Array.from({ length: branchCount }, () => {
    const origin = points[Math.floor(randomBetween(2, 6))];
    if (!origin) return '';
    return createBranch(origin, true, outward * (Math.random() > 0.22 ? 1 : -1));
  }).filter(Boolean);
  return { main: createCurvedPath(points), branches };
}

function createVerticalArc(x: number, outward: number): ArcGeometry {
  const startY = randomBetween(42, 145);
  const height = randomBetween(70, 125);
  const bow = randomBetween(8, 18);
  const points = Array.from({ length: 8 }, (_, index) => {
    const progress = index / 7;
    const alternatingBend =
      index === 0 || index === 7 ? 0 : (index % 2 ? 1 : -1) * randomBetween(5, 13);
    return {
      x: x + outward * Math.sin(progress * Math.PI) * bow + alternatingBend,
      y: startY + height * progress + randomBetween(-3, 3),
    };
  });
  const branchCount = Math.random() > 0.4 ? 2 : 1;
  const branches = Array.from({ length: branchCount }, () => {
    const origin = points[Math.floor(randomBetween(2, 6))];
    if (!origin) return '';
    return createBranch(origin, false, outward * (Math.random() > 0.22 ? 1 : -1));
  }).filter(Boolean);
  return { main: createCurvedPath(points), branches };
}

function createArcGeometry() {
  const edge = Math.floor(Math.random() * 4);
  if (edge === 0) return createHorizontalArc(randomBetween(38, 58), -1);
  if (edge === 1) return createHorizontalArc(randomBetween(220, 242), 1);
  if (edge === 2) return createVerticalArc(randomBetween(20, 42), -1);
  return createVerticalArc(randomBetween(958, 980), 1);
}

function appendPath(group: SVGGElement, pathData: string, className: string) {
  const path = document.createElementNS(SVG_NAMESPACE, 'path');
  path.setAttribute('d', pathData);
  path.setAttribute('class', className);
  path.setAttribute('pathLength', '1');
  group.append(path);
}

function appendStrokePair(group: SVGGElement, pathData: string, branch = false) {
  const branchClass = branch ? ' electric-title__arc--branch' : '';
  appendPath(group, pathData, `electric-title__arc electric-title__arc--glow${branchClass}`);
  appendPath(group, pathData, `electric-title__arc electric-title__arc--core${branchClass}`);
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

    const geometry = createArcGeometry();
    const lifetime = Math.round(randomBetween(75, 175));
    const group = document.createElementNS(SVG_NAMESPACE, 'g');
    group.setAttribute('class', 'electric-title__arc-group');
    group.style.setProperty('--arc-lifetime', `${lifetime}ms`);
    appendStrokePair(group, geometry.main);
    geometry.branches.forEach((branch) => appendStrokePair(group, branch, true));
    svg.append(group);

    const cleanupTimer = window.setTimeout(() => {
      group.remove();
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
      <span className="campaign-title__text" data-title={children}>
        {children}
        <span className="campaign-title__illumination" aria-hidden="true">
          {children}
        </span>
        <span className="campaign-title__cursor-light" aria-hidden="true">
          {children}
        </span>
        <svg
          ref={svgRef}
          className="electric-title__arcs"
          viewBox="0 0 1000 280"
          preserveAspectRatio="none"
          aria-hidden="true"
        />
      </span>
    </h1>
  );
}
