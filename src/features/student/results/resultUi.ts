import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAccount } from '@/app/useAccount';
import { RepositoryError } from '@/data/contracts';
import { MatchResultRepositoryError } from '@/data/contracts/matchResults';
import { useAdminSports, useSportsCopy } from '../competitions/sportsUi';

export function useResultCopy() {
  const { t } = useTranslation('student', { keyPrefix: 'results' });
  const { label, date } = useSportsCopy();
  const errorText = (error: unknown) => {
    if (error instanceof MatchResultRepositoryError && error.reason)
      return t('errors.' + error.reason);
    if (error instanceof RepositoryError && error.code === 'CONFLICT')
      return t('errors.RESULT_CONFLICT');
    if (error instanceof RepositoryError && error.code === 'VALIDATION_ERROR')
      return t('errors.INVALID_RESULT_INPUT');
    if (error instanceof RepositoryError && error.code === 'NOT_FOUND')
      return t('errors.MATCH_NOT_FOUND');
    if (
      error instanceof RepositoryError &&
      ['UNAUTHENTICATED', 'FORBIDDEN', 'NETWORK_ERROR', 'INTERNAL_ERROR'].includes(error.code)
    )
      return t('errors.' + error.code);
    return t('errors.INTERNAL_ERROR');
  };
  return { t, label, date, errorText };
}

export function useAdminResults() {
  return [...useAdminSports(), 'results'] as const;
}

export function isResultDenied(error: unknown) {
  return (
    error instanceof RepositoryError &&
    (error.code === 'FORBIDDEN' || error.code === 'UNAUTHENTICATED')
  );
}

export function useResultDenial(error: unknown) {
  const [denied, setDenied] = useState(false);
  const queryClient = useQueryClient();
  const prefix = useAdminResults();
  const { profile } = useAccount();
  const actor = prefix[1];
  const refresh = profile.refetch;
  const revoked = isResultDenied(error);
  if (revoked && !denied) setDenied(true);
  useEffect(() => {
    if (!denied) return;
    const queryKey = ['admin', actor, 'sports-management', 'results'];
    void queryClient.cancelQueries({ queryKey });
    queryClient.removeQueries({ queryKey });
    void refresh();
  }, [actor, queryClient, refresh, denied]);
  return denied || revoked;
}
