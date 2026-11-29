import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { demoRoleSwitcher } from '@/data/adapters';
import { useAccount } from '@/app/useAccount';
import { DEMO_ROLES } from '@/constants/product';
import { Select } from '@/components/ui';
import type { UserRole } from '@/types/domain';
export function RoleSwitcher() {
  const { t } = useTranslation('common');
  const { profile } = useAccount();
  const mutation = useMutation({
    mutationFn: async (role: UserRole) => demoRoleSwitcher?.(role),
  });
  if (!demoRoleSwitcher) return null;
  return (
    <label className="role-switcher">
      <span>{t('demo.role')}</span>
      <Select
        value={profile.data?.role ?? 'student'}
        onValueChange={(role) => mutation.mutate(role as UserRole)}
        options={DEMO_ROLES.map((role) => ({ value: role, label: t(`roles.${role}`) }))}
      />
    </label>
  );
}
