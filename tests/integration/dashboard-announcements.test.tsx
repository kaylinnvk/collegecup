import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { COLLEGES } from '@/constants/product';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { repositories } from '@/data/adapters';
import {
  DashboardAnnouncementsPage,
  DashboardStandingsPage,
  HomePage,
  ProfilePage,
} from '@/features/student';
import type { Ranking } from '@/types/domain';
import '@/i18n';

function renderDashboard(path: '/home' | '/home/standings' | '/home/announcements') {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider
        router={createMemoryRouter(
          [
            {
              path: '/home',
              element: <HomePage />,
              children: [
                { path: 'standings', element: <DashboardStandingsPage /> },
                { path: 'announcements', element: <DashboardAnnouncementsPage /> },
              ],
            },
          ],
          { initialEntries: [path] },
        )}
      />
    </QueryClientProvider>,
  );
}

function renderPublicLayout() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider
        router={createMemoryRouter(
          [{ path: '/', element: <PublicLayout />, children: [{ index: true, element: <div /> }] }],
          { initialEntries: ['/'] },
        )}
      />
    </QueryClientProvider>,
  );
}

async function mockProfileWithMismatchedShawIds(overrideRankings?: Ranking[]) {
  const profile = await repositories.profile.getProfile();
  const rankings = await repositories.championship.getRankings();
  const profileCollegeId = 'production-shaw-id';
  vi.spyOn(repositories.profile, 'getProfile').mockResolvedValue({
    ...profile,
    collegeId: profileCollegeId,
  });
  vi.spyOn(repositories.profile, 'listColleges').mockResolvedValue(
    COLLEGES.map((college) =>
      college.slug === 'shaw' ? { ...college, id: profileCollegeId } : college,
    ),
  );
  vi.spyOn(repositories.championship, 'getRankings').mockResolvedValue(
    overrideRankings ??
      rankings.map((ranking) => ({
        ...ranking,
        college: { ...ranking.college, id: `fixture-${ranking.college.slug}` },
      })),
  );
}

describe('dashboard standings', () => {
  it("shows the college's point changes with the ranking before and after", async () => {
    renderDashboard('/home/standings');
    const feed = await screen.findByRole('region', { name: 'Points & ranking' }, { timeout: 5000 });
    expect(within(feed).getByText('86.8')).toBeInTheDocument();
    expect(within(feed).getByText('+15.5 since 2 Nov')).toBeInTheDocument();

    const rows = within(feed).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Volunteer service');
    expect(within(rows[0]!).getByText('Rank unchanged at 1')).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('Moved above Diligentia');
    expect(within(rows[1]!).getByText('Up from rank 2 to 1')).toBeInTheDocument();
    expect(rows[2]).toHaveTextContent('Score correction');
    expect(rows[2]).toHaveTextContent('-1.5');
    expect(within(rows[2]!).getByText('Down from rank 1 to 2')).toBeInTheDocument();
    expect(within(feed).getByText('Diligentia moved above Shaw')).toBeInTheDocument();

    const table = screen.getByRole('region', { name: 'THE TABLE' });
    expect(within(table).getAllByRole('listitem')).toHaveLength(8);
  }, 15000);

  it('resolves affiliated identity by slug across the dashboard', async () => {
    await mockProfileWithMismatchedShawIds();
    renderDashboard('/home');

    expect(await screen.findByRole('heading', { name: 'Shaw' })).toBeInTheDocument();
    expect(within(screen.getByRole('complementary')).getByText('Shaw')).toBeInTheDocument();
    await waitFor(() =>
      expect(document.querySelector('.dashboard-standing-rows li.is-own')).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole('link', { name: 'Standings' }));
    const feed = await screen.findByRole('region', { name: 'Points & ranking' });
    expect(within(feed).getByText('Shaw')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Announcements' }));
    expect(
      await screen.findByText('Shaw volunteers needed for Lantern Night Run'),
    ).toBeInTheDocument();
  }, 15000);

  it('keeps college identity visible when rankings are unavailable', async () => {
    await mockProfileWithMismatchedShawIds([]);

    renderDashboard('/home');

    expect(await screen.findByRole('heading', { name: 'Shaw' })).toBeInTheDocument();
  }, 15000);

  it('offers profile completion when the account has no affiliation', async () => {
    const profile = await repositories.profile.getProfile();
    vi.spyOn(repositories.profile, 'getProfile').mockResolvedValue({
      ...profile,
      collegeId: null,
    });

    renderDashboard('/home');

    expect(await screen.findByRole('link', { name: 'Complete your profile' })).toHaveAttribute(
      'href',
      '/profile',
    );
  }, 15000);
});

describe('public account identity', () => {
  it('uses the profile-resolved college for the navbar avatar and dropdown', async () => {
    await mockProfileWithMismatchedShawIds();
    renderPublicLayout();

    const trigger = await screen.findByRole('button', { name: 'Profile' });
    await waitFor(() => expect(trigger.querySelector('.profile-avatar img')).toBeInTheDocument());
    fireEvent.click(trigger);

    expect(await screen.findByText('College affiliation · Shaw')).toBeInTheDocument();
  }, 15000);
});

describe('dashboard announcements', () => {
  it('lists university and own-college notices, newest first', async () => {
    renderDashboard('/home/announcements');
    const page = await screen.findByRole('region', { name: 'Announcements' }, { timeout: 5000 });
    // College notices appear once the profile's college has loaded.
    await within(page).findByText('Shaw volunteers needed for Lantern Night Run');
    const titles = within(page)
      .getAllByRole('button')
      .map((button) => button.querySelector('strong')?.textContent);
    expect(titles[0]).toBe('Registration open: Winter Badminton Open');
    expect(titles).toContain('Shaw volunteers needed for Lantern Night Run');
    expect(titles).not.toContain('Diligentia football training moved');
    expect(screen.queryByRole('region', { name: 'Points & ranking' })).not.toBeInTheDocument();
  }, 15000);
});

describe('profile affiliation', () => {
  it('preselects the currently verified college in the profile dropdown', async () => {
    await mockProfileWithMismatchedShawIds();

    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RouterProvider
          router={createMemoryRouter([{ path: '/profile', element: <ProfilePage onboarding /> }], {
            initialEntries: ['/profile'],
          })}
        />
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Verified college · Shaw')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Choose a college' })).toHaveTextContent(
      'Shaw',
    );
    expect(screen.getByRole('button', { name: 'Confirm college' })).toBeDisabled();
  }, 15000);

  it('persists a college selection through the profile repository and refreshes the profile query', async () => {
    const profile = await repositories.profile.getProfile();
    const shaw = COLLEGES.find(({ slug }) => slug === 'shaw');
    if (!shaw) throw new Error('Shaw must exist in the college directory.');
    const initial = {
      ...profile,
      collegeId: null,
      affiliationVerifiedAt: null,
    };
    const updated = {
      ...initial,
      collegeId: shaw.id,
      affiliationVerifiedAt: '2026-12-06T00:00:00.000Z',
      version: initial.version + 1,
    };
    const getProfile = vi
      .spyOn(repositories.profile, 'getProfile')
      .mockResolvedValueOnce(initial)
      .mockResolvedValue(updated);
    const requestAffiliation = vi
      .spyOn(repositories.profile, 'requestAffiliation')
      .mockResolvedValue(updated);
    vi.spyOn(repositories.profile, 'listColleges').mockResolvedValue(COLLEGES);

    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RouterProvider
          router={createMemoryRouter([{ path: '/profile', element: <ProfilePage onboarding /> }], {
            initialEntries: ['/profile'],
          })}
        />
      </QueryClientProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Choose a college' }));
    fireEvent.click(screen.getByRole('option', { name: 'Shaw' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm college' }));

    expect(await screen.findByRole('status')).toHaveTextContent('You have joined Shaw.');
    expect(screen.getByRole('link', { name: 'Continue to dashboard' })).toHaveAttribute(
      'href',
      '/home',
    );
    expect(screen.queryByRole('button', { name: 'Confirm college' })).not.toBeInTheDocument();
    await waitFor(() => expect(getProfile).toHaveBeenCalledTimes(2));
    expect(requestAffiliation.mock.calls[0]?.[0]).toMatchObject({
      id: profile.id,
      collegeId: shaw.id,
      expectedVersion: profile.version,
    });
  }, 15000);
});

afterEach(() => vi.restoreAllMocks());
