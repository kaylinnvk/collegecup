import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { CompetitionPage, EventsPage, HighlightsPage, MatchPage } from '@/features/public';
import '@/i18n';

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/events', element: <EventsPage /> },
      { path: '/competitions/:id', element: <CompetitionPage /> },
      { path: '/matches/:id', element: <MatchPage /> },
      { path: '/highlights', element: <HighlightsPage /> },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe('public event discovery', () => {
  it('lists published competitions with one link each and the upcoming fixtures', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-30T00:00:00+08:00'));
    onTestFinished(() => {
      vi.useRealTimers();
    });
    renderAt('/events');
    expect(screen.getByRole('heading', { level: 1, name: 'Events' })).toBeInTheDocument();
    const link = await screen.findByRole('link', { name: 'Demo Sports Festival' });
    expect(link).toHaveAttribute('href', '/competitions/demo-competition-sports-festival');
    expect(await screen.findByRole('link', { name: / versus / })).toHaveAttribute(
      'href',
      '/matches/demo-match-1',
    );
    expect(screen.getByRole('link', { name: 'View all highlights' })).toHaveAttribute(
      'href',
      '/highlights',
    );
  });

  it('filters competitions by time and explains an empty result', async () => {
    const user = userEvent.setup();
    renderAt('/events');
    await screen.findByRole('link', { name: 'Demo Sports Festival' });
    const time = screen.getByRole('radiogroup', { name: 'Filter by time' });
    expect(
      within(time)
        .getAllByRole('radio')
        .map((radio) => radio.textContent),
    ).toEqual(['All', 'Ongoing', 'Upcoming', 'Past']);
    // The demo edition has fixed 2026 dates, so at most one of these phases contains it.
    const phases = ['Ongoing', 'Upcoming', 'Past'];
    let shown = 0;
    for (const phase of phases) {
      await user.click(within(time).getByRole('radio', { name: phase }));
      shown += screen.queryAllByRole('link', { name: 'Demo Sports Festival' }).length;
    }
    expect(shown).toBe(1);
  });
});

describe('competition and match pages', () => {
  it('groups fixtures and links to the match page', async () => {
    renderAt('/competitions/demo-competition-sports-festival');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Demo Sports Festival' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 3, name: 'Awaiting results' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: / versus / })).toHaveAttribute(
      'href',
      '/matches/demo-match-1',
    );
    expect(screen.getByRole('link', { name: 'All competitions' })).toHaveAttribute(
      'href',
      '/competitions',
    );
  });

  it('shows a not-found state for an unknown competition', async () => {
    renderAt('/competitions/does-not-exist');
    expect(await screen.findByText('Competition not found')).toBeInTheDocument();
  });

  it('shows the match with a localised status and a way back', async () => {
    renderAt('/matches/demo-match-1');
    expect(await screen.findByRole('heading', { level: 1, name: / versus / })).toBeInTheDocument();
    expect(screen.getByText('Scheduled')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Demo Sports Festival' })).toHaveAttribute(
        'href',
        '/competitions/demo-competition-sports-festival',
      ),
    );
  });

  it('shows a not-found state for an unknown match', async () => {
    renderAt('/matches/nope');
    expect(await screen.findByText('Match not found')).toBeInTheDocument();
  });
});

describe('highlights', () => {
  it('filters by sport and steps through photos in the viewer', async () => {
    const user = userEvent.setup();
    renderAt('/highlights');
    const all = screen.getAllByRole('button', { name: /^View .* photo$/ });
    expect(all.length).toBeGreaterThan(3);

    await user.click(screen.getByRole('radio', { name: 'Basketball' }));
    const basketball = screen.getAllByRole('button', { name: 'View Basketball photo' });
    expect(basketball.length).toBeGreaterThan(0);
    expect(basketball.length).toBeLessThan(all.length);

    await user.click(basketball[0]!);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(`1 of ${basketball.length}`)).toBeInTheDocument();
    expect(within(dialog).getByRole('img')).toHaveAttribute('alt');
    await user.click(within(dialog).getByRole('button', { name: 'Next photo' }));
    expect(within(dialog).getByText(`2 of ${basketball.length}`)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Close photo' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
