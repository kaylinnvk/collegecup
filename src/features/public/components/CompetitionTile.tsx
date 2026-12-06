import { Link } from 'react-router-dom';
import { Card, StatusBadge } from '@/components/ui';
import type { CompetitionEdition } from '@/data/contracts/sports';
import { competitionPhotoFor } from '@/data/dashboardAssets';
import { competitionPhase, slotLabel } from '../lib/sportsRead';
import { usePublicCopy } from '../lib/usePublicCopy';

const phaseTone = { ongoing: 'live', upcoming: 'warning', past: 'neutral' } as const;
const fallbackPhoto = '/images/placeholders/sports-photo-fallback.png';

/** One link per tile; its ::after stretches over the card so the whole tile is clickable. */
export function CompetitionTile({ competition }: { competition: CompetitionEdition }) {
  const { t, label, dateRange } = usePublicCopy();
  const phase = competitionPhase(competition);
  const description = label(competition.description);
  const slots = competition.sportSlots;
  const photo = competitionPhotoFor(competition.id, slots[0]?.sport.slug) ?? fallbackPhoto;

  return (
    <Card className="competition-tile">
      <img
        className="competition-tile__photo"
        src={photo}
        alt=""
        loading="lazy"
        decoding="async"
        onError={(event) => {
          if (!event.currentTarget.src.endsWith(fallbackPhoto))
            event.currentTarget.src = fallbackPhoto;
        }}
      />
      <div className="competition-tile__meta">
        {phase && <StatusBadge tone={phaseTone[phase]}>{t(`events.phase.${phase}`)}</StatusBadge>}
        <span>{dateRange(competition.startsAt, competition.endsAt)}</span>
      </div>
      <h3 className="competition-tile__title">
        <Link className="competition-tile__link" to={`/competitions/${competition.id}`}>
          {label(competition.title)}
        </Link>
      </h3>
      {description && <p className="competition-tile__description">{description}</p>}
      {slots.length > 0 && (
        <ul className="chip-list">
          {slots.map((slot) => (
            <li key={slot.id}>{slotLabel(slot, slots, label)}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}
