import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { AnimatedNumber, MotionReveal } from '@/components/motion';
import { CollegeEmblem } from '@/components/shared';
import { Card, EmptyState, Spinner } from '@/components/ui';
import { repositories } from '@/data/adapters';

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
      <SectionHeading
        eyebrow="DEMO SCOREBOARD"
        title={t('rankings')}
        description={t('rankingsDescription')}
      />
      <div className="scoreboard">
        {query.data?.map((item) => (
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
      <p className="decision-note">{t('normalization')}</p>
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
      <div className="college-grid">
        {query.data?.map(({ college }) => (
          <Link key={college.id} to={`/colleges/${college.slug}`}>
            <Card>
              <CollegeEmblem college={college} size="lg" />
              <h2>{college.nameEn}</h2>
              <p>{college.nameZh}</p>
              <small>SIMULATED EMBLEM</small>
            </Card>
          </Link>
        ))}
      </div>
    </PageContainer>
  );
}
export function CollegePage() {
  const { slug } = useParams();
  const { t } = useTranslation('championship');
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
        <EmptyState title="College not found" description="No matching college profile." />
      </PageContainer>
    );
  const item = query.data;
  return (
    <PageContainer>
      <SectionHeading
        eyebrow={t('routes.profile')}
        title={`${item.college.nameEn} · ${item.college.nameZh}`}
        description="Simulated profile; no official colors, population, or results are asserted."
      />
      <div className="stat-grid">
        <Card>
          <span>{t('achievement')}</span>
          <strong>{item.achievementScore}</strong>
        </Card>
        <Card>
          <span>{t('participation')}</span>
          <strong>{item.participationScore}</strong>
        </Card>
        <Card>
          <span>{t('score')}</span>
          <strong>{item.championshipScore}</strong>
        </Card>
      </div>
    </PageContainer>
  );
}
