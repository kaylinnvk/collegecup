import { Bell, CalendarDays, ChevronDown, CircleDot, MapPin, Radio } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { demoEvents, demoRankings } from '@/data/mocks/fixtures';
import { CollegeEmblem } from '@/components/shared';
import {
  AnimatedScore,
  PhotoGallery,
  TiltCard,
  type PhotoItem,
} from '@/components/motion/interactions';
import { MotionReveal } from '@/components/motion';

export function HomePage() {
  const { t, i18n } = useTranslation(['student', 'common']);
  const [openAnnouncement, setOpenAnnouncement] = useState<string | null>('welcome');
  const moments: PhotoItem[] = [
    {
      id: 'moment-1',
      title: t('student:home.moments.items.rally.title'),
      caption: t('student:home.moments.items.rally.caption'),
      tone: 'blue',
    },
    {
      id: 'moment-2',
      title: t('student:home.moments.items.finish.title'),
      caption: t('student:home.moments.items.finish.caption'),
      tone: 'amber',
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
        <span className="demo-chip">{t('common:demo.data')}</span>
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
          <span className="placeholder-credit">{t('student:home.moments.placeholder')}</span>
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
