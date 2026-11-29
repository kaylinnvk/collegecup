import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { RoleGuard } from '@/app/RoleGuard';
import { repositories } from '@/data/adapters';
import { RepositoryError } from '@/data/contracts';
import { AdminAffiliationsPage } from '@/features/student';
import type { UserProfile } from '@/types/domain';

const administrator: UserProfile = {
  id: 'reviewer',
  displayName: 'Reviewer',
  role: 'administrator',
  collegeId: null,
  affiliationVerifiedAt: null,
  requestedCollegeId: null,
  affiliationRequestedAt: null,
  updatedAt: '2026-11-29T00:00:00Z',
  version: 1,
};
const applicant = {
  ...administrator,
  id: 'applicant',
  displayName: 'Cached applicant',
  role: 'student' as const,
  requestedCollegeId: 'college-1',
  affiliationRequestedAt: '2026-11-29T00:00:00Z',
};
const queueKey = ['admin', administrator.id, 'pending-affiliations'] as const;

function renderReview() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false, retryDelay: 0 } },
  });
  vi.spyOn(repositories.auth, 'getSession').mockResolvedValue({
    userId: administrator.id,
    expiresAt: null,
  });
  const profile = vi.spyOn(repositories.profile, 'getProfile').mockResolvedValue(administrator);
  const queue = vi.spyOn(repositories.admin, 'listPendingAffiliations').mockResolvedValue({
    items: [applicant],
    nextCursor: null,
  });
  const router = createMemoryRouter(
    [
      {
        path: '/admin/users',
        element: (
          <RoleGuard allow={['administrator']}>
            <AdminAffiliationsPage />
          </RoleGuard>
        ),
      },
      { path: '/home', element: <h1>Student home</h1> },
    ],
    { initialEntries: ['/admin/users'] },
  );
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { queryClient, profile, queue };
}

afterEach(() => vi.restoreAllMocks());

it('evicts the queue on a forbidden read before the current role has refreshed', async () => {
  const { queryClient, profile, queue } = renderReview();
  expect(await screen.findByRole('heading', { name: applicant.displayName })).toBeVisible();
  expect(queryClient.getQueryData(queueKey)).toBeDefined();

  let resolveRole!: (profile: UserProfile) => void;
  const refreshedRole = new Promise<UserProfile>((resolve) => {
    resolveRole = resolve;
  });
  profile.mockReturnValueOnce(refreshedRole);
  queue.mockRejectedValue(new RepositoryError('FORBIDDEN'));
  await act(async () => queryClient.invalidateQueries({ queryKey: queueKey }));

  expect(await screen.findByRole('alert')).toHaveTextContent('does not have permission');
  expect(screen.queryByRole('heading', { name: applicant.displayName })).not.toBeInTheDocument();
  await waitFor(() => expect(queryClient.getQueryData(queueKey)).toBeUndefined());
  expect(queue).toHaveBeenCalledTimes(2);
  expect(profile).toHaveBeenCalledTimes(2);
  expect(queryClient.getQueryData(['profile', administrator.id])).toEqual(administrator);

  await act(async () => {
    resolveRole({ ...administrator, role: 'student' });
    await refreshedRole;
  });
  expect(await screen.findByRole('heading', { name: 'Student home' })).toBeVisible();
  expect(screen.queryByText(applicant.displayName)).not.toBeInTheDocument();
});

it('preserves cached rows when refreshing the queue encounters a network error', async () => {
  const { queryClient, profile, queue } = renderReview();
  expect(await screen.findByRole('heading', { name: applicant.displayName })).toBeVisible();

  queue.mockRejectedValue(new RepositoryError('NETWORK_ERROR'));
  await act(async () => queryClient.invalidateQueries({ queryKey: queueKey }));

  expect(await screen.findByRole('alert')).toHaveTextContent('connection was interrupted');
  expect(screen.getByRole('heading', { name: applicant.displayName })).toBeVisible();
  expect(queryClient.getQueryData(queueKey)).toBeDefined();
  expect(profile).toHaveBeenCalledTimes(1);
});
