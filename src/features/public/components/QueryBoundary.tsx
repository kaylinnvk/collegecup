import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ErrorState, Spinner } from '@/components/ui';
import { usePublicCopy } from '../lib/usePublicCopy';

type QueryLike = { isPending: boolean; isError: boolean; refetch: () => unknown };

/** Spinner while loading, a retryable error otherwise, then the children. */
export function QueryBoundary({
  query,
  children,
  loadingLabel,
}: {
  query: QueryLike;
  children: ReactNode;
  loadingLabel?: string;
}) {
  const { t } = usePublicCopy();
  const common = useTranslation('common');
  if (query.isPending) return <Spinner label={loadingLabel ?? t('events.loading')} />;
  if (query.isError) {
    return (
      <ErrorState
        title={t('events.loadFailedTitle')}
        description={t('events.loadFailedDescription')}
        action={
          <Button type="button" variant="secondary" onClick={() => void query.refetch()}>
            {common.t('actions.retry')}
          </Button>
        }
      />
    );
  }
  return <>{children}</>;
}
