import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { repositories } from '@/data/adapters';
import { DEMO_ROLES } from '@/constants/product';
import { Select } from '@/components/ui';
import type { UserRole } from '@/types/domain';
export function RoleSwitcher() {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const user = useQuery({
    queryKey: ['current-user'],
    queryFn: () => repositories.auth.getCurrentUser(),
  });
  const mutation = useMutation({
    mutationFn: (role: UserRole) => repositories.auth.switchDemoRole(role),
    onSuccess: (next) => queryClient.setQueryData(['current-user'], next),
  });
  return (
    <label className="role-switcher">
      <span>{t('demo.role')}</span>
      <Select
        value={user.data?.role ?? 'student'}
        onChange={(event) => mutation.mutate(event.target.value as UserRole)}
      >
        {DEMO_ROLES.map((role) => (
          <option value={role} key={role}>
            {t(`roles.${role}`)}
          </option>
        ))}
      </Select>
    </label>
  );
}
