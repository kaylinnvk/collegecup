import { useEffect, useRef, type RefObject } from 'react';
import { guardianPaths } from './heroGuardianPaths';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

type GuardianName = 'dragon' | 'phoenix';

interface StrikeZone {
  x: number;
  y: number;
  radius: number;
}

interface GuardianLightLayout {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
  translateX: number;
  translateY: number;
}

interface GuardianVisualProps {
  name: GuardianName;
  viewBox: string;
  bounds: { x: number; y: number; width: number; height: number };
  surfaceGradientRef: RefObject<SVGRadialGradientElement | null>;
  boltGlowRef: RefObject<SVGPathElement | null>;
  boltCoreRef: RefObject<SVGPathElement | null>;
}

const strikeZones: Record<GuardianName, StrikeZone[]> = {
  dragon: [
    { x: 570, y: 278, radius: 185 },
    { x: 330, y: 175, radius: 215 },
    { x: 165, y: 440, radius: 230 },
    { x: 390, y: 642, radius: 245 },
  ],
  phoenix: [
    { x: 1190, y: 300, radius: 175 },
    { x: 1260, y: 380, radius: 190 },
    { x: 1300, y: 430, radius: 200 },
    { x: 1230, y: 450, radius: 185 },
  ],
};

function randomBetween(minimum: number, maximum: number) {
  return minimum + Math.random() * (maximum - minimum);
}

function pointToString(point: { x: number; y: number }) {
  return `${point.x.toFixed(1)},${point.y.toFixed(1)}`;
}

function createBolt(zone: StrikeZone) {
  const start = {
    x: zone.x + randomBetween(-42, 42),
    y: zone.y - randomBetween(90, 150),
  };
  const points = [start];

  for (let index = 1; index < 6; index += 1) {
    const progress = index / 6;
    points.push({
      x: start.x + (zone.x - start.x) * progress + randomBetween(-20, 20),
      y: start.y + (zone.y - start.y) * progress + randomBetween(-12, 12),
    });
  }
  points.push(zone);

  const mainPath = `M ${points.map(pointToString).join(' L ')}`;
  const branchOrigin = points[3];
  if (!branchOrigin) return mainPath;
  const branchMiddle = {
    x: branchOrigin.x + randomBetween(-22, 22),
    y: branchOrigin.y + randomBetween(-16, 16),
  };
  const branchEnd = {
    x: branchMiddle.x + randomBetween(-48, 48),
    y: branchMiddle.y + randomBetween(-36, 36),
  };

  return `${mainPath} M ${pointToString(branchOrigin)} L ${pointToString(branchMiddle)} L ${pointToString(branchEnd)}`;
}

function GuardianVisual({
  name,
  viewBox,
  bounds,
  surfaceGradientRef,
  boltGlowRef,
  boltCoreRef,
}: GuardianVisualProps) {
  const shape = guardianPaths[name];
  const silhouetteId = `${name}-shape-mask`;
  const baseGradientId = `${name}-base-gradient`;
  const surfaceGradientId = `${name}-surface-gradient`;
  const glowFilterId = `${name}-light-glow`;
  return (
    <svg
      className="hero-guardian__svg"
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id={baseGradientId}
          gradientUnits="userSpaceOnUse"
          x1={bounds.x + bounds.width / 2}
          y1={bounds.y}
          x2={bounds.x + bounds.width / 2}
          y2={bounds.y + bounds.height}
        >
          <stop offset="0" stopColor="#2A2118" />
          <stop offset="0.45" stopColor="#43301F" />
          <stop offset="0.78" stopColor="#5A4024" />
          <stop offset="1" stopColor="#6B4A26" />
        </linearGradient>
        <radialGradient
          ref={surfaceGradientRef}
          id={surfaceGradientId}
          gradientUnits="userSpaceOnUse"
          cx={bounds.x + bounds.width / 2}
          cy={bounds.y + bounds.height / 2}
          r="220"
        >
          <stop offset="0" stopColor="var(--color-pale-gold)" stopOpacity="0.92" />
          <stop offset="0.22" stopColor="var(--color-gold)" stopOpacity="0.74" />
          <stop offset="0.58" stopColor="var(--color-amber)" stopOpacity="0.32" />
          <stop offset="1" stopColor="var(--color-amber)" stopOpacity="0" />
        </radialGradient>
        <mask
          id={silhouetteId}
          maskUnits="userSpaceOnUse"
          style={{ maskType: 'alpha' }}
          x={bounds.x}
          y={bounds.y}
          width={bounds.width}
          height={bounds.height}
        >
          <path d={shape.silhouette} fill="white" />
        </mask>
        <filter
          id={glowFilterId}
          x="-80%"
          y="-80%"
          width="260%"
          height="260%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur stdDeviation="3" result="soft-glow" />
          <feMerge>
            <feMergeNode in="soft-glow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <path className="hero-guardian__base" d={shape.silhouette} fill={`url(#${baseGradientId})`} />
      <g mask={`url(#${silhouetteId})`}>
        <rect
          className="hero-guardian__surface"
          x={bounds.x}
          y={bounds.y}
          width={bounds.width}
          height={bounds.height}
          fill={`url(#${surfaceGradientId})`}
        />
      </g>
      <g
        className="hero-guardian__rim hero-guardian__rim--soft"
        fill="none"
        stroke={`url(#${surfaceGradientId})`}
        filter={`url(#${glowFilterId})`}
      >
        {shape.edges.map((edge) => (
          <path key={edge} d={edge} />
        ))}
      </g>
      <g
        className="hero-guardian__rim hero-guardian__rim--core"
        fill="none"
        stroke={`url(#${surfaceGradientId})`}
      >
        {shape.edges.map((edge) => (
          <path key={edge} d={edge} />
        ))}
      </g>
      <path ref={boltGlowRef} className="hero-guardian__bolt hero-guardian__bolt--glow" />
      <path ref={boltCoreRef} className="hero-guardian__bolt hero-guardian__bolt--core" />
    </svg>
  );
}

interface GlobalCursorLightProps {
  gradientRef: RefObject<SVGRadialGradientElement | null>;
  dragonMaskRef: RefObject<SVGGElement | null>;
  dragonRimRef: RefObject<SVGGElement | null>;
  phoenixMaskRef: RefObject<SVGGElement | null>;
  phoenixRimRef: RefObject<SVGGElement | null>;
}

function GlobalCursorLight({
  gradientRef,
  dragonMaskRef,
  dragonRimRef,
  phoenixMaskRef,
  phoenixRimRef,
}: GlobalCursorLightProps) {
  return (
    <svg
      className="hero-global-light"
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient
          ref={gradientRef}
          id="hero-global-cursor-gradient"
          gradientUnits="userSpaceOnUse"
          cx="500"
          cy="500"
          r="430"
        >
          <stop offset="0" stopColor="var(--color-gold)" stopOpacity="0.55" />
          <stop offset="0.24" stopColor="var(--color-gold)" stopOpacity="0.35" />
          <stop offset="0.58" stopColor="var(--color-amber)" stopOpacity="0.01" />
          <stop offset="1" stopColor="var(--color-amber)" stopOpacity="0" />
        </radialGradient>
        <mask
          id="hero-global-guardian-mask"
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="1000"
          height="1000"
        >
          <g ref={dragonMaskRef}>
            <path d={guardianPaths.dragon.silhouette} fill="white" />
          </g>
          <g ref={phoenixMaskRef}>
            <path d={guardianPaths.phoenix.silhouette} fill="white" />
          </g>
        </mask>
      </defs>
      <rect
        className="hero-global-light__surface"
        width="1000"
        height="1000"
        fill="url(#hero-global-cursor-gradient)"
        mask="url(#hero-global-guardian-mask)"
      />
      <g className="hero-global-light__rim" fill="none" stroke="url(#hero-global-cursor-gradient)">
        <g ref={dragonRimRef}>
          {guardianPaths.dragon.edges.map((edge) => (
            <path key={edge} d={edge} />
          ))}
        </g>
        <g ref={phoenixRimRef}>
          {guardianPaths.phoenix.edges.map((edge) => (
            <path key={edge} d={edge} />
          ))}
        </g>
      </g>
    </svg>
  );
}

export function HeroBackground({ enabled = true }: { enabled?: boolean }) {
  const backgroundRef = useRef<HTMLDivElement>(null);
  const dragonSurfaceGradientRef = useRef<SVGRadialGradientElement>(null);
  const dragonBoltGlowRef = useRef<SVGPathElement>(null);
  const dragonBoltCoreRef = useRef<SVGPathElement>(null);
  const phoenixSurfaceGradientRef = useRef<SVGRadialGradientElement>(null);
  const phoenixBoltGlowRef = useRef<SVGPathElement>(null);
  const phoenixBoltCoreRef = useRef<SVGPathElement>(null);
  const globalCursorGradientRef = useRef<SVGRadialGradientElement>(null);
  const dragonMaskRef = useRef<SVGGElement>(null);
  const dragonRimRef = useRef<SVGGElement>(null);
  const phoenixMaskRef = useRef<SVGGElement>(null);
  const phoenixRimRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const background = backgroundRef.current;
    const hero = background?.parentElement;
    if (!background || !hero || !enabled) return;

    const reducedMotion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(REDUCED_MOTION_QUERY)
        : ({
            matches: true,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
          } as unknown as MediaQueryList);
    let isVisible = false;
    let isRunning = false;
    let strikeTimer: number | undefined;
    let animationFrame = 0;
    let pointerDirty = false;
    let pointerInside = false;
    let scrollDirty = false;
    let heroBounds: DOMRect | undefined;
    let titleBounds: DOMRect | undefined;
    let dragonLightLayout: GuardianLightLayout | undefined;
    let phoenixLightLayout: GuardianLightLayout | undefined;
    let currentDragonX = 0;
    let currentDragonY = 0;
    let currentPhoenixX = 0;
    let currentPhoenixY = 0;
    let targetDragonX = 0;
    let targetDragonY = 0;
    let targetPhoenixX = 0;
    let targetPhoenixY = 0;
    let currentLightX = 50;
    let currentLightY = 50;
    let targetLightX = 50;
    let targetLightY = 50;
    let targetLightPixelX = 0;
    let targetLightPixelY = 0;
    let currentLightIntensity = 0;
    let targetLightIntensity = 0;
    let currentTitleX = 50;
    let targetTitleX = 50;
    let dragonScrollY = 0;
    let phoenixScrollY = 0;

    const applyGlobalCursorLight = () => {
      const bounds = heroBounds;
      if (!bounds?.width || !bounds.height) return;
      globalCursorGradientRef.current?.setAttribute('cx', (currentLightX * 10).toFixed(1));
      globalCursorGradientRef.current?.setAttribute('cy', (currentLightY * 10).toFixed(1));
      globalCursorGradientRef.current?.setAttribute('r', '460');

      const setTransform = (
        target: SVGGElement | null,
        layout: GuardianLightLayout | undefined,
        translateX: number,
        translateY: number,
      ) => {
        if (!target || !layout) return;
        const x = layout.e + ((translateX - layout.translateX) / bounds.width) * 1000;
        const y = layout.f + ((translateY - layout.translateY) / bounds.height) * 1000;
        target.setAttribute(
          'transform',
          `matrix(${layout.a.toFixed(5)} ${layout.b.toFixed(5)} ${layout.c.toFixed(5)} ${layout.d.toFixed(5)} ${x.toFixed(2)} ${y.toFixed(2)})`,
        );
      };

      setTransform(
        dragonMaskRef.current,
        dragonLightLayout,
        currentDragonX,
        currentDragonY + dragonScrollY,
      );
      setTransform(
        dragonRimRef.current,
        dragonLightLayout,
        currentDragonX,
        currentDragonY + dragonScrollY,
      );
      setTransform(
        phoenixMaskRef.current,
        phoenixLightLayout,
        currentPhoenixX,
        currentPhoenixY + phoenixScrollY,
      );
      setTransform(
        phoenixRimRef.current,
        phoenixLightLayout,
        currentPhoenixX,
        currentPhoenixY + phoenixScrollY,
      );
    };

    const cacheGuardianLightProjection = () => {
      const heroRect = heroBounds;
      if (!heroRect?.width || !heroRect.height) return;
      const toLightLayout = (svg: SVGSVGElement | null, translateX: number, translateY: number) => {
        const matrix = svg?.getScreenCTM?.();
        if (!matrix) return undefined;
        return {
          a: (matrix.a / heroRect.width) * 1000,
          b: (matrix.b / heroRect.height) * 1000,
          c: (matrix.c / heroRect.width) * 1000,
          d: (matrix.d / heroRect.height) * 1000,
          e: ((matrix.e - heroRect.left) / heroRect.width) * 1000,
          f: ((matrix.f - heroRect.top) / heroRect.height) * 1000,
          translateX,
          translateY,
        };
      };

      dragonLightLayout = toLightLayout(
        background.querySelector<SVGSVGElement>('.hero-guardian--dragon .hero-guardian__svg'),
        currentDragonX,
        currentDragonY + dragonScrollY,
      );
      phoenixLightLayout = toLightLayout(
        background.querySelector<SVGSVGElement>('.hero-guardian--phoenix .hero-guardian__svg'),
        currentPhoenixX,
        currentPhoenixY + phoenixScrollY,
      );
    };

    const cacheLayout = () => {
      heroBounds = hero.getBoundingClientRect();
      titleBounds = hero
        .querySelector<HTMLElement>('.campaign-title__text')
        ?.getBoundingClientRect();
      cacheGuardianLightProjection();
      applyGlobalCursorLight();
    };

    const clearStrikeTimer = () => {
      if (strikeTimer !== undefined) {
        window.clearTimeout(strikeTimer);
        strikeTimer = undefined;
      }
    };

    const setBoltPath = (side: GuardianName, path: string) => {
      const glowRef = side === 'dragon' ? dragonBoltGlowRef : phoenixBoltGlowRef;
      const coreRef = side === 'dragon' ? dragonBoltCoreRef : phoenixBoltCoreRef;
      glowRef.current?.setAttribute('d', path);
      coreRef.current?.setAttribute('d', path);
    };

    const setLightCenter = (side: GuardianName, zone: StrikeZone) => {
      const surfaceRef = side === 'dragon' ? dragonSurfaceGradientRef : phoenixSurfaceGradientRef;
      surfaceRef.current?.setAttribute('cx', String(zone.x));
      surfaceRef.current?.setAttribute('cy', String(zone.y));
      surfaceRef.current?.setAttribute('r', String(zone.radius));
    };

    const setSharedLighting = (
      side: GuardianName,
      zone: StrikeZone,
      intensity: number,
      decay: number,
    ) => {
      // Guardian coordinates share a 1680×800 composition, so the title and atmosphere
      // can respond to the same physical strike without component state updates.
      const x = Math.max(0, Math.min(100, (zone.x / 1680) * 100));
      const y = Math.max(0, Math.min(100, (zone.y / 800) * 100));
      background.style.setProperty('--strike-x', `${x.toFixed(2)}%`);
      background.style.setProperty('--strike-y', `${y.toFixed(2)}%`);
      background.style.setProperty('--strike-radius', `${Math.round(zone.radius)}px`);
      background.style.setProperty('--strike-intensity', intensity.toFixed(2));
      background.style.setProperty('--strike-decay', `${decay}ms`);
      hero.style.setProperty('--strike-x', `${x.toFixed(2)}%`);
      hero.style.setProperty('--strike-y', `${y.toFixed(2)}%`);
      hero.style.setProperty('--strike-intensity', intensity.toFixed(2));
      hero.style.setProperty('--strike-decay', `${decay}ms`);
      hero.dataset.strike = side;
    };

    const scheduleStrike = (delay: number) => {
      clearStrikeTimer();
      strikeTimer = window.setTimeout(performStrike, delay);
    };

    const performStrike = () => {
      if (!isRunning) return;

      const side: GuardianName = Math.random() < 0.5 ? 'dragon' : 'phoenix';
      const zones = strikeZones[side];
      const zone = zones[Math.floor(Math.random() * zones.length)];
      if (!zone) return;

      setLightCenter(side, zone);
      setBoltPath(side, createBolt(zone));
      setBoltPath(side === 'dragon' ? 'phoenix' : 'dragon', '');
      const intensity = randomBetween(0.68, 1);
      const decay = Math.round(randomBetween(1200, 1800));
      setSharedLighting(side, zone, intensity, decay);
      background.style.setProperty('--bolt-duration', `${Math.round(randomBetween(110, 180))}ms`);
      background.dataset.strike = side;
      hero.classList.remove('is-lightning');
      background.classList.remove('is-striking');
      background.classList.add('is-striking');
      hero.classList.add('is-lightning');

      strikeTimer = window.setTimeout(() => {
        background.classList.remove('is-striking');
        delete background.dataset.strike;
        hero.classList.remove('is-lightning');
        delete hero.dataset.strike;
        scheduleStrike(randomBetween(2700, 5400));
      }, decay);
    };

    const runAnimationFrame = () => {
      animationFrame = 0;
      if (!isRunning) return;

      if (scrollDirty && heroBounds) {
        cacheLayout();
        const top = hero.getBoundingClientRect().top;
        dragonScrollY = Math.max(0, Math.min(68, -top * 0.08));
        phoenixScrollY = dragonScrollY * 0.62;
        background.style.setProperty('--dragon-scroll-y', `${dragonScrollY.toFixed(2)}px`);
        background.style.setProperty('--phoenix-scroll-y', `${phoenixScrollY.toFixed(2)}px`);
        scrollDirty = false;
      }

      if (pointerInside) cacheGuardianLightProjection();
      if (!pointerDirty) {
        applyGlobalCursorLight();
        animationFrame = window.requestAnimationFrame(runAnimationFrame);
        return;
      }
      currentDragonX += (targetDragonX - currentDragonX) * 0.09;
      currentDragonY += (targetDragonY - currentDragonY) * 0.09;
      currentPhoenixX += (targetPhoenixX - currentPhoenixX) * 0.09;
      currentPhoenixY += (targetPhoenixY - currentPhoenixY) * 0.09;
      currentLightX = targetLightX;
      currentLightY = targetLightY;
      currentLightIntensity += (targetLightIntensity - currentLightIntensity) * 0.09;
      currentTitleX = targetTitleX;

      background.style.setProperty('--dragon-x', `${currentDragonX.toFixed(2)}px`);
      background.style.setProperty('--dragon-y', `${currentDragonY.toFixed(2)}px`);
      background.style.setProperty('--phoenix-x', `${currentPhoenixX.toFixed(2)}px`);
      background.style.setProperty('--phoenix-y', `${currentPhoenixY.toFixed(2)}px`);
      background.style.setProperty('--cursor-x', `${currentLightX.toFixed(2)}%`);
      background.style.setProperty('--cursor-y', `${currentLightY.toFixed(2)}%`);
      background.style.setProperty('--cursor-x-px', `${targetLightPixelX.toFixed(1)}px`);
      background.style.setProperty('--cursor-y-px', `${targetLightPixelY.toFixed(1)}px`);
      background.style.setProperty('--cursor-intensity', currentLightIntensity.toFixed(3));
      hero.style.setProperty('--cursor-intensity', currentLightIntensity.toFixed(3));
      hero.style.setProperty('--cursor-title-x', `${currentTitleX.toFixed(2)}%`);
      applyGlobalCursorLight();

      const remaining =
        Math.abs(targetDragonX - currentDragonX) +
        Math.abs(targetDragonY - currentDragonY) +
        Math.abs(targetPhoenixX - currentPhoenixX) +
        Math.abs(targetPhoenixY - currentPhoenixY) +
        Math.abs(targetLightIntensity - currentLightIntensity) * 100 +
        Math.abs(targetTitleX - currentTitleX);
      if (remaining > 0.1 || pointerInside) {
        animationFrame = window.requestAnimationFrame(runAnimationFrame);
      } else {
        currentDragonX = targetDragonX;
        currentDragonY = targetDragonY;
        currentPhoenixX = targetPhoenixX;
        currentPhoenixY = targetPhoenixY;
        pointerDirty = false;
      }
    };

    const scheduleAnimationFrame = () => {
      if (!animationFrame) animationFrame = window.requestAnimationFrame(runAnimationFrame);
    };

    const resetPointer = () => {
      targetDragonX = 0;
      targetDragonY = 0;
      targetPhoenixX = 0;
      targetPhoenixY = 0;
      targetLightIntensity = 0;
      pointerInside = false;
      pointerDirty = true;
      scheduleAnimationFrame();
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!window.matchMedia(FINE_POINTER_QUERY).matches || event.pointerType === 'touch') return;
      if (!heroBounds?.width || !heroBounds.height) return;
      pointerInside = true;
      const x = (event.clientX - heroBounds.left) / heroBounds.width - 0.5;
      const y = (event.clientY - heroBounds.top) / heroBounds.height - 0.5;
      targetDragonX = -x * 22;
      targetDragonY = -y * 12;
      targetPhoenixX = x * 18;
      targetPhoenixY = y * 10;
      targetLightX = Math.max(
        0,
        Math.min(100, ((event.clientX - heroBounds.left) / heroBounds.width) * 100),
      );
      targetLightY = Math.max(
        0,
        Math.min(100, ((event.clientY - heroBounds.top) / heroBounds.height) * 100),
      );
      targetLightPixelX = event.clientX - heroBounds.left;
      targetLightPixelY = event.clientY - heroBounds.top;
      targetLightIntensity = 0.62;
      if (titleBounds?.width && titleBounds.height) {
        const nearestX = Math.max(titleBounds.left, Math.min(event.clientX, titleBounds.right));
        const nearestY = Math.max(titleBounds.top, Math.min(event.clientY, titleBounds.bottom));
        const distance = Math.hypot(event.clientX - nearestX, event.clientY - nearestY);
        const titleX = (event.clientX - titleBounds.left) / titleBounds.width;
        targetTitleX = Math.max(0, Math.min(100, titleX * 100));
        currentTitleX = targetTitleX;
        // The same source remains visible near the title; its text clipping makes
        // distance falloff read as a metallic surface reflection rather than a second light.
        targetLightIntensity = Math.max(0, Math.min(0.52, 0.52 * (1 - distance / 560)));
      }
      pointerDirty = true;
      scheduleAnimationFrame();
    };

    const handleScroll = () => {
      if (!isRunning || reducedMotion.matches) return;
      scrollDirty = true;
      scheduleAnimationFrame();
    };

    const handleResize = () => {
      cacheLayout();
    };

    const stopMotion = () => {
      isRunning = false;
      clearStrikeTimer();
      background.classList.remove('is-running', 'is-striking');
      delete background.dataset.strike;
      hero.classList.remove('is-lightning');
      delete hero.dataset.strike;
      hero.removeEventListener('pointermove', handlePointerMove);
      hero.removeEventListener('pointerleave', resetPointer);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      pointerDirty = false;
      pointerInside = false;
      scrollDirty = false;
      currentDragonX = 0;
      currentDragonY = 0;
      currentPhoenixX = 0;
      currentPhoenixY = 0;
      targetDragonX = 0;
      targetDragonY = 0;
      targetPhoenixX = 0;
      targetPhoenixY = 0;
      dragonScrollY = 0;
      phoenixScrollY = 0;
      background.style.setProperty('--dragon-x', '0px');
      background.style.setProperty('--dragon-y', '0px');
      background.style.setProperty('--phoenix-x', '0px');
      background.style.setProperty('--phoenix-y', '0px');
      background.style.setProperty('--dragon-scroll-y', '0px');
      background.style.setProperty('--phoenix-scroll-y', '0px');
      background.style.setProperty('--cursor-intensity', '0');
      background.style.setProperty('--cursor-x-px', '50%');
      background.style.setProperty('--cursor-y-px', '50%');
      hero.style.setProperty('--cursor-intensity', '0');
    };

    const syncMotion = () => {
      const shouldRun = isVisible && !document.hidden && !reducedMotion.matches;
      if (shouldRun === isRunning) return;
      if (!shouldRun) {
        stopMotion();
        return;
      }

      isRunning = true;
      background.classList.add('is-running');
      hero.addEventListener('pointermove', handlePointerMove, { passive: true });
      hero.addEventListener('pointerleave', resetPointer);
      window.addEventListener('scroll', handleScroll, { passive: true });
      window.addEventListener('resize', handleResize, { passive: true });
      cacheLayout();
      scrollDirty = true;
      scheduleAnimationFrame();
      scheduleStrike(
        window.matchMedia('(pointer: coarse)').matches
          ? randomBetween(3200, 4700)
          : randomBetween(1200, 2200),
      );
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        isVisible = entry.isIntersecting;
        syncMotion();
      },
      { threshold: 0.05 },
    );

    observer.observe(hero);
    const resizeObserver =
      typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(cacheLayout);
    resizeObserver?.observe(hero);
    document.addEventListener('visibilitychange', syncMotion);
    reducedMotion.addEventListener('change', syncMotion);

    return () => {
      observer.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', syncMotion);
      reducedMotion.removeEventListener('change', syncMotion);
      stopMotion();
    };
  }, [enabled]);

  return (
    <div ref={backgroundRef} className="hero-background" aria-hidden="true">
      <div className="hero-background__vignette" />
      <div className="hero-background__cursor-glow" />
      <div className="hero-background__horizon-glow" />
      <div className="hero-background__chinese-type" aria-hidden="true">
        书院杯
      </div>
      <div className="hero-background__grain" />
      <div className="hero-background__energy hero-background__energy--left" />
      <div className="hero-background__energy hero-background__energy--right" />
      <div className="hero-background__haze" />
      <GlobalCursorLight
        gradientRef={globalCursorGradientRef}
        dragonMaskRef={dragonMaskRef}
        dragonRimRef={dragonRimRef}
        phoenixMaskRef={phoenixMaskRef}
        phoenixRimRef={phoenixRimRef}
      />
      <div className="hero-guardian hero-guardian--dragon">
        <GuardianVisual
          name="dragon"
          viewBox="20 95 650 640"
          bounds={{ x: 20, y: 95, width: 650, height: 640 }}
          surfaceGradientRef={dragonSurfaceGradientRef}
          boltGlowRef={dragonBoltGlowRef}
          boltCoreRef={dragonBoltCoreRef}
        />
      </div>
      <div className="hero-guardian hero-guardian--phoenix">
        <GuardianVisual
          name="phoenix"
          viewBox="970 35 700 780"
          bounds={{ x: 970, y: 35, width: 700, height: 780 }}
          surfaceGradientRef={phoenixSurfaceGradientRef}
          boltGlowRef={phoenixBoltGlowRef}
          boltCoreRef={phoenixBoltCoreRef}
        />
      </div>
    </div>
  );
}
