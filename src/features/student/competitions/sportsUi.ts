import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAccount } from '@/app/useAccount';
import { RepositoryError } from '@/data/contracts';
import type { SportsPage } from '@/data/contracts/sports';

export async function collectOptions<T>(
  fetchPage: (cursor?: string) => Promise<SportsPage<T>>,
  signal: AbortSignal,
) {
  const options: T[] = [];
  let cursor: string | undefined;
  do {
    signal.throwIfAborted();
    const page = await fetchPage(cursor);
    options.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return options;
}

export function useSportsCopy() {
  const { t, i18n } = useTranslation('student', { keyPrefix: 'phase2' });
  const label = (names: { en: string; zh: string }) =>
    i18n.resolvedLanguage?.startsWith('zh') ? names.zh : names.en;
  const date = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat(i18n.resolvedLanguage, {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Asia/Shanghai',
        }).format(new Date(value))
      : t('notScheduled');
  return { t, label, date };
}
export const publicSportsKey = ['sports-content'] as const;
export function useAdminSports() {
  const { profile } = useAccount();
  const actor = profile.data?.id;
  return ['admin', actor, 'sports-management'] as const;
}
export function useSportsMutation(onSuccess: () => void) {
  const { profile } = useAccount();
  const queryClient = useQueryClient();
  const key = ['admin', profile.data?.id, 'sports-management'] as const;
  return useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: async () => {
      onSuccess();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: key }),
        queryClient.invalidateQueries({ queryKey: publicSportsKey }),
      ]);
    },
    onError: (error) => {
      if (error instanceof RepositoryError && error.code === 'FORBIDDEN') {
        queryClient.removeQueries({ queryKey: key });
        void profile.refetch();
      }
    },
  });
}

export function textValue(form: FormData, name: string) {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}
export function bilingualValue(form: FormData, name: string) {
  return { en: textValue(form, name + 'en'), zh: textValue(form, name + 'zh') };
}
export function campusInstant(value: string, original?: string | null) {
  if (original && value === campusInput(original)) return original;
  return value ? value + ':00+08:00' : null;
}
export function campusInput(value?: string | null) {
  return value ? new Date(Date.parse(value) + 8 * 3600000).toISOString().slice(0, 16) : undefined;
}
export function saveRequest() {
  return crypto.randomUUID();
}
export function versions(item: { id: string; version?: number }) {
  if (!item.version) throw new RepositoryError('INTERNAL_ERROR');
  return { id: item.id, expectedVersion: item.version, requestId: saveRequest() };
}
