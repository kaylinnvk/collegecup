import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { CategoryIcon } from '@/components/shared';
import { Badge, Card, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { repositories } from '@/data/adapters';

export function EventsPage() {
  const { t, i18n } = useTranslation(['events', 'common']);
  const query = useQuery({ queryKey: ['events'], queryFn: () => repositories.events.listEvents() });
  return (
    <PageContainer>
      <SectionHeading
        eyebrow="DISCOVER / 探索"
        title={t('events:title')}
        description={t('events:description')}
      />
      {query.isLoading && <Spinner />}
      {query.isError && (
        <ErrorState title="Could not load events" description={query.error.message} />
      )}
      {query.data?.length === 0 && <EmptyState title={t('events:empty')} description="" />}
      <div className="event-grid">
        {query.data?.map((event) => (
          <Link to={`/events/${event.id}`} key={event.id}>
            <Card className="event-card">
              <div className="row">
                <CategoryIcon category={event.category} />
                <Badge>{t(`common:status.${event.status}`)}</Badge>
              </div>
              <h2>{i18n.resolvedLanguage?.startsWith('zh') ? event.titleZh : event.titleEn}</h2>
              <p>
                {new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(
                  new Date(event.startsAt),
                )}
              </p>
              <small>
                {event.capacity} {t('events:capacity')} · DEMO
              </small>
            </Card>
          </Link>
        ))}
      </div>
    </PageContainer>
  );
}
export function EventDetailPage() {
  const { id } = useParams();
  const { t, i18n } = useTranslation('events');
  const query = useQuery({
    queryKey: ['event', id],
    queryFn: () => repositories.events.getEvent(id ?? ''),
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
        <EmptyState title="Event not found" description="The simulated event does not exist." />
      </PageContainer>
    );
  const event = query.data;
  return (
    <PageContainer>
      <SectionHeading
        eyebrow="DEMO EVENT"
        title={i18n.resolvedLanguage?.startsWith('zh') ? event.titleZh : event.titleEn}
        description={
          i18n.resolvedLanguage?.startsWith('zh') ? event.descriptionZh : event.descriptionEn
        }
      />
      <Link className="button button--primary" to={`/events/${event.id}/register`}>
        {t('routes.register')}
      </Link>
    </PageContainer>
  );
}
export function EventsPlaceholder({ routeKey }: { routeKey: string }) {
  const { t } = useTranslation(['events', 'common']);
  return (
    <PageContainer>
      <SectionHeading
        eyebrow={t('common:placeholder.eyebrow')}
        title={t(`events:routes.${routeKey}`)}
        description={t('common:placeholder.description')}
      />
    </PageContainer>
  );
}
