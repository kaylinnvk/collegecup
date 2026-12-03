type Guardian = 'dragon' | 'phoenix';
type BrandBackdropVariant = 'banner' | 'watermark' | 'surface';
type BrandBackdropIntensity = 'low' | 'medium' | 'high';

interface BrandBackdropProps {
  variant?: BrandBackdropVariant;
  guardian?: Guardian;
  intensity?: BrandBackdropIntensity;
  watermark?: string;
  className?: string;
}

/**
 * Static campaign artwork for dashboard surfaces. It deliberately uses local SVGs
 * and CSS-only lighting instead of the landing hero's interactive animation.
 */
export function BrandBackdrop({
  variant = 'surface',
  guardian = 'dragon',
  intensity = 'low',
  watermark,
  className = '',
}: BrandBackdropProps) {
  const classes = [
    'brand-backdrop',
    `brand-backdrop--${variant}`,
    `brand-backdrop--${intensity}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes} aria-hidden="true">
      <span className="brand-backdrop__glow" />
      {watermark && <span className="brand-backdrop__watermark">{watermark}</span>}
      <img
        className="brand-backdrop__guardian"
        src={`/images/logo/${guardian}-contour.svg`}
        alt=""
      />
    </span>
  );
}

export type { BrandBackdropIntensity, BrandBackdropVariant, Guardian };
