import {
  ArrowUpRight,
  Brain,
  Clock3,
  Dumbbell,
  Goal,
  HandHeart,
  Leaf,
  MapPin,
  Palette,
  Trophy,
  Users,
  Volleyball,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { Category, College, CollegeSlug, Ranking } from '@/types/domain';
import { collegeCrestSrc } from '@/data/dashboardAssets';
import { COLLEGE_PRESENTATION } from '@/constants/product';
import { StatusBadge } from '@/components/ui';
import { cn } from '@/lib/cn';

const icons = {
  sports: Dumbbell,
  knowledge: Brain,
  arts: Palette,
  community: HandHeart,
  sustainability: Leaf,
  culture: Users,
};
const whiteCollegeEmblems = new Set<CollegeSlug>(['ling', 'minerva']);

function collegeEmblemSrc(college: Pick<College, 'slug'>) {
  return collegeCrestSrc(college.slug);
}

export function CollegeLogo({
  college,
  className,
}: {
  college: Pick<College, 'slug' | 'nameEn'>;
  className?: string;
}) {
  return <img className={className} src={collegeEmblemSrc(college)} alt="" />;
}

function BasketballIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="8.5" />
      <path d="M5.2 6.9c4.4 1.4 7.5 5.3 8.4 10.1M18.8 6.9c-4.4 1.4-7.5 5.3-8.4 10.1M3.6 12h16.8" />
    </svg>
  );
}

function SportGlyph({ sport }: { sport?: string }) {
  const sportName = sport?.toLocaleLowerCase() ?? '';
  if (sportName.includes('basketball')) return <BasketballIcon />;
  if (sportName.includes('volleyball')) return <Volleyball />;
  if (sportName.includes('football') || sportName.includes('soccer')) return <Goal />;
  return <Dumbbell />;
}

export function CategoryIcon({ category, className }: { category: Category; className?: string }) {
  const Icon = icons[category];
  return <Icon className={className} aria-hidden="true" />;
}
export function CollegeEmblem({
  college,
  size = 'md',
  appearance = 'framed',
  decorative = false,
}: {
  college: Pick<College, 'slug' | 'nameEn'>;
  size?: 'sm' | 'md' | 'lg';
  appearance?: 'framed' | 'plain';
  decorative?: boolean;
}) {
  const hasWhiteEmblem = whiteCollegeEmblems.has(college.slug);

  return (
    <span
      className={cn(
        'emblem',
        `emblem--${size}`,
        appearance === 'plain' ? 'emblem--plain' : hasWhiteEmblem && 'emblem--blue',
      )}
      data-college={college.slug}
    >
      <CollegeLogo college={college} className="emblem__image" />
    </span>
  );
}
export function CollegeIdentityCard({
  college,
  rank,
  points,
  champion = rank === 1,
}: {
  college: College;
  rank?: number;
  points?: number;
  champion?: boolean;
}) {
  return (
    <article
      className="college-identity-card"
      data-champion={champion || undefined}
      style={
        {
          '--college-accent': COLLEGE_PRESENTATION[college.slug].accent,
          '--college-surface': COLLEGE_PRESENTATION[college.slug].surface,
        } as React.CSSProperties
      }
    >
      <span
        className="domain-card__background domain-card__background--feature"
        aria-hidden="true"
      />
      <CollegeLogo college={college} className="college-identity-card__logo" />
      <div className="college-identity-card__identity">
        {rank && <span className="college-identity-card__rank">#{rank}</span>}
        <h3 lang="en">{college.nameEn}</h3>
        <p lang="zh">{college.nameZh}</p>
      </div>
      {points !== undefined && (
        <strong className="college-identity-card__points">
          <span>{points}</span>
          <small>PTS</small>
        </strong>
      )}
    </article>
  );
}

export function StandingsTable({ rankings }: { rankings: Ranking[] }) {
  return (
    <section className="standings-table" aria-label="College standings">
      <div className="standings-table__header" aria-hidden="true">
        <span>Rank</span>
        <span>College</span>
        <span>Points</span>
      </div>
      <ol className="standings-list">
        {rankings.map((ranking) => (
          <li key={ranking.college.id}>
            <span className="standings-list__rank">{ranking.rank ?? '—'}</span>
            <CollegeLogo college={ranking.college} className="standings-list__logo" />
            <span className="standings-list__college">
              <strong lang="en">{ranking.college.nameEn}</strong>
              <small lang="zh">{ranking.college.nameZh}</small>
            </span>
            <span className="standings-list__points">
              {ranking.championshipScore ?? '—'} <small>PTS</small>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export type MatchTeam = {
  name: string;
  logoSrc?: string;
  logoAlt?: string;
  /** When set, white crests render on the same blue emblem tile as the colleges pages. */
  collegeSlug?: CollegeSlug;
};

function MatchTeamCrest({ team }: { team: MatchTeam }) {
  if (team.collegeSlug && whiteCollegeEmblems.has(team.collegeSlug)) {
    return (
      <span className="match-card__emblem">
        <CollegeEmblem
          college={{ slug: team.collegeSlug, nameEn: team.name }}
          decorative={!team.logoAlt}
        />
      </span>
    );
  }
  return team.collegeSlug ? (
    <CollegeLogo college={{ slug: team.collegeSlug, nameEn: team.name }} />
  ) : team.logoSrc ? (
    <img src={team.logoSrc} alt={team.logoAlt ?? ''} />
  ) : null;
}

export type MatchCardStatus = 'live' | 'upcoming' | 'completed' | 'postponed' | 'cancelled';

const matchStatusTone = {
  live: 'live',
  completed: 'success',
  upcoming: 'warning',
  postponed: 'warning',
  cancelled: 'error',
} as const;

function normalizeMatchTeam(team: string | MatchTeam): MatchTeam {
  return typeof team === 'string' ? { name: team } : team;
}

export function MatchCard({
  title,
  status,
  home,
  away,
  score,
  detail,
  competition,
  venue,
  sport,
  sportIcon,
  phase,
  statusLabel,
}: {
  title: string;
  status: MatchCardStatus;
  /** Localised badge text; falls back to the raw status key. */
  statusLabel?: string;
  home: string | MatchTeam;
  away: string | MatchTeam;
  score?: string;
  detail?: string;
  competition?: string;
  venue?: string;
  sport?: string;
  sportIcon?: ReactNode;
  phase?: string;
}) {
  const homeTeam = normalizeMatchTeam(home);
  const awayTeam = normalizeMatchTeam(away);

  return (
    <article className="match-card">
      <span className="domain-card__background domain-card__background--match" aria-hidden="true" />
      <div className="match-card__meta">
        <StatusBadge tone={matchStatusTone[status]}>{statusLabel ?? status}</StatusBadge>
        <span>{sport ?? competition ?? title}</span>
        <span className="match-card__sport-icon" aria-hidden="true">
          {sportIcon ?? <SportGlyph sport={sport ?? competition ?? title} />}
        </span>
      </div>
      <div
        className="match-card__score"
        aria-label={`${homeTeam.name} ${score ?? 'versus'} ${awayTeam.name}`}
      >
        <div className="match-card__team match-card__team--home">
          <MatchTeamCrest team={homeTeam} />
          <strong>{homeTeam.name}</strong>
        </div>
        <b>{score ?? 'VS'}</b>
        <div className="match-card__team match-card__team--away">
          <MatchTeamCrest team={awayTeam} />
          <strong>{awayTeam.name}</strong>
        </div>
      </div>
      {(detail || venue || phase) && (
        <footer className="match-card__footer">
          {detail && (
            <span>
              <Clock3 aria-hidden="true" />
              {detail}
            </span>
          )}
          {phase && <span>{phase}</span>}
          {venue && (
            <span>
              <MapPin aria-hidden="true" />
              {venue}
            </span>
          )}
        </footer>
      )}
    </article>
  );
}

export function AnnouncementCard({
  title,
  body,
  meta,
  action,
}: {
  title: string;
  body: string;
  meta: string;
  action?: ReactNode;
}) {
  return (
    <article className="announcement-card">
      <span
        className="domain-card__background domain-card__background--announcement"
        aria-hidden="true"
      />
      <span className="announcement-card__meta">
        <Trophy aria-hidden="true" /> {meta}
      </span>
      <h3>{title}</h3>
      <p>{body}</p>
      {action && (
        <span className="announcement-card__action">
          {action}
          <ArrowUpRight aria-hidden="true" />
        </span>
      )}
    </article>
  );
}

export type TimelineItem = {
  time: string;
  title: string;
  detail: string;
  state?: 'completed' | 'active' | 'upcoming';
};

export function EventTimeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="event-timeline">
      {items.map((item) => (
        <li key={`${item.time}-${item.title}`} data-state={item.state ?? 'upcoming'}>
          <time>{item.time}</time>
          <span className="event-timeline__marker" aria-hidden="true" />
          <div className="event-timeline__content">
            <strong>{item.title}</strong>
            <p>{item.detail}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function ImpactCard({
  label,
  value,
  detail,
  unit,
  variant = 'light',
  achievement = false,
}: {
  label: string;
  value: number;
  detail?: string;
  unit?: string;
  variant?: 'light' | 'featured';
  achievement?: boolean;
}) {
  return (
    <article
      className={cn(
        'impact-card',
        `impact-card--${variant}`,
        achievement && 'impact-card--achievement',
      )}
    >
      <span>{label}</span>
      <strong>
        {value}
        <small>{unit}</small>
      </strong>
      {detail && <p>{detail}</p>}
    </article>
  );
}

export function PointsBreakdown({
  items,
  title,
  showBars = false,
  showTotal = true,
}: {
  items: Array<{ label: string; points: number; tone?: 'standard' | 'bonus' }>;
  title?: string;
  showBars?: boolean;
  showTotal?: boolean;
}) {
  const maximum = Math.max(...items.map((item) => Math.abs(item.points)), 0);
  const total = items.reduce((sum, item) => sum + item.points, 0);
  const canShowBars = showBars && maximum > 0;
  return (
    <section className="points-breakdown">
      {title && <h3>{title}</h3>}
      <dl>
        {items.map((item) => (
          <div
            className={cn(
              'points-breakdown__item',
              item.tone === 'bonus' && 'points-breakdown__item--bonus',
            )}
            key={item.label}
          >
            <dt>
              {item.label}
              {canShowBars && (
                <span className="points-breakdown__bar" aria-hidden="true">
                  <i style={{ width: `${(Math.abs(item.points) / maximum) * 100}%` }} />
                </span>
              )}
            </dt>
            <dd className={item.points < 0 ? 'is-negative' : undefined}>
              {item.points > 0 ? '+' : ''}
              {item.points}
            </dd>
          </div>
        ))}
        {showTotal && (
          <div className="points-breakdown__total">
            <dt>Total points</dt>
            <dd>
              {total > 0 ? '+' : ''}
              {total} <small>PTS</small>
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
