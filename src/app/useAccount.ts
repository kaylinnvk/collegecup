import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { repositories } from '@/data/adapters';
import type { College } from '@/types/domain';

export const sessionKey = ['auth', 'session'] as const;

export function useAccount() {
  const queryClient = useQueryClient();
  const session = useQuery({ queryKey: sessionKey, queryFn: repositories.auth.getSession });
  const userId = session.data?.userId;
  const profile = useQuery({
    queryKey: ['profile', userId],
    queryFn: repositories.profile.getProfile,
    enabled: Boolean(userId),
    refetchOnWindowFocus: 'always',
  });
  const collegeDirectory = useQuery({
    queryKey: ['colleges', 'directory'],
    queryFn: repositories.profile.listColleges,
    enabled: Boolean(userId),
    refetchOnMount: 'always',
  });
  const college: College | undefined = collegeDirectory.data?.find(
    ({ id }) => id === profile.data?.collegeId,
  );
  const role = profile.data?.role;
  useEffect(() => {
    if (userId && role && role !== 'administrator') {
      const adminQueries = { queryKey: ['admin', userId] };
      void queryClient.cancelQueries(adminQueries);
      queryClient.removeQueries(adminQueries);
    }
  }, [queryClient, role, userId]);
  return { session, profile, college, collegeDirectory };
}
