import { useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, ErrorState, Spinner } from '@/components/ui';
import { useAccount } from './useAccount';
import type { UserRole } from '@/types/domain';
export function RoleGuard({ allow, children }: { allow?: UserRole[]; children: ReactNode }) {
  const { t } = useTranslation('student');
  const { session, profile } = useAccount();
  const [signedInDuringVisit, setSignedInDuringVisit] = useState(Boolean(session.data));
  if (session.data && !signedInDuringVisit) setSignedInDuringVisit(true);
  const failure = session.isError ? session : profile.isError ? profile : null;
  if (failure)
    return (
      <ErrorState
        title={t('account.errors.INTERNAL_ERROR')}
        description=""
        action={<Button onClick={() => void failure.refetch()}>{t('account.retry')}</Button>}
      />
    );
  if (session.isPending || (session.data && profile.isPending))
    return <Spinner label={t('account.loading')} />;
  if (!session.data || !profile.data) {
    return <Navigate to={signedInDuringVisit ? '/' : '/login'} replace />;
  }
  if (allow && !allow.includes(profile.data.role)) return <Navigate to="/home" replace />;
  return children;
}
