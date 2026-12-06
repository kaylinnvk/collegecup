import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useState, type CSSProperties } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { AnimatedNumber, MotionReveal } from '@/components/motion';
import { CollegeEmblem, MatchCard } from '@/components/shared';
import { Card, EmptyState, Spinner } from '@/components/ui';
import { isMockMode, repositories } from '@/data/adapters';
import { collegeMetadata } from '@/data/collegeMetadata';
import { collegeCrestSrc } from '@/data/dashboardAssets';
import {
  collegeProfileDemoEnabled,
  collegeProfileDemoFor,
  type LocalizedCopy,
} from '@/data/collegeProfileDemo';
import type { Fixture } from '@/data/contracts/sports';
import { collegeSlugs, type CollegeSlug } from '@/types/domain';

export function RankingsPage() {
  const { t } = useTranslation('championship');
  const query = useQuery({
    queryKey: ['rankings'],
    queryFn: () => repositories.championship.getRankings(),
  });
  if (query.isLoading)
    return (
      <PageContainer>
        <Spinner />
      </PageContainer>
    );
  return (
    <PageContainer>
      <SectionHeading title={t('rankings')} />
      {query.data?.length ? (
        <div className="scoreboard">
          {query.data.map((item) => (
            <MotionReveal key={item.college.id}>
              <Link to={`/colleges/${item.college.slug}`} className="score-row">
                <strong>#{item.rank}</strong>
                <CollegeEmblem college={item.college} size="sm" />
                <span>
                  {item.college.nameEn}
                  <small>{item.college.nameZh}</small>
                </span>
                <b>
                  <AnimatedNumber value={item.championshipScore ?? 0} />
                </b>
              </Link>
            </MotionReveal>
          ))}
        </div>
      ) : (
        <EmptyState title={t('rankingsEmpty.title')} description={t('rankingsEmpty.description')} />
      )}
    </PageContainer>
  );
}
export function CollegesPage() {
  const { t } = useTranslation('championship');
  const query = useQuery({
    queryKey: ['rankings'],
    queryFn: () => repositories.championship.getRankings(),
  });
  return (
    <PageContainer>
      <SectionHeading title={t('colleges')} />
      {query.data?.length ? (
        <div className="college-grid">
          {query.data.map(({ college }) => (
            <Link key={college.id} to={`/colleges/${college.slug}`}>
              <Card>
                <CollegeEmblem college={college} size="lg" />
                <h2>{college.nameEn}</h2>
                <p>{college.nameZh}</p>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState title={t('collegesEmpty.title')} description={t('collegesEmpty.description')} />
      )}
    </PageContainer>
  );
}
export function CollegePage() {
  const { slug } = useParams();
  const { t } = useTranslation('championship');
  const [failedHeroSource, setFailedHeroSource] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ['college', slug],
    queryFn: () => repositories.championship.getCollege(slug ?? ''),
  });
  if (query.isLoading)
    return (
      <PageContainer>
        <Spinner />
      </PageContainer>
    );
  if (!query.data)
    return (
      <PageContainer>
        <EmptyState title={t('notFound.title')} description={t('notFound.description')} />
      </PageContainer>
    );
  const item = query.data;
  const metadata = collegeMetadata[item.college.slug];
  const heroImageFailed = failedHeroSource === metadata.buildingSrc;
  const profileDemo =
    isMockMode && collegeProfileDemoEnabled ? collegeProfileDemoFor(item.college.slug) : null;
  return (
    <main
      className="college-profile"
      style={{ '--college-accent': metadata.accent } as CSSProperties}
    >
      <section
        className={`college-profile__hero${heroImageFailed ? ' college-profile__hero--fallback' : ''}`}
      >
        {!heroImageFailed && (
          <img
            className="college-profile__hero-image"
            src={metadata.buildingSrc}
            alt=""
            onError={() => setFailedHeroSource(metadata.buildingSrc)}
          />
        )}
        <div className="college-profile__scrim" aria-hidden="true" />
        <MotionReveal className="college-profile__hero-content">
          <p className="college-profile__kicker">{t('routes.profile')}</p>
          <h1>
            <span lang="en">{item.college.nameEn}</span>
            <span lang="zh-CN">{item.college.nameZh}</span>
          </h1>
        </MotionReveal>
        <div className="college-profile__hero-action">
          <CollegeEmblem college={item.college} size="lg" appearance="plain" />
          <a
            className="button button--secondary college-profile__website"
            href={metadata.officialUrl}
            target="_blank"
            rel="noreferrer"
          >
            {t('officialWebsite')} <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </section>

      <PageContainer className="college-profile__content">
        <section className="college-profile__stats" aria-label={t('statsLabel')}>
          <ProfileStat label={t('rank')} value={item.rank === null ? '—' : `#${item.rank}`} />
          <ProfileStat label={t('achievement')} value={item.achievementScore ?? '—'} />
          <ProfileStat label={t('participation')} value={item.participationScore ?? '—'} />
          <ProfileStat label={t('score')} value={item.championshipScore ?? '—'} />
        </section>

        <section className="college-profile__section">
          <SectionHeading title={t('competitionHistory')} />
          {profileDemo ? (
            <>
              <div className="college-profile__history-columns" aria-hidden="true">
                <span>{t('columns.date')}</span>
                <span>{t('columns.competition')}</span>
                <span>{t('columns.sport')}</span>
                <span>{t('columns.placement')}</span>
                <span>{t('columns.result')}</span>
              </div>
              <ol className="college-profile__history">
                {profileDemo.history.slice(0, 3).map((entry) => (
                  <li
                    key={`${entry.competition.en}-${entry.date}`}
                    className={
                      entry.placement.en === 'Champion'
                        ? 'college-profile__history--champion'
                        : undefined
                    }
                  >
                    <time dateTime={entry.date}>{profileDate(entry.date)}</time>
                    <strong>{profileCopy(entry.competition)}</strong>
                    <span className="college-profile__history-sport">
                      {profileCopy(entry.sport)}
                    </span>
                    <span className="college-profile__history-placement">
                      {profileCopy(entry.placement)}
                    </span>
                    <b
                      className={
                        isScoreResult(entry.result.en)
                          ? 'college-profile__result--score'
                          : undefined
                      }
                    >
                      {profileCopy(entry.result)}
                    </b>
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <EmptyState
              icon={null}
              title={t('historyEmpty.title')}
              description={t('historyEmpty.description')}
            />
          )}
        </section>
        <section className="college-profile__section college-profile__section--tint">
          <div className="college-profile__section-heading">
            <SectionHeading title={t('upcomingMatches')} />
            <Link
              className="college-profile__view-all"
              to={`/home/matches?college=${item.college.id}`}
            >
              {t('viewAllMatches')}
            </Link>
          </div>
          {profileDemo && profileDemo.upcoming.length > 0 ? (
            <div className="college-profile__matches">
              {profileDemo.upcoming.slice(0, 3).map((fixture) => (
                <ProfileMatchCard key={fixture.id} fixture={fixture} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={null}
              title={t('fixturesEmpty.title')}
              description={t('fixturesEmpty.description')}
            />
          )}
        </section>
        <section className="college-profile__section">
          <SectionHeading title={t('highlights')} />
          {profileDemo ? (
            <div className="college-profile__highlights">
              {profileDemo.highlights.slice(0, 3).map((entry) => (
                <Link key={`${entry.title.en}-${entry.date}`} to="/highlights">
                  <article>
                    <img
                      src={profileHighlightSrc(entry.imageSrc)}
                      alt=""
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.onerror = null;
                        event.currentTarget.src = '/images/placeholders/sports-photo-fallback.png';
                      }}
                    />
                    <div>
                      <time dateTime={entry.date}>{profileDate(entry.date)}</time>
                      <h3>{profileCopy(entry.title)}</h3>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={null}
              title={t('highlightsEmpty.title')}
              description={t('highlightsEmpty.description')}
            />
          )}
        </section>
      </PageContainer>
    </main>
  );
}

function ProfileStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function ProfileMatchCard({ fixture }: { fixture: Fixture }) {
  const homeSlug = profileCollegeSlug(fixture.homeCollege.slug);
  const awaySlug = profileCollegeSlug(fixture.awayCollege.slug);
  return (
    <MatchCard
      title="College Basketball League"
      status="upcoming"
      home={{
        name: fixture.homeCollege.name.en,
        logoSrc: homeSlug ? collegeCrestSrc(homeSlug) : undefined,
        collegeSlug: homeSlug,
      }}
      away={{
        name: fixture.awayCollege.name.en,
        logoSrc: awaySlug ? collegeCrestSrc(awaySlug) : undefined,
        collegeSlug: awaySlug,
      }}
      detail={profileDateTime(fixture.scheduledAt)}
      venue={fixture.venue?.en}
      sport="Women's basketball"
    />
  );
}

function profileCollegeSlug(slug: string): CollegeSlug | undefined {
  return collegeSlugs.includes(slug as CollegeSlug) ? (slug as CollegeSlug) : undefined;
}

function isScoreResult(value: string) {
  return /^\d+[–-]\d+$/.test(value);
}

function profileHighlightSrc(src: string) {
  return src.includes('/photography/soccer/') ? '/images/highlights/soccer-duel-480.webp' : src;
}

function profileCopy(value: LocalizedCopy) {
  return document.documentElement.lang.startsWith('zh') ? value.zh : value.en;
}

function profileDate(value: string) {
  return new Intl.DateTimeFormat(
    document.documentElement.lang.startsWith('zh') ? 'zh-CN' : 'en-GB',
    {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    },
  ).format(new Date(`${value}T00:00:00+08:00`));
}

function profileDateTime(value: string | null) {
  if (!value) return '';
  return new Intl.DateTimeFormat(
    document.documentElement.lang.startsWith('zh') ? 'zh-CN' : 'en-GB',
    {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    },
  ).format(new Date(value));
}
