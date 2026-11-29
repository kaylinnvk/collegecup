import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAccount } from '@/app/useAccount';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';
import { Button, Card, EmptyState, Spinner, Textarea } from '@/components/ui';
import { repositories } from '@/data/adapters';
import { type AffiliationCursor, RepositoryError } from '@/data/contracts';
import { AccountError, AccountSignOut } from './AccountPages';

function isForbidden(error: unknown) {
  return error instanceof RepositoryError && error.code === 'FORBIDDEN';
}

export function AdminAffiliationsPage() {
  const { t, i18n } = useTranslation('student');
  const { profile } = useAccount();
  const queryClient = useQueryClient();
  const actorId = profile.data?.id;
  const isAdmin = profile.data?.role === 'administrator';
  const [deniedActor, setDeniedActor] = useState<string>();
  const denied = actorId !== undefined && deniedActor === actorId;
  const queryKey = ['admin', actorId, 'pending-affiliations'] as const;
  const requests = useInfiniteQuery({
    queryKey,
    initialPageParam: null as AffiliationCursor | null,
    queryFn: ({ pageParam }) => repositories.admin.listPendingAffiliations(pageParam ?? undefined),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: Boolean(actorId) && isAdmin && !denied,
    retry: (failureCount, error) => !isForbidden(error) && failureCount < 1,
  });
  const colleges = useQuery({
    queryKey: ['colleges', 'directory'],
    queryFn: repositories.profile.listColleges,
  });
  const review = useMutation({
    mutationFn: repositories.admin.verifyAffiliation,
    onSuccess: async () => queryClient.resetQueries({ queryKey }),
    onError(error) {
      if (isForbidden(error)) {
        void queryClient.invalidateQueries({ queryKey: ['profile', actorId] });
      }
    },
  });
  const forbidden = isForbidden(requests.error);
  // Keep the gate closed after the failed query is evicted and while the role is refreshed.
  if (forbidden && actorId && !denied) setDeniedActor(actorId);

  useEffect(() => {
    if (!deniedActor || deniedActor !== actorId) return;
    queryClient.removeQueries({
      queryKey: ['admin', deniedActor, 'pending-affiliations'],
      exact: true,
    });
    void queryClient.invalidateQueries({ queryKey: ['profile', deniedActor], exact: true });
  }, [actorId, deniedActor, queryClient]);

  if (forbidden || denied || !isAdmin) {
    return (
      <PageContainer>
        <SectionHeading title={t('account.reviewTitle')} />
        <Card>
          <AccountError error={new RepositoryError('FORBIDDEN')} />
        </Card>
      </PageContainer>
    );
  }
  const pending = requests.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <PageContainer>
      <SectionHeading title={t('account.reviewTitle')} />
      <div className="grid max-w-xl gap-4">
        <Link className="text-link" to="/admin">
          {t('account.backToAdmin')}
        </Link>
        {(requests.isPending || colleges.isPending) && <Spinner label={t('account.loading')} />}
        {(requests.isError || colleges.isError) && (
          <div className="grid gap-2">
            <AccountError error={requests.error ?? colleges.error} />
            <Button
              onClick={() => {
                void requests.refetch();
                void colleges.refetch();
              }}
            >
              {t('account.retry')}
            </Button>
          </div>
        )}
        {review.isError && <AccountError error={review.error} />}
        {review.isSuccess && <p role="status">{t('account.reviewSaved')}</p>}
        {requests.isSuccess && pending.length === 0 && (
          <EmptyState title={t('account.noRequests')} />
        )}
        {pending.map((member) => {
          const collegeId = member.requestedCollegeId;
          if (!collegeId) return null;
          const college = colleges.data?.find(({ id }) => id === collegeId);
          const label = i18n.resolvedLanguage?.startsWith('zh') ? college?.nameZh : college?.nameEn;
          return (
            <Card key={member.id}>
              <form
                className="grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const submitter = event.nativeEvent.submitter;
                  if (!(submitter instanceof HTMLButtonElement)) return;
                  const decision = submitter.value;
                  if (decision !== 'approve' && decision !== 'reject') return;
                  const reason = new FormData(event.currentTarget).get('reason');
                  if (typeof reason !== 'string') return;
                  review.mutate({
                    id: member.id,
                    collegeId,
                    decision,
                    reason,
                    expectedVersion: member.version,
                    requestId: crypto.randomUUID(),
                  });
                }}
              >
                <h2>{member.displayName}</h2>
                <p className="break-all">{member.id}</p>
                {label && <p>{label}</p>}
                <label className="grid gap-2">
                  {t('account.reviewReason')}
                  <Textarea name="reason" required maxLength={300} />
                </label>
                <div className="flex flex-wrap gap-3">
                  <Button type="submit" value="approve" disabled={review.isPending || !label}>
                    {t('account.approve')}
                  </Button>
                  <Button
                    type="submit"
                    value="reject"
                    variant="secondary"
                    disabled={review.isPending || !label}
                  >
                    {t('account.reject')}
                  </Button>
                </div>
              </form>
            </Card>
          );
        })}
        {requests.hasNextPage && (
          <Button
            variant="secondary"
            loading={requests.isFetchingNextPage}
            onClick={() => void requests.fetchNextPage()}
          >
            {t('account.moreRequests')}
          </Button>
        )}
        <AccountSignOut />
      </div>
    </PageContainer>
  );
}
