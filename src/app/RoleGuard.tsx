import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Spinner } from '@/components/ui';
import { repositories } from '@/data/adapters';
import type { UserRole } from '@/types/domain';
export function RoleGuard({ allow, children }: { allow: UserRole[]; children: ReactNode }) {
  const query = useQuery({
    queryKey: ['current-user'],
    queryFn: () => repositories.auth.getCurrentUser(),
  });
  if (query.isLoading) return <Spinner />;
  if (!query.data || !allow.includes(query.data.role)) return <Navigate to="/login" replace />;
  return children;
}
