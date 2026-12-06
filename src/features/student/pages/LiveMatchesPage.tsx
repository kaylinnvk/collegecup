import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CollegeEmblem } from '@/components/shared';
import {
  Button,
  EmptyState,
  ErrorState,
  Select,
  Skeleton,
  StatusBadge,
  type SelectOption,
} from '@/components/ui';
import { COLLEGES } from '@/constants/product';
import { repositories } from '@/data/adapters';
import type { CompetitionEdition, Fixture } from '@/data/contracts/sports';
import type { PublicMatchResult } from '@/types/matchResults';
import {
  demoBroadcastEnabled,
  demoBroadcastFixture,
  demoUpcomingFixtures,
  demoBroadcastPoster,
  demoBroadcastVideo,
  isDemoBroadcast,
} from '../liveMatchesDemo';
import { useBroadcastPlayback } from '../components/useBroadcastPlayback';
type DisplayStatus = Fixture['status'] | 'awaiting';
type FilterStatus = 'all' | DisplayStatus;

type LiveMatchesData = {
  fixtures: Fixture[];
  competitions: CompetitionEdition[];
  results: Map<string, PublicMatchResult>;
};

export function LiveMatchesPage() {
  const { t, i18n } = useTranslation('student');
  const locale = i18n.resolvedLanguage?.startsWith('zh') ? 'zh-CN' : 'en-GB';
  const [searchParams] = useSearchParams();
  const [competitionId, setCompetitionId] = useState('all');
  const [sportId, setSportId] = useState('all');
  const [collegeId, setCollegeId] = useState(() => searchParams.get('college') ?? 'all');
  const [status, setStatus] = useState<FilterStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(() => searchParams.get('broadcast'));
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const hub = useQuery({
    queryKey: ['student-live-matches'],
    queryFn: async (): Promise<LiveMatchesData> => {
      const [matches, competitions, results] = await Promise.all([
        repositories.sports.listMatches({ scope: 'public' }),
        repositories.sports.listCompetitions({ scope: 'public' }),
        repositories.results.listPublishedResults({ limit: 100 }),
      ]);
      return {
        fixtures: matches.items,
        competitions: competitions.items,
        results: new Map(results.items.map((item) => [item.result.matchId, item.result])),
      };
    },
  });

  const filtered = useMemo(() => {
    if (!hub.data) return [];
    const presentationFixtures = demoBroadcastEnabled
      ? [demoBroadcastFixture, ...demoUpcomingFixtures, ...hub.data.fixtures]
      : hub.data.fixtures;
    return presentationFixtures.filter((fixture) => {
      if (isDemoBroadcast(fixture)) return true;
      const competition = hub.data.competitions.find((item) => item.id === fixture.competitionId);
      const slot = competition?.sportSlots.find((item) => item.id === fixture.competitionSportId);
      return (
        (competitionId === 'all' || fixture.competitionId === competitionId) &&
        (sportId === 'all' || slot?.sport.id === sportId) &&
        (collegeId === 'all' ||
          fixture.homeCollege.id === collegeId ||
          fixture.awayCollege.id === collegeId) &&
        (status === 'all' || matchStatus(fixture, hub.data.results) === status)
      );
    });
  }, [collegeId, competitionId, hub.data, sportId, status]);

  const featured = useMemo(() => {
    const selected = selectedId ? filtered.find((fixture) => fixture.id === selectedId) : undefined;
    if (selected && isFeatureEligible(selected, hub.data?.results)) return selected;
    const live =
      filtered.find(isDemoBroadcast) ?? filtered.find((fixture) => fixture.status === 'live');
    if (live) return live;
    return (
      [...filtered]
        .filter((fixture) => matchStatus(fixture, hub.data!.results) === 'scheduled')
        .sort(bySchedule)[0] ?? null
    );
  }, [filtered, hub.data, selectedId]);

  if (hub.isPending) return <LiveMatchesSkeleton />;
  if (hub.isError || !hub.data)
    return (
      <ErrorState
        title={t('home.dashboard.loadError')}
        description=""
        action={<Button onClick={() => void hub.refetch()}>{t('account.retry')}</Button>}
      />
    );

  const competitions = hub.data.competitions;
  const sports = competitions.flatMap((competition) =>
    competition.sportSlots.map((slot) => slot.sport),
  );
  const uniqueSports = [...new Map(sports.map((sport) => [sport.id, sport])).values()];
  const uniqueColleges = [
    ...new Map(
      (demoBroadcastEnabled
        ? [demoBroadcastFixture, ...demoUpcomingFixtures, ...hub.data.fixtures]
        : hub.data.fixtures
      )
        .flatMap((fixture) => [fixture.homeCollege, fixture.awayCollege])
        .map((college) => [college.id, college]),
    ).values(),
  ];
  const otherMatches = filtered
    .filter((fixture) => {
      const state = matchStatus(fixture, hub.data.results);
      return fixture.id !== featured?.id && (state === 'live' || state === 'scheduled');
    })
    .sort(byBroadcastPriority);
  const awaiting = filtered
    .filter((fixture) => matchStatus(fixture, hub.data.results) === 'awaiting')
    .sort((a, b) => (b.scheduledAt ?? '').localeCompare(a.scheduledAt ?? ''));
  const completed = filtered
    .filter((fixture) => matchStatus(fixture, hub.data.results) === 'completed')
    .sort((a, b) => (b.scheduledAt ?? '').localeCompare(a.scheduledAt ?? ''));

  return (
    <section className="live-matches" aria-labelledby="live-matches-title">
      <h2 id="live-matches-title" className="sr-only">
        {t('home.dashboardNav.fixtures')}
      </h2>
      <MatchFilters
        competitionId={competitionId}
        sportId={sportId}
        collegeId={collegeId}
        status={status}
        competitions={competitions}
        sports={uniqueSports}
        colleges={uniqueColleges}
        label={labelFor(locale)}
        t={t}
        onCompetition={setCompetitionId}
        onSport={setSportId}
        onCollege={setCollegeId}
        onStatus={setStatus}
      />
      {filtered.length === 0 ? (
        <EmptyState title={t('home.dashboard.liveMatches.empty')} icon={null} />
      ) : (
        <>
          {featured ? (
            <div className="live-matches__stage">
              <BroadcastViewer fixture={featured} data={hub.data} locale={locale} t={t} />
              <aside
                className="live-matches__queue"
                aria-label={t('home.dashboard.liveMatches.queue')}
              >
                <RailSection
                  title={t('home.dashboard.liveMatches.queue')}
                  matches={otherMatches}
                  data={hub.data}
                  locale={locale}
                  t={t}
                  expanded={Boolean(expandedSections.upNext)}
                  onToggle={() =>
                    setExpandedSections((value) => ({ ...value, upNext: !value.upNext }))
                  }
                  onSelect={setSelectedId}
                />
                <RailSection
                  title={t('home.dashboard.liveMatches.awaiting')}
                  matches={awaiting}
                  data={hub.data}
                  locale={locale}
                  t={t}
                  expanded={Boolean(expandedSections.awaiting)}
                  onToggle={() =>
                    setExpandedSections((value) => ({ ...value, awaiting: !value.awaiting }))
                  }
                  onSelect={setSelectedId}
                />
                <RailSection
                  title={t('home.dashboard.liveMatches.completed')}
                  matches={completed}
                  data={hub.data}
                  locale={locale}
                  t={t}
                  expanded={Boolean(expandedSections.completed)}
                  onToggle={() =>
                    setExpandedSections((value) => ({ ...value, completed: !value.completed }))
                  }
                  onSelect={setSelectedId}
                />
              </aside>
            </div>
          ) : (
            <div className="live-matches__no-live">
              <EmptyState title={t('home.dashboard.noLiveTitle')} icon={null} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

function BroadcastViewer({ fixture, data, locale, t }: MatchViewProps) {
  const videoRef = useBroadcastPlayback(false);
  const presentation = matchPresentation(fixture, data, locale);
  const score = scoreFor(fixture, data.results);
  const status = matchStatus(fixture, data.results);
  const demo = isDemoBroadcast(fixture);
  return (
    <article className="broadcast-viewer">
      <div className="broadcast-viewer__media" data-status={status}>
        {demo ? (
          <video
            ref={videoRef}
            className="broadcast-viewer__video"
            controls
            poster={demoBroadcastPoster}
            preload="metadata"
          >
            <source src={demoBroadcastVideo} type="video/mp4" />
          </video>
        ) : (
          <MatchupGraphic fixture={fixture} presentation={presentation} score={score} />
        )}
        <StatusBadge
          tone={
            status === 'live'
              ? 'live'
              : status === 'completed'
                ? 'success'
                : status === 'awaiting'
                  ? 'neutral'
                  : 'warning'
          }
        >
          {t(`home.dashboard.liveMatches.status.${status}`)}
        </StatusBadge>
      </div>
      <div className="broadcast-viewer__body">
        <h3 className="broadcast-viewer__title">
          {demo
            ? "Ling vs Shaw | Women's Basketball"
            : `${presentation.home} vs ${presentation.away} | ${presentation.sport}`}
        </h3>
        {presentation.competition && (
          <div className="broadcast-viewer__context">
            <span>{presentation.competition}</span>
          </div>
        )}
        <div className="broadcast-viewer__teams">
          <Team college={fixture.homeCollege} name={presentation.home} />
          <b>{score ?? (status === 'completed' ? '—' : 'VS')}</b>
          <Team college={fixture.awayCollege} name={presentation.away} reverse />
        </div>
        {presentation.venue && <p className="broadcast-viewer__venue">{presentation.venue}</p>}
      </div>
    </article>
  );
}

function QueueMatch({
  fixture,
  data,
  locale,
  t,
  onSelect,
}: MatchViewProps & { onSelect: () => void }) {
  const presentation = matchPresentation(fixture, data, locale);
  const score = scoreFor(fixture, data.results);
  const status = matchStatus(fixture, data.results);
  return (
    <button type="button" className="broadcast-queue-match" onClick={onSelect}>
      <span className="broadcast-queue-match__thumb" aria-hidden="true">
        <QueueCrest college={fixture.homeCollege} />
        <b>{score ?? 'VS'}</b>
        <QueueCrest college={fixture.awayCollege} />
      </span>
      <span className="broadcast-queue-match__copy">
        {status === 'live' && (
          <StatusBadge tone="live">{t(`home.dashboard.liveMatches.status.${status}`)}</StatusBadge>
        )}
        <strong>
          {presentation.home} <b>{score ?? 'VS'}</b> {presentation.away}
        </strong>
        <small>{formatDate(fixture.scheduledAt, locale, t)}</small>
      </span>
    </button>
  );
}

function RailSection({
  title,
  matches,
  data,
  locale,
  t,
  expanded,
  onToggle,
  onSelect,
}: {
  title: string;
  matches: Fixture[];
  data: LiveMatchesData;
  locale: string;
  t: ReturnType<typeof useTranslation>['t'];
  expanded: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
}) {
  if (!matches.length) return null;
  const visible = expanded ? matches : matches.slice(0, 3);
  return (
    <section className="live-matches__rail-section">
      <h3>{title}</h3>
      {visible.map((fixture) => (
        <QueueMatch
          key={fixture.id}
          fixture={fixture}
          data={data}
          locale={locale}
          t={t}
          onSelect={() => onSelect(fixture.id)}
        />
      ))}
      {matches.length > 3 && (
        <Button variant="ghost" className="live-matches__expand" onClick={onToggle}>
          {expanded
            ? t('home.dashboard.liveMatches.showLess')
            : t('home.dashboard.liveMatches.showAllMatches', { count: matches.length })}
          <ChevronDown
            aria-hidden="true"
            className={
              expanded
                ? 'live-matches__expand-icon live-matches__expand-icon--up'
                : 'live-matches__expand-icon'
            }
          />
        </Button>
      )}
    </section>
  );
}

function MatchFilters({
  competitions,
  sports,
  colleges,
  competitionId,
  sportId,
  collegeId,
  status,
  label,
  t,
  onCompetition,
  onSport,
  onCollege,
  onStatus,
}: {
  competitions: CompetitionEdition[];
  sports: CompetitionEdition['sportSlots'][number]['sport'][];
  colleges: Fixture['homeCollege'][];
  competitionId: string;
  sportId: string;
  collegeId: string;
  status: FilterStatus;
  label: (value: { en: string; zh: string }) => string;
  t: ReturnType<typeof useTranslation>['t'];
  onCompetition: (value: string) => void;
  onSport: (value: string) => void;
  onCollege: (value: string) => void;
  onStatus: (value: FilterStatus) => void;
}) {
  const all: SelectOption = { value: 'all', label: t('home.dashboard.liveMatches.all') };
  const competitionOptions = [
    all,
    ...competitions.map((competition) => ({
      value: competition.id,
      label: label(competition.title),
    })),
  ];
  const sportOptions = [
    all,
    ...sports.map((sport) => ({ value: sport.id, label: label(sport.name) })),
  ];
  const collegeOptions = [
    all,
    ...colleges.map((college) => ({ value: college.id, label: label(college.name) })),
  ];
  const statusOptions: SelectOption[] = [
    all,
    ...(['live', 'scheduled', 'awaiting', 'completed', 'postponed', 'cancelled'] as const).map(
      (value) => ({
        value,
        label: t(`home.dashboard.liveMatches.status.${value}`),
      }),
    ),
  ];
  return (
    <div className="live-matches__filters">
      <Select
        label={t('home.dashboard.liveMatches.filters.competition')}
        options={competitionOptions}
        value={competitionId}
        onValueChange={onCompetition}
      />
      <Select
        label={t('home.dashboard.liveMatches.filters.sport')}
        options={sportOptions}
        value={sportId}
        onValueChange={onSport}
      />
      <Select
        label={t('home.dashboard.liveMatches.filters.college')}
        options={collegeOptions}
        value={collegeId}
        onValueChange={onCollege}
      />
      <Select
        label={t('home.dashboard.liveMatches.filters.status')}
        options={statusOptions}
        value={status}
        onValueChange={(value) => onStatus(value as FilterStatus)}
      />
    </div>
  );
}

function Team({
  college,
  name,
  reverse = false,
}: {
  college: Fixture['homeCollege'];
  name: string;
  reverse?: boolean;
}) {
  const known = COLLEGES.find((item) => item.slug === college.slug);
  return (
    <span className={reverse ? 'broadcast-team broadcast-team--reverse' : 'broadcast-team'}>
      {known && <CollegeEmblem college={known} appearance="plain" decorative />}
      <strong>{name}</strong>
    </span>
  );
}

function QueueCrest({ college }: { college: Fixture['homeCollege'] }) {
  const known = COLLEGES.find((item) => item.slug === college.slug);
  return known ? <CollegeEmblem college={known} appearance="plain" decorative /> : null;
}

function MatchupGraphic({
  fixture,
  presentation,
  score,
}: {
  fixture: Fixture;
  presentation: ReturnType<typeof matchPresentation>;
  score?: string;
}) {
  return (
    <div className="broadcast-matchup-graphic" aria-hidden="true">
      <span className="broadcast-matchup-graphic__team">
        <QueueCrest college={fixture.homeCollege} />
        <strong>{presentation.home}</strong>
      </span>
      <b>{score ?? 'VS'}</b>
      <span className="broadcast-matchup-graphic__team">
        <QueueCrest college={fixture.awayCollege} />
        <strong>{presentation.away}</strong>
      </span>
      <span>{presentation.sport}</span>
    </div>
  );
}

type MatchViewProps = {
  fixture: Fixture;
  data: LiveMatchesData;
  locale: string;
  t: ReturnType<typeof useTranslation>['t'];
};

function matchPresentation(fixture: Fixture, data: LiveMatchesData, locale: string) {
  const label = labelFor(locale);
  if (isDemoBroadcast(fixture)) {
    return {
      home: label(fixture.homeCollege.name),
      away: label(fixture.awayCollege.name),
      sport: locale.startsWith('zh') ? '女子篮球' : "Women's Basketball",
      competition: '',
      venue: '',
    };
  }
  const competition = data.competitions.find((item) => item.id === fixture.competitionId);
  const slot = competition?.sportSlots.find((item) => item.id === fixture.competitionSportId);
  const sport = slot ? label(slot.sport.name) : '';
  return {
    home: label(fixture.homeCollege.name),
    away: label(fixture.awayCollege.name),
    sport,
    competition: competition ? label(competition.title) : '',
    venue: fixture.venue ? label(fixture.venue) : '',
  };
}

function labelFor(locale: string) {
  return (value: { en: string; zh: string }) => (locale.startsWith('zh') ? value.zh : value.en);
}
function scoreFor(fixture: Fixture, results: Map<string, PublicMatchResult>) {
  const result = results.get(fixture.id);
  return result && !result.isDemo ? `${result.homeScore} – ${result.awayScore}` : undefined;
}
function matchStatus(fixture: Fixture, results: Map<string, PublicMatchResult>): DisplayStatus {
  if (
    fixture.status !== 'live' &&
    !scoreFor(fixture, results) &&
    fixture.scheduledAt &&
    Date.parse(fixture.scheduledAt) < Date.now()
  ) {
    return 'awaiting';
  }
  return fixture.status;
}
function isFeatureEligible(fixture: Fixture, results: Map<string, PublicMatchResult> | undefined) {
  if (!results) return false;
  const state = matchStatus(fixture, results);
  return state === 'live' || state === 'scheduled';
}
function formatDate(
  value: string | null,
  locale: string,
  t: ReturnType<typeof useTranslation>['t'],
) {
  return value
    ? new Intl.DateTimeFormat(locale, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(new Date(value))
    : t('home.dashboard.timeTbd');
}
function bySchedule(a: Fixture, b: Fixture) {
  return (a.scheduledAt ?? '9999').localeCompare(b.scheduledAt ?? '9999');
}
function byBroadcastPriority(a: Fixture, b: Fixture) {
  const rank: Record<Fixture['status'], number> = {
    live: 0,
    scheduled: 1,
    completed: 2,
    postponed: 3,
    cancelled: 4,
  };
  return rank[a.status] - rank[b.status] || bySchedule(a, b);
}
function LiveMatchesSkeleton() {
  return (
    <div className="live-matches">
      <Skeleton className="live-matches__skeleton" />
      <Skeleton className="live-matches__skeleton" />
    </div>
  );
}
