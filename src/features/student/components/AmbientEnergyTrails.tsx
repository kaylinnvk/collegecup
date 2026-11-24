import { useEffect, useRef } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export function AmbientEnergyTrails() {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const motionQuery =
      typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED_MOTION_QUERY) : null;
    let isVisible = false;
    const syncPlayback = () => {
      svg.classList.toggle('is-running', isVisible && !document.hidden && !motionQuery?.matches);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        isVisible = entry.isIntersecting;
        syncPlayback();
      },
      { threshold: 0.08 },
    );

    observer.observe(svg);
    document.addEventListener('visibilitychange', syncPlayback);
    motionQuery?.addEventListener('change', syncPlayback);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
      motionQuery?.removeEventListener('change', syncPlayback);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      className="campaign-hero__energy"
      viewBox="0 0 1000 560"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <g className="ambient-energy ambient-energy--phoenix">
        <path
          pathLength="1"
          d="M68 346 C142 260 176 158 304 142 C250 176 220 222 246 266 C280 322 226 366 156 360 C214 328 212 286 178 272 C138 256 108 302 68 346"
        />
        <path
          pathLength="1"
          d="M164 258 C226 206 284 204 342 232 C294 238 270 262 278 298 C244 270 208 258 164 258"
        />
        <path pathLength="1" d="M142 352 C188 388 254 400 322 368 C274 420 190 432 112 384" />
      </g>
      <g className="ambient-energy ambient-energy--dragon">
        <path
          pathLength="1"
          d="M692 150 C776 106 882 146 888 222 C892 276 824 286 796 248 C770 214 810 180 842 204 C870 224 852 264 820 260 C886 304 942 268 950 332"
        />
        <path
          pathLength="1"
          d="M704 166 C742 202 726 244 684 264 C742 246 782 270 788 316 C806 276 844 260 892 274"
        />
        <path pathLength="1" d="M810 258 C850 322 894 352 948 354 C906 380 838 356 796 310" />
      </g>
    </svg>
  );
}
