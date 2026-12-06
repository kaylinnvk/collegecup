import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { DashboardAnnouncementsPage, DashboardStandingsPage, HomePage } from '@/features/student';
import '@/i18n';

function renderDashboard(path: '/home/standings' | '/home/announcements') {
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
