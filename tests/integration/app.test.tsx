import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { repositories } from '@/data/adapters';
import { EventsPage } from '@/features/events';
import { HomePage, LandingPage } from '@/features/student';
import '@/i18n';
function renderRoute(element: React.ReactNode) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider
        router={createMemoryRouter([{ path: '*', element }], { initialEntries: ['/'] })}
      />
    </QueryClientProvider>,
  );
}
describe('application integration', () => {
  it('pins Vitest to mock data independently of the local Vite environment', async () => {
    expect(import.meta.env.VITE_DATA_MODE).toBe('mock');
    await expect(repositories.events.listEvents()).resolves.toHaveLength(18);
  });

  it('renders the championship landing action', async () => {
    renderRoute(<LandingPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'COLLEGE CUP' })).toBeInTheDocument();
    expect(screen.getByText(/cuhk-shenzhen 2026\/2027/i)).toBeInTheDocument();
    expect(screen.getByText('OWN THE MOMENT.')).toBeInTheDocument();
    expect(screen.queryByText(/follow every match, every college/i)).not.toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: 'Dashboard' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /sign in/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Join the championship' })).not.toBeInTheDocument();
    expect(screen.queryByText(/college-personalized dashboard/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /rankings/i })).toBeInTheDocument();
    const recent = screen.getByRole('region', { name: 'Recent events' });
    expect(within(recent).getAllByRole('heading', { level: 3 })[0]).toHaveTextContent(
      '2026 College Basketball League',
    );
    expect(within(recent).getByRole('button', { name: 'Next event: 2026 Illumi Run' })).toBeInTheDocument();
  }, 15000);
  it('keeps the student overview sections in editorial order', () => {
    renderRoute(<HomePage />);
    const headings = screen
      .getAllByRole('heading', { level: 2 })
      .filter((heading) => heading.id.startsWith('dashboard-'))
      .map((heading) => heading.textContent);
    expect(headings).toEqual([
      'LIVE ARENA',
      'THE TABLE',
      'Upcoming matches',
      'Updates',
      'FROM THE SIDELINES',
    ]);
  });
  it('loads mock event navigation', async () => {
    renderRoute(<EventsPage />);
    await waitFor(() => expect(screen.getAllByText(/DEMO/).length).toBeGreaterThan(1));
    expect(screen.getAllByRole('link')).toHaveLength(18);
  });
});
