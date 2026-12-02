import { Button, ErrorState, StatusBadge } from '@/components/ui';
import type { ResultDashboardRow } from '@/data/contracts/resultDashboard';
import { useResultCopy } from './resultUi';

export function ResultStatus({ status }: { status: ResultDashboardRow['status'] }) {
  const { t } = useResultCopy();
  return (
    <StatusBadge
      tone={
        status === 'published'
          ? 'success'
          : status === 'provisional'
            ? 'live'
            : status === 'draft'
              ? 'warning'
              : 'neutral'
      }
    >
      {t('status.' + status)}
    </StatusBadge>
  );
}

export function ResultAvailability({ row }: { row: ResultDashboardRow }) {
  const { t } = useResultCopy();
  if (row.profileStatus === 'suspended')
    return <StatusBadge tone="error">{t('suspended')}</StatusBadge>;
  if (row.profileStatus === 'missing')
    return <StatusBadge tone="warning">{t('missingProfile')}</StatusBadge>;
  if (!row.eligible) return <StatusBadge tone="neutral">{t('ineligible')}</StatusBadge>;
  return null;
}

export function ResultLoadError({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t, errorText } = useResultCopy();
  return (
    <ErrorState
      title={t('loadFailed')}
      description={errorText(error)}
      action={retry && <Button onClick={retry}>{t('retry')}</Button>}
    />
  );
}
