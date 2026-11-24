import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { AnimatedNumber } from '@/components/motion';
import { Card, Spinner } from '@/components/ui';
import { repositories } from '@/data/adapters';
export function StudentPlaceholder({ routeKey }: { routeKey: string }) {
  const { t } = useTranslation(['student', 'common']);
  return (
    <PageContainer>
      <SectionHeading
        eyebrow={t('common:placeholder.eyebrow')}
        title={t(`student:routes.${routeKey}`)}
        description={t('common:placeholder.description')}
      />
    </PageContainer>
  );
}
export function ImpactPage() {
  const { t } = useTranslation('student');
  const query = useQuery({
    queryKey: ['student-stats'],
    queryFn: async () => {
      const user = await repositories.auth.getCurrentUser();
      if (!user) throw new Error('Not signed in');
      return repositories.student.getStats(user.id);
    },
  });
  if (query.isLoading)
    return (
      <PageContainer>
        <Spinner />
      </PageContainer>
    );
  const stats = query.data!;
  return (
    <PageContainer>
      <SectionHeading title={t('routes.impact')} />
      <div className="stat-grid">
        <Card>
          <span>{t('stats.points')}</span>
          <strong>
            <AnimatedNumber value={stats.totalPoints} />
          </strong>
        </Card>
        <Card>
          <span>{t('stats.events')}</span>
          <strong>
            <AnimatedNumber value={stats.eventsAttended} />
          </strong>
        </Card>
        <Card>
          <span>{t('stats.hours')}</span>
          <strong>
            <AnimatedNumber value={stats.volunteerHours} />
          </strong>
        </Card>
      </div>
    </PageContainer>
  );
}
