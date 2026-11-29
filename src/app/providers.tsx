import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { repositories } from '@/data/adapters';
import type { SessionInfo } from '@/data/contracts';
import { sessionKey } from './useAccount';
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});
export function AppProviders({ children }: { children: ReactNode }) {
  useEffect(
    () =>
      repositories.auth.subscribe((next) => {
        const previous = queryClient.getQueryData<SessionInfo | null>(sessionKey);
        void queryClient.cancelQueries({ queryKey: sessionKey }, { revert: false });
        if (previous?.userId !== next?.userId || next === null) {
          const privateQueries = {
            predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
              queryKey[0] === 'profile' ||
              queryKey[0] === 'admin' ||
              queryKey[0] === 'student-stats',
          };
          void queryClient.cancelQueries(privateQueries);
          queryClient.removeQueries(privateQueries);
        }
        queryClient.setQueryData(sessionKey, next);
      }),
    [],
  );
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
