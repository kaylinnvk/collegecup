import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { RoleGuard } from '@/app/RoleGuard';
import { repositories } from '@/data/adapters';
import { switchDemoRole } from '@/data/adapters/mock';
import { RepositoryError } from '@/data/contracts';
import { publicResultKeys } from '@/data/contracts/publicMatchResults';
import { ResultDashboardPage, ResultDetailPage } from '@/features/student';

function open(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(
    [
      {
        path: '/admin/results',
        element: (
          <RoleGuard allow={['administrator']}>
            <ResultDashboardPage />
          </RoleGuard>
        ),
      },
      {
        path: '/admin/results/:matchId',
        element: (
          <RoleGuard allow={['administrator']}>
            <ResultDetailPage />
          </RoleGuard>
        ),
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return client;
}

afterEach(async () => {
  vi.restoreAllMocks();
  await switchDemoRole('student');
});

it('invalidates cached public detail and pages only after a final publication succeeds', async () => {
  await switchDemoRole('administrator');
  const matchId = 'demo-match-1';
  const dashboard = await repositories.results.listAdminDashboard({ matchId });
  const row = dashboard.items[0]!;
  const [release] = (
    await repositories.results.listScoreProfiles({
      sportId: row.sportId,
      divisionKey: row.divisionKey,
    })
  ).filter((profile) => profile.id === row.profileId);
  const recordedAt = '2026-11-29T12:00:00Z';
  const latest = {
    homeScore: 5,
    awayScore: 2,
    kind: 'draft' as const,
    recordedAt,
    revisionNo: 1,
    previousRevisionNo: null,
    recordedBy: 'demo-admin',
    profileId: release!.id,
    profileVersion: release!.version,
    reason: null,
    publishedAt: null,
  };
  vi.spyOn(repositories.results, 'listAdminDashboard').mockResolvedValue({
    ...dashboard,
    items: [
      { ...row, status: 'draft', eligible: true, fixture: { ...row.fixture, status: 'completed' } },
    ],
  });
  vi.spyOn(repositories.results, 'getAdminResult').mockResolvedValue({
    matchId,
    latest,
    visible: null,
    version: 1,
    updatedAt: recordedAt,
  });
  let resolve!: (
    value: Awaited<ReturnType<typeof repositories.results.publishMatchResult>>,
  ) => void;
  vi.spyOn(repositories.results, 'publishMatchResult').mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    }),
  );
  const client = open('/admin/results/' + matchId);
  const detail = publicResultKeys.detail(matchId);
  const list = publicResultKeys.list({ competitionId: row.fixture.competitionId });
  client.setQueryData(detail, null);
  client.setQueryData(list, { items: [], nextCursor: null });
  fireEvent.click(await screen.findByRole('button', { name: 'Publish final result' }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  expect(client.getQueryState(detail)?.isInvalidated).toBe(false);
  expect(client.getQueryState(list)?.isInvalidated).toBe(false);
  act(() =>
    resolve({
      matchId,
      latest: {
        ...latest,
        kind: 'published',
        revisionNo: 2,
        previousRevisionNo: 1,
        publishedAt: recordedAt,
      },
      visible: null,
      version: 2,
      updatedAt: recordedAt,
    }),
  );
  await waitFor(() => {
    expect(client.getQueryState(detail)?.isInvalidated).toBe(true);
    expect(client.getQueryState(list)?.isInvalidated).toBe(true);
  });
});

it('renders pending and failed dashboard states and retries without per-fixture result calls', async () => {
  await switchDemoRole('administrator');
  const dashboard = vi.spyOn(repositories.results, 'listAdminDashboard');
  const details = vi.spyOn(repositories.results, 'getAdminResult');
  let fail!: (error: Error) => void;
  dashboard.mockReturnValueOnce(
    new Promise((_, reject) => {
      fail = reject;
    }),
  );
  open('/admin/results');
  expect(await screen.findByText('Loading results')).toBeInTheDocument();
  act(() => fail(new RepositoryError('NETWORK_ERROR')));
  expect(
    await screen.findByRole('heading', { name: 'Could not load result information' }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('link', { name: /^Shaw – Diligentia/ })).toBeVisible();
  expect(dashboard).toHaveBeenCalledTimes(2);
  expect(details).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole('button', { name: 'College' })).toBeVisible());
  fireEvent.click(screen.getByRole('button', { name: 'College' }));
  fireEvent.click(screen.getByRole('option', { name: 'Shaw' }));
  await waitFor(() =>
    expect(dashboard).toHaveBeenLastCalledWith(expect.objectContaining({ collegeId: 'college-1' })),
  );
});

it('hides scoring controls when the approved profile is absent', async () => {
  await switchDemoRole('administrator');
  const page = await repositories.results.listAdminDashboard({ matchId: 'demo-match-1' });
  vi.spyOn(repositories.results, 'listAdminDashboard').mockResolvedValue({
    ...page,
    items: page.items.map((row) => ({
      ...row,
      profileStatus: 'missing',
      profileId: null,
      eligible: false,
    })),
  });
  vi.spyOn(repositories.results, 'listScoreProfiles').mockResolvedValue([]);
  open('/admin/results/demo-match-1');
  expect(await screen.findByText('No approved profile')).toBeVisible();
  expect(screen.queryByRole('spinbutton', { name: 'Home score' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Publish final result' })).not.toBeInTheDocument();
});

it('hides a cached dashboard when a later read is forbidden', async () => {
  await switchDemoRole('administrator');
  const dashboard = vi.spyOn(repositories.results, 'listAdminDashboard');
  const profile = vi.spyOn(repositories.profile, 'getProfile');
  const client = open('/admin/results');
  expect(await screen.findByRole('link', { name: /^Shaw – Diligentia/ })).toBeVisible();
  const profilesBeforeDenial = profile.mock.calls.length;
  dashboard.mockRejectedValue(new RepositoryError('FORBIDDEN'));
  await act(async () => client.invalidateQueries({ queryKey: ['admin'] }));
  expect(await screen.findByText('You do not have access to this result operation.')).toBeVisible();
  expect(screen.queryByRole('link', { name: /^Shaw – Diligentia/ })).not.toBeInTheDocument();
  await waitFor(() => expect(profile.mock.calls.length).toBeGreaterThan(profilesBeforeDenial));
});

it('denies direct dashboard reads and mutation attempts by students', async () => {
  await switchDemoRole('student');
  await expect(repositories.results.listAdminDashboard()).rejects.toMatchObject({
    code: 'FORBIDDEN',
  });
  await expect(
    repositories.results.saveMatchScore({
      matchId: 'demo-match-1',
      requestId: crypto.randomUUID(),
      expectedMatchVersion: 1,
      expectedResultVersion: 0,
      kind: 'draft',
      homeScore: 3,
      awayScore: 1,
    }),
  ).rejects.toMatchObject({ code: 'FORBIDDEN' });
});

it('reuses the confirmed request ID on retry and leaves failed changes unconfirmed', async () => {
  await switchDemoRole('administrator');
  const page = await repositories.results.listAdminDashboard({ matchId: 'demo-match-1' });
  vi.spyOn(repositories.results, 'listAdminDashboard').mockResolvedValue({
    ...page,
    items: page.items.map((row) => ({
      ...row,
      fixture: { ...row.fixture, status: 'live' },
      eligible: true,
    })),
  });
  const save = vi
    .spyOn(repositories.results, 'saveMatchScore')
    .mockRejectedValueOnce(new RepositoryError('NETWORK_ERROR'))
    .mockRejectedValueOnce(new RepositoryError('CONFLICT'));
  open('/admin/results/demo-match-1');
  fireEvent.change(await screen.findByLabelText('Home score'), { target: { value: '5' } });
  fireEvent.change(screen.getByLabelText('Away score'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Review provisional score' }));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('The connection failed.');
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  expect(save.mock.calls[0]?.[0]).toEqual(save.mock.calls[1]?.[0]);
  expect(screen.queryByText('Revision 1 saved.')).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled());
});
