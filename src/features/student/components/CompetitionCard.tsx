import { ArrowRight, CalendarDays } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SpotlightCard } from '@/components/motion/interactions';

export interface CompetitionCardProps {
  category: string;
  title: string;
  description: string;
  date: string;
  to: string;
  imageSrc?: string;
  imageAlt?: string;
}

const fallbackImage = '/images/placeholders/sports-photo-fallback.png';

export function CompetitionCard({
  category,
  title,
  description,
  date,
  to,
  imageSrc = fallbackImage,
  imageAlt = '',
}: CompetitionCardProps) {
  return (
    <SpotlightCard className="competition-card" surface="dark">
      <Link className="competition-card__link" to={to}>
        <div className="competition-card__info">
          <span className="competition-card__category">{category}</span>
          <h3>{title}</h3>
          <p>{description}</p>
          <span className="competition-card__meta">
            <CalendarDays aria-hidden="true" />
            {date}
          </span>
        </div>
        <span className="competition-card__media" aria-hidden={imageAlt ? undefined : true}>
          <img
            src={imageSrc}
            alt={imageAlt}
            onError={(event) => (event.currentTarget.src = fallbackImage)}
          />
        </span>
        <span className="competition-card__arrow" aria-hidden="true">
          <ArrowRight />
        </span>
      </Link>
    </SpotlightCard>
  );
}
