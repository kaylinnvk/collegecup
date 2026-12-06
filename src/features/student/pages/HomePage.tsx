import { useMutation, useQuery } from '@tanstack/react-query';
import { animate, useReducedMotion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Building2,
  CalendarDays,
  ChevronDown,
  LayoutDashboard,
  ListVideo,
  Medal,
  MapPin,
  Moon,
  Play,
  Radio,
  LogOut,
  Sun,
  Trophy,
  UserRound,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CollegeEmblem, CollegeLogo } from '@/components/shared';
import { ProfileAvatar } from '@/components/shared/ProfileAvatar';
import { ImagePlaceholder, PhotoGallery, type PhotoItem } from '@/components/motion/interactions';
import { useAccount } from '@/app/useAccount';
import { collegePointFeed, type CollegePointFeedItem } from '@/features/championship';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { StandingsTable, type MatchTeam } from '@/components/shared';
import {
  Button,
  ButtonLink,
  Dialog,
  EmptyState,
  ErrorState,
  Skeleton,
  StatusBadge,
} from '@/components/ui';
import { isMockContentMode, repositories } from '@/data/adapters';
import type { Announcement, College, Ranking } from '@/types/domain';
import type { CatalogSport, CompetitionEdition, Fixture } from '@/data/contracts/sports';
import { collegeBuildingSrc, collegeCrestSrc, sportMediaFor } from '@/data/dashboardAssets';
import { BrandBackdrop } from '../components/BrandBackdrop';
import { useSignatureEntrance } from '../components/useSignatureEntrance';
import {
  demoBroadcastEnabled,
  demoBroadcastFixture,
  demoBroadcastPoster,
  demoBroadcastVideo,
} from '../liveMatchesDemo';
import { useBroadcastPlayback } from '../components/useBroadcastPlayback';

export function LegacyHomePage() {
  return null;
  /*
  const { t, i18n } = useTranslation(['student', 'common']);
  const [openAnnouncement, setOpenAnnouncement] = useState<string | null>('welcome');
  const moments: PhotoItem[] = [
    {
      id: 'moment-1',
      title: t('student:home.moments.items.rally.title'),
      caption: t('student:home.moments.items.rally.caption'),
    },
    {
      id: 'moment-2',
      title: t('student:home.moments.items.finish.title'),
      caption: t('student:home.moments.items.finish.caption'),
    },
  ];

  return (
    <main className="student-home">
      <header className="dashboard-intro">
        <div>
          <p className="sports-kicker">{t('student:home.eyebrow')}</p>
          <h1>{t('student:home.title')}</h1>
          <p>{t('student:home.description')}</p>
        </div>
      </header>

      <section className="dashboard-section standings-feature" aria-labelledby="standings-title">
        <SectionTitle
          number="01"
          eyebrow={t('student:home.standings.eyebrow')}
          title={t('student:home.standings.title')}
          id="standings-title"
        >
          <Link className="text-link" to="/rankings">
            {t('student:home.standings.all')}
          </Link>
        </SectionTitle>
        <div className="standings-podium">
          {demoRankings.slice(0, 3).map((ranking, index) => (
            <TiltCard
              key={ranking.college.id}
              className={`podium-card podium-card--${index + 1}`}
              intensity={4}
            >
              <span className="podium-card__rank">{ranking.rank}</span>
              <CollegeEmblem college={ranking.college} size="md" />
              <div>
                <strong>{ranking.college.nameEn}</strong>
                <small>{ranking.college.nameZh}</small>
              </div>
              <AnimatedScore value={Math.round(ranking.championshipScore ?? 0)} label="PTS" />
            </TiltCard>
          ))}
        </div>
        <div className="my-college-strip">
          <span>{t('student:home.standings.yourCollege')}</span>
          <CollegeEmblem college={demoRankings[0]!.college} size="sm" />
          <strong>{demoRankings[0]!.college.nameEn}</strong>
          <span>#1</span>
          <b>86 PTS</b>
          <small>{t('student:home.standings.updated')}</small>
        </div>
      </section>

      <section className="dashboard-section live-section" aria-labelledby="live-title">
        <SectionTitle
          number="02"
          eyebrow={t('student:home.live.eyebrow')}
          title={t('student:home.live.title')}
          id="live-title"
          icon={<Radio />}
        >
          <span className="live-status">
            <i />
            {t('student:home.live.demoLive')}
          </span>
        </SectionTitle>
        <TiltCard className="live-match" intensity={3}>
          <div className="live-match__competition">
            <span>{t('student:home.live.competition')}</span>
            <strong>{t('student:home.live.division')}</strong>
            <small>{t('student:home.live.provisional')}</small>
          </div>
          <div className="live-match__team">
            <CollegeEmblem college={demoRankings[0]!.college} />
            <strong>{demoRankings[0]!.college.nameEn}</strong>
            <AnimatedScore value={48} label="" />
          </div>
          <div className="live-match__clock">
            <CircleDot />
            <strong>Q4</strong>
            <span>02:14</span>
          </div>
          <div className="live-match__team live-match__team--away">
            <AnimatedScore value={42} label="" />
            <strong>{demoRankings[1]!.college.nameEn}</strong>
            <CollegeEmblem college={demoRankings[1]!.college} />
          </div>
          <div className="live-match__footer">
            <MapPin /> {t('student:home.live.venue')}
            <span>{t('student:home.live.updated')}</span>
          </div>
        </TiltCard>
      </section>

      <section className="dashboard-section" aria-labelledby="upcoming-title">
        <SectionTitle
          number="03"
          eyebrow={t('student:home.upcoming.eyebrow')}
          title={t('student:home.upcoming.title')}
          id="upcoming-title"
        >
          <Link className="text-link" to="/events">
            {t('student:home.upcoming.all')}
          </Link>
        </SectionTitle>
        <div className="upcoming-list">
          {demoEvents.slice(0, 3).map((event, index) => (
            <Link className="upcoming-row" to={`/events/${event.id}`} key={event.id}>
              <span className="upcoming-row__date">
                <strong>
                  {new Intl.DateTimeFormat(i18n.language, { day: '2-digit' }).format(
                    new Date(event.startsAt),
                  )}
                </strong>
                <small>
                  {new Intl.DateTimeFormat(i18n.language, { month: 'short' }).format(
                    new Date(event.startsAt),
                  )}
                </small>
              </span>
              <span className="upcoming-row__sport">0{index + 1}</span>
              <span>
                <small>{t('student:home.upcoming.demoFixture')}</small>
                <strong>
                  {i18n.resolvedLanguage?.startsWith('zh') ? event.titleZh : event.titleEn}
                </strong>
              </span>
              <span className="upcoming-row__venue">
                <MapPin />
                {i18n.resolvedLanguage?.startsWith('zh') ? event.locationZh : event.locationEn}
              </span>
              <CalendarDays />
            </Link>
          ))}
        </div>
      </section>

      <section className="dashboard-section moments-section" aria-labelledby="moments-title">
        <SectionTitle
          number="04"
          eyebrow={t('student:home.moments.eyebrow')}
          title={t('student:home.moments.title')}
          id="moments-title"
        >
        </SectionTitle>
        <PhotoGallery items={moments} title={t('student:home.moments.title')} />
      </section>

      <section
        className="dashboard-section announcements-section"
        aria-labelledby="announcements-title"
      >
        <SectionTitle
          number="05"
          eyebrow={t('student:home.announcements.eyebrow')}
          title={t('student:home.announcements.title')}
          id="announcements-title"
        >
          <Bell />
        </SectionTitle>
        {['welcome', 'training', 'volunteer'].map((item, index) => {
          const open = openAnnouncement === item;
          return (
            <article className="announcement" key={item}>
              <button aria-expanded={open} onClick={() => setOpenAnnouncement(open ? null : item)}>
                <span className={`announcement__priority announcement__priority--${index}`}>
                  {index === 0
                    ? t('student:home.announcements.pinned')
                    : t('student:home.announcements.update')}
                </span>
                <span>
                  <strong>{t(`student:home.announcements.items.${item}.title`)}</strong>
                  <small>{t(`student:home.announcements.items.${item}.date`)}</small>
                </span>
                <ChevronDown className={open ? 'is-open' : ''} />
              </button>
              {open && (
                <MotionReveal>
                  <p>{t(`student:home.announcements.items.${item}.body`)}</p>
                </MotionReveal>
              )}
            </article>
          );
        })}
      </section>
    </main>
  );
}

function SectionTitle({
  number,
  eyebrow,
  title,
  id,
  icon,
  children,
}: {
  number: string;
  eyebrow: string;
  title: string;
  id: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="dashboard-section__heading">
      <div>
        <p className="sports-kicker">
          <span>{number}</span>
          {icon}
          {eyebrow}
        </p>
        <h2 id={id}>{title}</h2>
      </div>
      {children}
    </div>
  );
}

*/
}
type DashboardData = {
  rankings: Ranking[];
  matches: Fixture[];
  announcements: Awaited<ReturnType<typeof repositories.sports.listAnnouncements>>;
  competitions: CompetitionEdition[];
  sports: CatalogSport[];
};

/** Reads the shared sports contracts; it does not infer standings from match scores. */
export function HomePage() {
  const { t, i18n } = useTranslation(['student', 'common']);
  const { profile } = useAccount();
  const collegeDirectory = useQuery({
    queryKey: ['colleges', 'directory'],
    queryFn: repositories.profile.listColleges,
    refetchOnMount: 'always',
  });
  const profileCollegeId = profile.data?.collegeId ?? null;
  const college = collegeDirectory.data?.find(({ id }) => id === profileCollegeId);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    localStorage.getItem('college-cup-dashboard-theme') === 'dark' ? 'dark' : 'light',
  );
  useEffect(() => {
    localStorage.setItem('college-cup-dashboard-theme', theme);
  }, [theme]);
  const dashboard = useQuery({
    queryKey: ['student-home-dashboard'],
    queryFn: async (): Promise<DashboardData> => {
      const [rankings, matchesPage, announcements, competitionsPage, sportsPage] =
        await Promise.all([
          repositories.championship.getRankings(),
          repositories.sports.listMatches({ scope: 'public' }),
          repositories.sports.listAnnouncements(),
          repositories.sports.listCompetitions({ scope: 'public' }),
          repositories.sports.listSports({ scope: 'public' }),
        ]);
      return {
        rankings,
        matches: matchesPage.items,
        announcements,
        competitions: competitionsPage.items,
        sports: sportsPage.items,
      };
    },
  });
  const locale = i18n.resolvedLanguage?.startsWith('zh') ? 'zh-CN' : 'en-GB';
  const moments: PhotoItem[] = [
    {
      id: 'moment-1',
      title: t('home.dashboard.photoSports.badminton'),
      caption: '',
      imageSrc: '/images/photography/badminton/羽毛球2_0.jpg',
    },
    {
      id: 'moment-2',
      title: t('home.dashboard.photoSports.running'),
      caption: '',
      imageSrc: '/images/photography/illumi-run.jpg',
    },
    {
      id: 'moment-3',
      title: t('home.dashboard.photoSports.basketball'),
      caption: '',
      imageSrc: '/images/photography/basketball/lanqiu3.jpg',
    },
  ];
  return (
    <DashboardOverview
      dashboard={dashboard}
      college={college}
      profileCollegeId={profileCollegeId}
      profileLoading={profile.isPending}
      collegeDirectory={collegeDirectory}
      displayName={
        isMockContentMode &&
        profile.data?.id === 'demo-student' &&
        profile.data.displayName === 'Demo Student'
          ? t('common:roles.student')
          : profile.data?.displayName
      }
      locale={locale}
      theme={theme}
      setTheme={setTheme}
      t={t}
    />
  );
  return (
    <div className={`student-dashboard student-dashboard--${theme}`}>
      <aside className="student-dashboard__nav" aria-label={t('common:nav.primary')}>
        <Link className="student-dashboard__brand" to="/home">
          COLLEGE CUP
        </Link>
        <nav>
          <Link to="/home">{t('common:nav.home')}</Link>
          <Link to="/events">{t('common:nav.events')}</Link>
          <Link to="/rankings">{t('common:nav.rankings')}</Link>
          <Link to="/colleges">{t('common:nav.colleges')}</Link>
          <Link to="/my-impact">{t('common:nav.impact')}</Link>
        </nav>
        <Link className="student-dashboard__profile" to="/profile">
          {profile.data?.displayName ?? t('student:routes.profile')}
        </Link>
      </aside>
      <main className="student-home">
        <header className="dashboard-intro">
          <div>
            <p className="sports-kicker">{t('home.eyebrow')}</p>
            <h1>{t('home.title')}</h1>
            <p>{t('home.description')}</p>
          </div>
          <div className="dashboard-intro__tools">
            <Button
              variant="icon"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? <Moon /> : <Sun />}
            </Button>
          </div>
        </header>
        <DashboardSection
          number="01"
          eyebrow={t('home.standings.eyebrow')}
          title={t('home.standings.title')}
          id="standings-title"
          action={
            <Link className="text-link" to="/rankings">
              {t('home.standings.all')}
            </Link>
          }
        >
          <StandingsPanel dashboard={dashboard} college={college} t={t} />
        </DashboardSection>
        <DashboardSection
          number="02"
          eyebrow={t('home.live.eyebrow')}
          title={t('home.live.title')}
          id="live-title"
          icon={<Radio />}
        >
          <LivePanel dashboard={dashboard} locale={locale} t={t} />
        </DashboardSection>
        <DashboardSection
          number="03"
          eyebrow={t('home.upcoming.eyebrow')}
          title={t('home.upcoming.title')}
          id="upcoming-title"
          action={
            <Link className="text-link" to="/events">
              {t('home.upcoming.all')}
            </Link>
          }
        >
          <FixturesPanel dashboard={dashboard} locale={locale} t={t} />
        </DashboardSection>
        <DashboardSection
          number="04"
          eyebrow={t('home.moments.eyebrow')}
          title={t('home.moments.title')}
          id="moments-title"
        >
          <PhotoGallery items={moments} title={t('home.moments.title')} />
        </DashboardSection>
        <DashboardSection
          number="05"
          eyebrow={t('home.announcements.eyebrow')}
          title={t('home.announcements.title')}
          id="announcements-title"
          icon={<Trophy />}
        >
          <AnnouncementsPanel dashboard={dashboard} college={college} locale={locale} t={t} />
        </DashboardSection>
      </main>
    </div>
  );
}

function DashboardOverview({
  dashboard,
  college,
  profileCollegeId,
  profileLoading,
  collegeDirectory,
  displayName,
  locale,
  theme,
  setTheme,
  t,
}: {
  dashboard: ReturnType<typeof useQuery<DashboardData>>;
  college: College | undefined;
  profileCollegeId: string | null;
  profileLoading: boolean;
  collegeDirectory: ReturnType<typeof useQuery<College[]>>;
  displayName: string | undefined;
  locale: string;
  theme: 'light' | 'dark';
  setTheme: React.Dispatch<React.SetStateAction<'light' | 'dark'>>;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const own = college
    ? dashboard.data?.rankings.find((ranking) => ranking.college.slug === college.slug)
    : undefined;
  const broadcast = useSignatureEntrance(3800, 'college-cup:championship-broadcast:played');
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem('college-cup-sidebar-collapsed') === 'true',
  );
  const { pathname } = useLocation();
  const reducedMotion = useReducedMotion();
  const dashboardRef = useRef<HTMLDivElement>(null);
  const widthAnimation = useRef<{ stop: () => void } | null>(null);
  const labelAnimation = useRef<{ stop: () => void } | null>(null);
  const pendingExpand = useRef(false);
  const pendingCollapseCleanup = useRef(false);
  useEffect(
    () => localStorage.setItem('college-cup-sidebar-collapsed', String(collapsed)),
    [collapsed],
  );
  useLayoutEffect(() => {
    const root = dashboardRef.current;
    if (!root) return;
    const labels = root.querySelectorAll(
      '.student-dashboard__brand span, .student-dashboard__nav-label, .dashboard-account__identity, .student-dashboard__profile > svg',
    );
    if (pendingCollapseCleanup.current) {
      pendingCollapseCleanup.current = false;
      root.style.removeProperty('--sidebar-width');
      labels.forEach((label) => ((label as HTMLElement).style.opacity = ''));
    }
    if (pendingExpand.current) {
      pendingExpand.current = false;
      root.style.setProperty('--sidebar-width', '78px');
      labels.forEach((label) => ((label as HTMLElement).style.opacity = '0'));
      labelAnimation.current = animate(0, 1, {
        duration: 0.22,
        delay: 0.16,
        onUpdate: (value) =>
          labels.forEach((label) => ((label as HTMLElement).style.opacity = String(value))),
      });
      widthAnimation.current = animate(78, 252, {
        duration: 0.42,
        ease: [0.22, 1, 0.36, 1],
        onUpdate: (value) => root.style.setProperty('--sidebar-width', `${value}px`),
        onComplete: () => {
          root.style.removeProperty('--sidebar-width');
          labels.forEach((label) => ((label as HTMLElement).style.opacity = ''));
          widthAnimation.current = null;
          labelAnimation.current = null;
        },
      });
    }
  }, [collapsed]);
  useEffect(
    () => () => {
      widthAnimation.current?.stop();
      labelAnimation.current?.stop();
    },
    [],
  );

  const toggleSidebar = () => {
    if (widthAnimation.current) return;
    const root = dashboardRef.current;
    if (window.matchMedia('(max-width: 800px)').matches) return;
    if (!root || reducedMotion) {
      setCollapsed((value) => !value);
      return;
    }
    if (collapsed) {
      pendingExpand.current = true;
      setCollapsed(false);
      return;
    }
    const labels = root.querySelectorAll(
      '.student-dashboard__brand span, .student-dashboard__nav-label, .dashboard-account__identity, .student-dashboard__profile > svg',
    );
    labelAnimation.current = animate(1, 0, {
      duration: 0.12,
      onUpdate: (value) =>
        labels.forEach((label) => ((label as HTMLElement).style.opacity = String(value))),
    });
    widthAnimation.current = animate(252, 78, {
      duration: 0.42,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (value) => root.style.setProperty('--sidebar-width', `${value}px`),
      onComplete: () => {
        pendingCollapseCleanup.current = true;
        widthAnimation.current = null;
        labelAnimation.current = null;
        setCollapsed(true);
      },
    });
  };
  const navigation = [
    { to: '/home', label: t('student:home.dashboardNav.overview'), Icon: LayoutDashboard },
    { to: '/home/matches', label: t('student:home.dashboardNav.fixtures'), Icon: ListVideo },
    { to: '/home/standings', label: t('student:home.dashboardNav.standings'), Icon: Medal },
    { to: '/home/announcements', label: t('student:home.dashboardNav.announcements'), Icon: Bell },
  ];
  const isOverview = pathname === '/home';
  const updatesTitle = college
    ? t('student:home.dashboard.collegeUpdates', {
        college: locale.startsWith('zh') ? college.nameZh : college.nameEn,
      })
    : t('student:home.dashboard.updates');
  const activeNavigation =
    navigation.find(
      ({ to }) => pathname === to || (to !== '/home' && pathname.startsWith(`${to}/`)),
    ) ?? navigation[0]!;
  return (
    <div
      ref={dashboardRef}
      className={`student-dashboard student-dashboard--${theme}${collapsed ? ' student-dashboard--collapsed' : ''}${broadcast.isPlaying ? ' student-dashboard--broadcasting' : ''}`}
    >
      {broadcast.isPlaying && own && college && (
        <div className="championship-broadcast" aria-hidden="true">
          <img
            className="championship-broadcast__photo"
            src={collegeBuildingSrc(college.slug)}
            alt=""
            onError={broadcast.finish}
          />
          <span className="championship-broadcast__panels" />
          <div className="championship-broadcast__identity">
            <CollegeEmblem college={college} size="lg" />
            <strong>{college.nameEn}</strong>
            <span>{college.nameZh}</span>
            <div>
              <b>{own.rank === null ? '—' : own.rank}</b>
              <b>{own.championshipScore ?? '—'}</b>
            </div>
          </div>
        </div>
      )}
      <aside
        id="student-dashboard-sidebar"
        className="student-dashboard__nav"
        aria-label={t('common:nav.primary')}
      >
        <BrandBackdrop variant="watermark" guardian="phoenix" intensity="low" />
        <div className="student-dashboard__brand-row">
          <Link
            className="student-dashboard__brand"
            to="/"
            title="College Cup"
            aria-label="College Cup"
          >
            <img src="/images/logo/icon.png" alt="" />
            <span>
              <strong>COLLEGE CUP</strong>
              <small>书院杯</small>
            </span>
          </Link>
        </div>
        <nav id="student-dashboard-nav">
          {navigation.map(({ to, label, Icon }) => {
            const isActive = pathname === to || (to !== '/home' && pathname.startsWith(`${to}/`));
            const content = (
              <>
                <Icon aria-hidden="true" />
                <span className="student-dashboard__nav-label">{label}</span>
              </>
            );
            return isActive ? (
              <button
                key={to}
                className="student-dashboard__tab is-active"
                type="button"
                onClick={toggleSidebar}
                aria-current="page"
                aria-expanded={!collapsed}
                aria-controls="student-dashboard-sidebar"
                aria-label={`${label} · ${collapsed ? t('student:home.dashboard.expandSidebar') : t('student:home.dashboard.collapseSidebar')}`}
                title={`${label} · ${collapsed ? t('student:home.dashboard.expandSidebar') : t('student:home.dashboard.collapseSidebar')}`}
              >
                {content}
              </button>
            ) : (
              <Link key={to} to={to} aria-label={label} title={label}>
                {content}
              </Link>
            );
          })}
          <Link className="student-dashboard__mobile-profile" to="/profile">
            <UserRound />{' '}
            <span className="student-dashboard__nav-label">{t('student:routes.profile')}</span>
          </Link>
        </nav>
        <DashboardAccountProfile
          displayName={displayName}
          college={college}
          locale={locale}
          t={t}
        />
      </aside>
      <main className="dashboard-overview">
        <header className="dashboard-topbar">
          <div>
            <h1>{activeNavigation.label}</h1>
          </div>
          <div>
            <LanguageSwitcher />
            <Button
              variant="icon"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label={
                theme === 'light'
                  ? t('student:home.dashboard.darkMode')
                  : t('student:home.dashboard.lightMode')
              }
            >
              {theme === 'light' ? <Moon /> : <Sun />}
            </Button>
          </div>
        </header>
        {!isOverview ? (
          <Outlet
            context={{ dashboard, college, locale, theme, t } satisfies DashboardOutletContext}
          />
        ) : (
          <div className="dashboard-grid">
            <article className="dashboard-card dashboard-college-card">
              {college ? (
                <>
                  <BrandBackdrop
                    variant="banner"
                    guardian="dragon"
                    intensity="medium"
                    watermark="书院杯"
                  />
                  <img
                    className="dashboard-college-card__building"
                    src={collegeBuildingSrc(college.slug)}
                    alt=""
                  />
                  <CollegeEmblem college={college} size="lg" />
                  <div className="dashboard-college-card__content">
                    <h2>{college.nameEn}</h2>
                    <span className="dashboard-college-card__chinese">{college.nameZh}</span>
                  </div>
                  <div className="dashboard-college-card__record">
                    <div>
                      <span>{t('student:home.dashboard.currentRank')}</span>
                      <strong>{own?.rank == null ? '—' : String(own.rank).padStart(2, '0')}</strong>
                      <small>
                        {dashboard.data?.rankings.length ?? '—'}{' '}
                        {t('student:home.dashboard.collegesCount')}
                      </small>
                    </div>
                    <div>
                      <span>{t('student:home.dashboard.championshipPoints')}</span>
                      <strong>{own?.championshipScore ?? '—'}</strong>
                    </div>
                  </div>
                </>
              ) : profileLoading || (profileCollegeId !== null && collegeDirectory.isPending) ? (
                <Skeleton className="dashboard-college-card__loading" />
              ) : profileCollegeId === null ? (
                <div className="dashboard-college-card__content">
                  <h2>{t('student:home.dashboard.noAffiliation')}</h2>
                  <ButtonLink variant="accent" to="/profile">
                    {t('student:home.dashboard.completeProfile')}
                  </ButtonLink>
                </div>
              ) : (
                <div className="dashboard-college-card__content">
                  <p>{t('student:account.errors.INTERNAL_ERROR')}</p>
                  <Button
                    variant="accent"
                    onClick={() => void collegeDirectory.refetch()}
                    loading={collegeDirectory.isFetching}
                  >
                    {t('common:actions.retry')}
                  </Button>
                </div>
              )}
            </article>
            <section
              className="dashboard-card dashboard-live"
              aria-labelledby="dashboard-live-title"
            >
              <header>
                <div>
                  <h2 id="dashboard-live-title">{t('student:home.dashboard.arenaTitle')}</h2>
                </div>
              </header>
              <LivePanel dashboard={dashboard} locale={locale} t={t} />
            </section>
            <section
              className="dashboard-card dashboard-standings"
              aria-labelledby="dashboard-standings-title"
            >
              <header>
                <h2 id="dashboard-standings-title">{t('student:home.standings.title')}</h2>
                <ButtonLink variant="header-action" to="/home/standings">
                  {t('student:home.standings.all')}
                </ButtonLink>
              </header>
              <StandingsPanel
                dashboard={dashboard}
                college={college}
                locale={locale}
                t={t}
                compact
              />
            </section>
            <section
              className="dashboard-card dashboard-fixtures"
              aria-labelledby="dashboard-fixtures-title"
            >
              <header>
                <h2 id="dashboard-fixtures-title">{t('student:home.dashboard.upcomingMatches')}</h2>
                <ButtonLink variant="header-action" to="/home/matches">
                  {t('student:home.upcoming.all')}
                </ButtonLink>
              </header>
              <FixturesPanel dashboard={dashboard} locale={locale} t={t} />
            </section>
            <section
              className="dashboard-card dashboard-announcements"
              aria-labelledby="dashboard-announcements-title"
            >
              <header>
                <h2 id="dashboard-announcements-title">{updatesTitle}</h2>
                <ButtonLink variant="header-action" to="/home/announcements">
                  {t('student:home.dashboard.viewAll')}
                </ButtonLink>
              </header>
              <AnnouncementsPanel
                dashboard={dashboard}
                college={college}
                locale={locale}
                theme={theme}
                t={t}
              />
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

type DashboardOutletContext = {
  dashboard: ReturnType<typeof useQuery<DashboardData>>;
  college: College | undefined;
  locale: string;
  theme: 'light' | 'dark';
  t: ReturnType<typeof useTranslation>['t'];
};

/** `/home/standings`: the full table beside the college's points and ranking history. */
export function DashboardStandingsPage() {
  const { dashboard, college, locale, t } = useOutletContext<DashboardOutletContext>();
  if (dashboard.isPending) return <DashboardSkeleton />;
  if (dashboard.isError || !dashboard.data)
    return <DashboardError retry={() => void dashboard.refetch()} t={t} />;
  const rankings = dashboard.data.rankings;
  const own = college
    ? rankings.find((ranking) => ranking.college.slug === college.slug)
    : undefined;
  return (
    <div className="dashboard-grid dashboard-grid--standings">
      {own && college && (
        <PointsFeed rankings={rankings} own={own} college={college} locale={locale} t={t} />
      )}
      <section
        className={`dashboard-card dashboard-standings dashboard-standings-table${own ? '' : ' dashboard-standings-table--wide'}`}
        aria-labelledby="dashboard-standings-table-title"
      >
        <header>
          <h2 id="dashboard-standings-table-title">{t('student:home.standings.title')}</h2>
        </header>
        <StandingsPanel dashboard={dashboard} college={college} locale={locale} t={t} compact />
      </section>
    </div>
  );
}

/** `/home/announcements`: every notice for the student's college and the university. */
export function DashboardAnnouncementsPage() {
  const { dashboard, college, locale, theme, t } = useOutletContext<DashboardOutletContext>();
  return (
    <section
      className="dashboard-card dashboard-announcements dashboard-announcements--page"
      aria-label={t('student:home.dashboardNav.announcements')}
    >
      <AnnouncementsPanel
        dashboard={dashboard}
        college={college}
        locale={locale}
        theme={theme}
        t={t}
        showAll
      />
    </section>
  );
}

function PointsFeed({
  rankings,
  own,
  college,
  locale,
  t,
}: {
  rankings: Ranking[];
  own: Ranking;
  college: College;
  locale: string;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const feed = collegePointFeed(rankings, college.slug);
  const zh = locale.startsWith('zh');
  const collegeOf = (slug: string) =>
    slug === college.slug
      ? college
      : rankings.find((ranking) => ranking.college.slug === slug)?.college;
  const name = (slug: string) => {
    const college = collegeOf(slug);
    return college ? (zh ? college.nameZh : college.nameEn) : slug;
  };
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const signed = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  });
  const current = own.championshipScore;
  return (
    <section className="dashboard-points-feed" aria-labelledby="dashboard-points-feed-title">
      <h2 id="dashboard-points-feed-title">{t('student:home.pointsFeed.title')}</h2>
      <div className="scoreboard">
        <div className="score-row score-row--static score-row--own">
          <strong>#{own.rank ?? '—'}</strong>
          <CollegeEmblem college={college} size="sm" decorative />
          <span>
            {zh ? college.nameZh : college.nameEn}
            <small>{zh ? college.nameEn : college.nameZh}</small>
          </span>
          <span className="score-row__value">
            <b>{current === null ? '—' : number.format(current)}</b>
            {feed.start && current !== null && (
              <small>
                {t('student:home.pointsFeed.sinceChange', {
                  value: signed.format(Math.round((current - feed.start.points) * 10) / 10),
                  date: formatFeedDay(feed.start.at, locale),
                })}
              </small>
            )}
          </span>
        </div>
        {feed.items.length ? (
          <ol className="dashboard-points-list">
            {feed.items.map((item) => (
              <PointFeedRow
                key={item.update.id}
                item={item}
                college={collegeOf(item.update.collegeSlug)}
                ownName={zh ? college.nameZh : college.nameEn}
                name={name}
                locale={locale}
                number={number}
                signed={signed}
                t={t}
              />
            ))}
          </ol>
        ) : (
          <p className="dashboard-points-empty">{t('student:home.pointsFeed.empty')}</p>
        )}
      </div>
    </section>
  );
}

function PointFeedRow({
  item,
  college,
  ownName,
  name,
  locale,
  number,
  signed,
  t,
}: {
  item: CollegePointFeedItem;
  college: Ranking['college'] | undefined;
  ownName: string;
  name: (slug: string) => string;
  locale: string;
  number: Intl.NumberFormat;
  signed: Intl.NumberFormat;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const { update } = item;
  const reason = t(`student:home.pointsFeed.reasons.${update.reason}`);
  const list = new Intl.ListFormat(locale, { type: 'conjunction' });
  const isOwn = item.kind === 'own';
  const detail = isOwn
    ? item.passed.length > 0
      ? t('student:home.pointsFeed.passed', { colleges: list.format(item.passed.map(name)) })
      : null
    : `${reason} · ${t('student:home.pointsFeed.points', { value: signed.format(update.points) })}`;
  return (
    <li className={`score-row score-row--static dashboard-points-row--${item.kind}`}>
      <span className="dashboard-points-row__rank">
        <strong>#{item.rankAfter}</strong>
        <RankChange before={item.rankBefore} after={item.rankAfter} t={t} />
      </span>
      {college ? <CollegeEmblem college={college} size="sm" decorative /> : <span />}
      <span>
        {isOwn
          ? reason
          : t('student:home.pointsFeed.overtaken', {
              college: name(update.collegeSlug),
              own: ownName,
            })}
        <small>
          <time dateTime={update.awardedAt}>{formatFeedDay(update.awardedAt, locale)}</time>
          {detail && ` · ${detail}`}
        </small>
      </span>
      {isOwn ? (
        <span className="score-row__value">
          <b className={update.points < 0 ? 'is-negative' : undefined}>
            {signed.format(update.points)}
          </b>
          <small>
            {number.format(item.pointsBefore)} → {number.format(item.pointsAfter)}
          </small>
        </span>
      ) : (
        <span />
      )}
    </li>
  );
}

/** Rank movement; the arrow is visual and the sentence is for screen readers. */
function RankChange({
  before,
  after,
  t,
}: {
  before: number;
  after: number;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const direction = after < before ? 'up' : after > before ? 'down' : 'same';
  const label =
    direction === 'same'
      ? t('student:home.pointsFeed.rankSame', { rank: after })
      : t(`student:home.pointsFeed.rank${direction === 'up' ? 'Up' : 'Down'}`, {
          from: before,
          to: after,
        });
  return (
    <span className={`dashboard-rank-change dashboard-rank-change--${direction}`}>
      {direction === 'up' && <ArrowUp aria-hidden="true" />}
      {direction === 'down' && <ArrowDown aria-hidden="true" />}
      {direction !== 'same' && <span aria-hidden="true">#{before}</span>}
      <span className="sr-only">{label}</span>
    </span>
  );
}

function DashboardAccountProfile({
  displayName,
  college,
  locale,
  t,
}: {
  displayName: string | undefined;
  college: College | undefined;
  locale: string;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const signOut = useMutation({
    mutationFn: repositories.auth.signOut,
    onSuccess: () => void navigate('/', { replace: true }),
  });

  useEffect(() => {
    const closeOutside = (event: MouseEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('mousedown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('mousedown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, []);

  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLAnchorElement>('a')?.focus();
  }, [open]);

  return (
    <div className="dashboard-account" ref={container}>
      {open && (
        <div
          className="dashboard-account__menu"
          ref={menu}
          role="menu"
          aria-label={t('student:routes.profile')}
        >
          <Link role="menuitem" to="/profile" onClick={() => setOpen(false)}>
            <UserRound aria-hidden="true" /> {t('student:routes.profile')}
          </Link>
          <Link
            role="menuitem"
            to={college ? `/colleges/${college.slug}` : '/colleges'}
            onClick={() => setOpen(false)}
          >
            <Building2 aria-hidden="true" /> {t('student:home.dashboardNav.college')}
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={() => signOut.mutate()}
            disabled={signOut.isPending}
          >
            <LogOut aria-hidden="true" /> {t('student:account.signOut')}
          </button>
        </div>
      )}
      <button
        className="student-dashboard__profile"
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((value) => !value)}
      >
        <ProfileAvatar collegeSlug={college?.slug} />
        <span className="dashboard-account__identity">
          <strong>{displayName ?? t('student:routes.profile')}</strong>
          <small>
            {college
              ? locale.startsWith('zh')
                ? college.nameZh
                : college.nameEn
              : t('student:home.dashboard.noAffiliation')}
          </small>
        </span>
        <ChevronDown aria-hidden="true" />
      </button>
    </div>
  );
}

function StandingsPanel({
  dashboard,
  college,
  locale,
  t,
  compact = false,
}: {
  dashboard: ReturnType<typeof useQuery<DashboardData>>;
  college: College | undefined;
  locale?: string;
  t: ReturnType<typeof useTranslation>['t'];
  compact?: boolean;
}) {
  if (dashboard.isPending) return <DashboardSkeleton />;
  if (dashboard.isError || !dashboard.data)
    return <DashboardError retry={() => void dashboard.refetch()} t={t} />;
  const own = college
    ? dashboard.data.rankings.find((ranking) => ranking.college.slug === college.slug)
    : undefined;
  if (compact) {
    const maximum = Math.max(
      1,
      ...dashboard.data.rankings.map((ranking) => ranking.championshipScore ?? 0),
    );
    return (
      <ol className="dashboard-standing-rows">
        {dashboard.data.rankings.map((ranking) => (
          <li
            key={ranking.college.id}
            className={ranking.college.slug === college?.slug ? 'is-own' : ''}
          >
            <span>{ranking.rank ?? '—'}</span>
            <img src={collegeCrestSrc(ranking.college.slug)} alt="" />
            <strong>
              {locale?.startsWith('zh') ? ranking.college.nameZh : ranking.college.nameEn}
            </strong>
            <span className="dashboard-standing-rows__bar" aria-hidden="true">
              <i
                style={{
                  width: `${Math.max(0, ((ranking.championshipScore ?? 0) / maximum) * 100)}%`,
                }}
              />
            </span>
            <b>{ranking.championshipScore ?? '—'}</b>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <div className="home-standings">
      <StandingsTable rankings={dashboard.data.rankings} />
      {own && college ? (
        <div className="my-college-strip">
          <span>{t('home.standings.yourCollege')}</span>
          <CollegeEmblem college={college} size="sm" />
          <strong>{college.nameEn}</strong>
          <b>
            #{own.rank ?? '—'} · {own.championshipScore ?? '—'} PTS
          </b>
        </div>
      ) : !college ? (
        <p className="dashboard-note">{t('home.dashboard.noAffiliation')}</p>
      ) : null}
    </div>
  );
}

function LivePanel({
  dashboard,
  locale,
  t,
}: {
  dashboard: ReturnType<typeof useQuery<DashboardData>>;
  locale: string;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const showBroadcast = isMockContentMode && demoBroadcastEnabled;
  if (showBroadcast) return <FeaturedBroadcast locale={locale} t={t} />;
  if (dashboard.isPending) return <DashboardSkeleton />;
  if (dashboard.isError || !dashboard.data)
    return <DashboardError retry={() => void dashboard.refetch()} t={t} />;
  const live = dashboard.data.matches.filter((match) => match.status === 'live');
  if (!live.length) {
    const next = dashboard.data.matches
      .filter((match) => match.status === 'scheduled' && match.scheduledAt)
      .sort((a, b) => (a.scheduledAt ?? '').localeCompare(b.scheduledAt ?? ''))[0];
    if (next)
      return (
        <article className="arena-upcoming">
          <ArenaBackdrop match={next} data={dashboard.data} t={t} />
          <div className="arena-upcoming__content">
            <FeaturedMatch match={next} data={dashboard.data} locale={locale} t={t} />
            <ArenaActions live={false} t={t} />
          </div>
        </article>
      );
    return (
      <EmptyState
        title={t('home.dashboard.noLiveTitle')}
        action={
          <Link className="text-link" to="/events">
            {t('home.upcoming.all')}
          </Link>
        }
        icon={null}
      />
    );
  }
  return (
    <div className="home-live-grid">
      {live.map((match) => (
        <LiveMatch key={match.id} match={match} data={dashboard.data} locale={locale} t={t} />
      ))}
    </div>
  );
}

function FeaturedBroadcast({
  locale,
  t,
}: {
  locale: string;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const videoRef = useBroadcastPlayback(true);
  const fixture = demoBroadcastFixture;
  return (
    <article className="arena-upcoming arena-upcoming--live arena-upcoming--broadcast">
      <video
        ref={videoRef}
        className="arena-upcoming__video"
        src={demoBroadcastVideo}
        poster={demoBroadcastPoster}
        muted
        playsInline
        loop
        preload="metadata"
        aria-hidden="true"
      />
      <div className="arena-upcoming__gradient" aria-hidden="true" />
      <div className="arena-upcoming__content">
        <StatusBadge tone="live">{t('home.dashboard.live')}</StatusBadge>
        <div className="dashboard-featured-match">
          <div className="dashboard-featured-match__sport">
            <strong>{locale.startsWith('zh') ? '女子篮球' : "Women's Basketball"}</strong>
          </div>
          <div className="dashboard-featured-match__teams">
            {[fixture.homeCollege, fixture.awayCollege].map((college, index) => (
              <div
                className="dashboard-featured-match__team"
                key={college.id}
                style={{ gridColumn: index === 0 ? 1 : 3 }}
              >
                {isCollegeSlug(college.slug) && (
                  <CollegeLogo
                    college={{ slug: college.slug, nameEn: college.name.en }}
                    className="dashboard-featured-match__logo"
                  />
                )}
                <strong>{locale.startsWith('zh') ? college.name.zh : college.name.en}</strong>
              </div>
            ))}
            <b className="dashboard-featured-match__score">VS</b>
          </div>
        </div>
        <div className="arena-upcoming__actions">
          <ButtonLink variant="accent" to={`/home/matches?broadcast=${fixture.id}`}>
            <Play aria-hidden="true" />
            {t('home.dashboard.watchLivestream')}
          </ButtonLink>
          <Link className="arena-upcoming__schedule" to="/home/matches">
            {t('home.upcoming.all')}
          </Link>
        </div>
      </div>
    </article>
  );
}

function LiveMatch({
  match,
  data,
  locale,
  t,
}: {
  match: Fixture;
  data: DashboardData;
  locale: string;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  return (
    <article className="arena-upcoming arena-upcoming--live">
      <ArenaBackdrop match={match} data={data} t={t} />
      <div className="arena-upcoming__content">
        <FeaturedMatch match={match} data={data} locale={locale} t={t} />
        <ArenaActions live t={t} />
        <Link className="arena-upcoming__details" to={`/matches/${match.id}`}>
          {t('home.dashboard.matchDetails')}
        </Link>
      </div>
    </article>
  );
}

function FeaturedMatch({
  match,
  data,
  locale,
  t,
}: {
  match: Fixture;
  data: DashboardData;
  locale: string;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const presentation = matchPresentation(match, data, locale, t);
  return (
    <div className="dashboard-featured-match">
      <div className="dashboard-featured-match__sport">
        <strong>{presentation.sport}</strong>
        {presentation.competition && (
          <span>
            <span aria-hidden="true">·</span> {presentation.competition}
          </span>
        )}
      </div>
      <div className="dashboard-featured-match__teams">
        <div className="dashboard-featured-match__team">
          {presentation.home.logoSrc && (
            <span
              className="dashboard-featured-match__crest"
              data-college={match.homeCollege?.slug}
            >
              <img src={presentation.home.logoSrc} alt="" />
            </span>
          )}
          <strong>{presentation.home.name}</strong>
        </div>
        <b
          className="dashboard-featured-match__score"
          aria-label={match.status === 'live' ? t('home.dashboard.scoreUnavailable') : undefined}
        >
          {match.status === 'live' ? '—' : 'VS'}
        </b>
        <div className="dashboard-featured-match__team">
          {presentation.away.logoSrc && (
            <span
              className="dashboard-featured-match__crest"
              data-college={match.awayCollege?.slug}
            >
              <img src={presentation.away.logoSrc} alt="" />
            </span>
          )}
          <strong>{presentation.away.name}</strong>
        </div>
      </div>
      {match.status === 'live' && (
        <span className="dashboard-featured-match__score-note">
          {t('home.dashboard.scoreUnavailable')}
        </span>
      )}
      <div className="dashboard-featured-match__details">
        <span>
          <CalendarDays aria-hidden="true" />
          <time dateTime={match.scheduledAt ?? undefined}>{presentation.detail}</time>
        </span>
        <i aria-hidden="true" />
        <span>
          <MapPin aria-hidden="true" />
          {presentation.venue ?? t('home.dashboard.venueTbd')}
        </span>
      </div>
    </div>
  );
}

function ArenaActions({ live, t }: { live: boolean; t: ReturnType<typeof useTranslation>['t'] }) {
  return (
    <div className="arena-upcoming__actions">
      <Button
        variant="accent"
        className="arena-upcoming__watch"
        disabled
        aria-label={`${t('home.dashboard.watchLivestream')} — ${t(live ? 'home.dashboard.streamUnavailable' : 'home.dashboard.streamNotStarted')}`}
        title={t(live ? 'home.dashboard.streamUnavailable' : 'home.dashboard.streamNotStarted')}
      >
        <Play aria-hidden="true" />
        {t('home.dashboard.watchLivestream')}
      </Button>
      <Link className="button button--on-dark" to="/events">
        {t('home.upcoming.all')}
      </Link>
    </div>
  );
}

function FixturesPanel({
  dashboard,
  locale,
  t,
}: {
  dashboard: ReturnType<typeof useQuery<DashboardData>>;
  locale: string;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  if (dashboard.isPending) return <DashboardSkeleton />;
  if (dashboard.isError || !dashboard.data)
    return <DashboardError retry={() => void dashboard.refetch()} t={t} />;
  const fixtures = dashboard.data.matches
    .filter((match) => match.status === 'scheduled' && match.scheduledAt)
    .sort((a, b) => (a.scheduledAt ?? '').localeCompare(b.scheduledAt ?? ''))
    .slice(0, 4);
  if (!fixtures.length)
    return <EmptyState title={t('home.dashboard.noFixturesTitle')} icon={null} />;
  const groups: { key: string; label: string; matches: Fixture[] }[] = [];
  for (const match of fixtures) {
    const key = formatScheduleDateKey(match.scheduledAt!);
    const last = groups.at(-1);
    if (last?.key === key) last.matches.push(match);
    else
      groups.push({ key, label: formatScheduleDay(match.scheduledAt!, locale), matches: [match] });
  }
  return (
    <div className="home-fixture-list">
      {groups.map((group) => (
        <section className="home-fixture-group" key={group.key}>
          <h3>{group.label}</h3>
          {group.matches.map((match) => {
            const presentation = matchPresentation(match, dashboard.data, locale, t);
            return (
              <Link key={match.id} to={`/matches/${match.id}`} className="home-fixture-row">
                <span className="home-fixture-row__meta">
                  <time dateTime={match.scheduledAt!}>
                    {formatScheduleTime(match.scheduledAt!, locale)}
                  </time>
                  <span className="home-fixture-row__sport">
                    <strong>{presentation.sport}</strong>
                    {presentation.venue && <small>{presentation.venue}</small>}
                  </span>
                </span>
                <span className="home-fixture-row__matchup">
                  <span className="home-fixture-row__team">
                    {isCollegeSlug(match.homeCollege.slug) && (
                      <CollegeEmblem
                        college={{
                          slug: match.homeCollege.slug,
                          nameEn: match.homeCollege.name.en,
                        }}
                        appearance="plain"
                        decorative
                      />
                    )}
                    <strong>{presentation.home.name}</strong>
                  </span>
                  <b>VS</b>
                  <span className="home-fixture-row__team">
                    {isCollegeSlug(match.awayCollege.slug) && (
                      <CollegeEmblem
                        college={{
                          slug: match.awayCollege.slug,
                          nameEn: match.awayCollege.name.en,
                        }}
                        appearance="plain"
                        decorative
                      />
                    )}
                    <strong>{presentation.away.name}</strong>
                  </span>
                </span>
              </Link>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function AnnouncementsPanel({
  dashboard,
  college,
  locale,
  theme,
  t,
  showAll = false,
}: {
  dashboard: ReturnType<typeof useQuery<DashboardData>>;
  college: College | undefined;
  locale: string;
  theme?: 'light' | 'dark';
  t: ReturnType<typeof useTranslation>['t'];
  showAll?: boolean;
}) {
  const [selected, setSelected] = useState<Announcement | null>(null);
  const closeDialog = useCallback(() => setSelected(null), []);
  if (dashboard.isPending) return <DashboardSkeleton />;
  if (dashboard.isError || !dashboard.data)
    return <DashboardError retry={() => void dashboard.refetch()} t={t} />;
  const announcements = dashboard.data.announcements
    .filter(
      (item) =>
        item.status === 'published' &&
        !(isMockContentMode && item.id === 'demo-announcement-1') &&
        (item.audience === 'university' || item.collegeSlug === college?.slug),
    )
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
  if (!announcements.length)
    return (
      <EmptyState
        title={t('home.dashboard.noAnnouncementsTitle')}
        description={college ? undefined : t('home.dashboard.noAffiliation')}
        icon={null}
      />
    );
  const publisher = (item: Announcement) =>
    item.audience === 'university'
      ? t('home.dashboard.university')
      : college
        ? locale.startsWith('zh')
          ? college.nameZh
          : college.nameEn
        : t('home.dashboard.university');
  return (
    <>
      <div className="home-announcements">
        {(showAll ? announcements : announcements.slice(0, 3)).map((item) => (
          <button
            className="dashboard-announcement-row"
            key={item.id}
            type="button"
            onClick={() => setSelected(item)}
          >
            <strong>{locale.startsWith('zh') ? item.titleZh : item.titleEn}</strong>
            <span>
              <small>{publisher(item)}</small>
              {item.publishedAt && (
                <time dateTime={item.publishedAt}>
                  {formatAnnouncementDate(item.publishedAt, locale, false)}
                </time>
              )}
            </span>
          </button>
        ))}
      </div>
      <Dialog
        open={selected !== null}
        title={selected ? (locale.startsWith('zh') ? selected.titleZh : selected.titleEn) : ''}
        onClose={closeDialog}
        closeLabel={t('common:actions.close')}
        className={
          theme === 'dark' ? 'announcement-dialog announcement-dialog--dark' : 'announcement-dialog'
        }
      >
        {selected && (
          <article>
            <div className="announcement-dialog__meta">
              <span>{publisher(selected)}</span>
              {selected.publishedAt && (
                <time dateTime={selected.publishedAt}>
                  {formatAnnouncementDate(selected.publishedAt, locale, true)}
                </time>
              )}
            </div>
            <div className="announcement-dialog__body">
              {locale.startsWith('zh') ? selected.bodyZh : selected.bodyEn}
            </div>
          </article>
        )}
      </Dialog>
    </>
  );
}

/* legacy demo-only presentation retained for reference during the contract migration
function matchPresentation(match: Match, data: DashboardData, locale: string, t: ReturnType<typeof useTranslation>['t']) {
  const colleges = new Map(data.rankings.map((ranking) => [ranking.college.slug, ranking.college]));
  const result = data.results.get(match.id);
  const competition = data.competitions.find((item) => item.id === match.competitionId);
  const sport = data.sports.find((item) => item.id === match.sportId);
  return { title: localized(competition, locale, t('home.dashboard.fixture')), home: matchTeam(colleges.get(match.homeCollegeSlug ?? ''), t), away: matchTeam(colleges.get(match.awayCollegeSlug ?? ''), t), score: result && result.homeScore !== null && result.awayScore !== null ? `${result.homeScore} – ${result.awayScore}` : undefined, detail: match.scheduledAt ? formatDate(match.scheduledAt, locale) : t('home.dashboard.timeTbd'), competition: localized(competition, locale, t('home.dashboard.fixture')), sport: localized(sport, locale, t('home.dashboard.sportTbd')), venue: locale.startsWith('zh') ? match.venueZh ?? undefined : match.venueEn ?? undefined };
}
function matchTeam(college: College | undefined, t: ReturnType<typeof useTranslation>['t']): MatchTeam { return college ? { name: college.nameEn, logoSrc: `/images/colleges/${college.slug === 'duan-family' ? 'duan' : college.slug}.png`, logoAlt: `${college.nameEn} college badge` } : { name: t('home.dashboard.teamTbd') }; }
function localized(item: { titleEn: string; titleZh: string } | { nameEn: string; nameZh: string } | undefined, locale: string, fallback: string) { if (!item) return fallback; return locale.startsWith('zh') ? ('titleZh' in item ? item.titleZh : item.nameZh) : ('titleEn' in item ? item.titleEn : item.nameEn); }
function formatDate(value: string | null, locale: string) { return value ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '—'; }
function DashboardSkeleton() { return <div className="dashboard-skeleton"><Skeleton /><Skeleton /><Skeleton /></div>; }
function DashboardError({ retry, t }: { retry: () => void; t: ReturnType<typeof useTranslation>['t'] }) { return <ErrorState title={t('account.errors.INTERNAL_ERROR')} description={t('home.dashboard.loadError')} action={
  <Button variant="secondary" onClick={retry}>{t('common:actions.retry')}</Button>
} />; }
function DashboardSection({ number, eyebrow, title, id, icon, action, children }: { number: string; eyebrow: string; title: string; id: string; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) { return <section className="dashboard-section" aria-labelledby={id}><div className="dashboard-section__heading"><div><p className="sports-kicker"><span>{number}</span>{icon}{eyebrow}</p><h2 id={id}>{title}</h2></div>{action}</div>{children}</section>; }
*/

function matchPresentation(
  match: Fixture,
  data: DashboardData,
  locale: string,
  t: ReturnType<typeof useTranslation>['t'],
) {
  const competition = data.competitions.find((item) => item.id === match.competitionId);
  const slot = competition?.sportSlots.find((item) => item.id === match.competitionSportId);
  const isSeededFixture = isMockContentMode && match.id === 'demo-match-1';
  return {
    home: matchTeam(match.homeCollege, locale, t),
    away: matchTeam(match.awayCollege, locale, t),
    detail: match.scheduledAt ? formatDate(match.scheduledAt, locale) : t('home.dashboard.timeTbd'),
    competition:
      isMockContentMode && competition?.isDemo ? null : localized(competition, locale, ''),
    sport: localized(slot?.sport, locale, t('home.dashboard.sportTbd')),
    venue: isSeededFixture
      ? undefined
      : match.venue
        ? locale.startsWith('zh')
          ? match.venue.zh
          : match.venue.en
        : undefined,
  };
}
function matchTeam(
  college: Fixture['homeCollege'],
  locale: string,
  t: ReturnType<typeof useTranslation>['t'],
): MatchTeam {
  const slug = college?.slug;
  return {
    name: college
      ? locale.startsWith('zh')
        ? college.name.zh
        : college.name.en
      : t('home.dashboard.teamTbd'),
    ...(slug && isCollegeSlug(slug)
      ? { logoSrc: collegeCrestSrc(slug), logoAlt: `${college.name.en} college badge` }
      : {}),
  };
}

function isCollegeSlug(value: string): value is import('@/types/domain').CollegeSlug {
  return [
    'shaw',
    'diligentia',
    'muse',
    'harmonia',
    'ling',
    'minerva',
    'duan-family',
    'eighth',
  ].includes(value);
}

function ArenaBackdrop({
  match,
  data,
  t,
}: {
  match: Fixture;
  data: DashboardData;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const competition = data.competitions.find((item) => item.id === match.competitionId);
  const sport = competition?.sportSlots.find((item) => item.id === match.competitionSportId)?.sport
    .name.en;
  const media = sportMediaFor(sport);
  if (!media) return <ImagePlaceholder label={t('home.dashboard.mediaUnavailable')} />;
  return (
    <>
      <img className="arena-upcoming__photo" src={media.photo} alt="" />
    </>
  );
}
function localized(
  item: { title: { en: string; zh: string } } | { name: { en: string; zh: string } } | undefined,
  locale: string,
  fallback: string,
) {
  if (!item) return fallback;
  return locale.startsWith('zh')
    ? 'title' in item
      ? item.title.zh
      : item.name.zh
    : 'title' in item
      ? item.title.en
      : item.name.en;
}
function formatDate(value: string | null, locale: string) {
  return value
    ? new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(value))
    : '—';
}
const campusTimeZone = 'Asia/Shanghai';
function formatScheduleDateKey(value: string) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: campusTimeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
}
function formatScheduleDay(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: campusTimeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(value));
}
function formatScheduleTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: campusTimeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value));
}
/** Day and month only; the feed covers the current season. */
function formatFeedDay(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: campusTimeZone,
    day: 'numeric',
    month: 'short',
  }).format(new Date(value));
}
function formatAnnouncementDate(value: string, locale: string, includeTime: boolean) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: campusTimeZone,
    dateStyle: includeTime ? 'long' : 'medium',
    ...(includeTime ? { timeStyle: 'short' as const } : {}),
  }).format(new Date(value));
}
function DashboardSkeleton() {
  return (
    <div className="dashboard-skeleton">
      <Skeleton />
      <Skeleton />
      <Skeleton />
    </div>
  );
}
function DashboardError({
  retry,
  t,
}: {
  retry: () => void;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  return (
    <ErrorState
      title={t('account.errors.INTERNAL_ERROR')}
      description={t('home.dashboard.loadError')}
      action={
        <Button variant="secondary" onClick={() => void retry()}>
          {t('common:actions.retry')}
        </Button>
      }
    />
  );
}
function DashboardSection({
  number,
  eyebrow,
  title,
  id,
  icon,
  action,
  children,
}: {
  number: string;
  eyebrow: string;
  title: string;
  id: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="dashboard-section" aria-labelledby={id}>
      <div className="dashboard-section__heading">
        <div>
          <p className="sports-kicker">
            <span>{number}</span>
            {icon}
            {eyebrow}
          </p>
          <h2 id={id}>{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
