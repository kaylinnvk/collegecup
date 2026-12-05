import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { COLLEGES } from '@/constants/product';
import { repositories } from '@/data/adapters';
import { switchDemoRole } from '@/data/adapters/mock';
import { CompetitionPage, MatchPage } from '@/features/public';
import '@/i18n';

const competitionId = 'demo-competition-sports-festival';
const requestId = () => crypto.randomUUID();
let created = 0;

/** Creates a published, completed fixture with a published 4–1 result and returns its id. */
async function publishedResult() {
  await switchDemoRole('administrator');
  const fields = {
    competitionSportId: 'demo-open-slot',
    homeCollegeId: COLLEGES[0]!.id,
    awayCollegeId: COLLEGES[1]!.id,
    scheduledAt: '2026-12-02T14:00:00+08:00',
    venue: null,
  };
  const draft = await repositories.admin.createMatch({
    ...fields,
    competitionId,
    fixtureKey: `public-score-${(created += 1)}`,
    requestId: requestId(),
  });
  const published = await repositories.admin.updateMatch({
    ...fields,
    id: draft.id,
    expectedVersion: draft.version,
    visibility: 'published',
    requestId: requestId(),
  });
  const completed = await repositories.admin.updateMatchStatus({
    id: published.id,
    expectedVersion: published.version,
    status: 'completed',
    reason: 'Public score test',
    requestId: requestId(),
  });
  const version = { matchId: completed.id, expectedMatchVersion: completed.version };
  const score = await repositories.results.saveMatchScore({
    ...version,
    expectedResultVersion: 0,
    requestId: requestId(),
    kind: 'draft',
    homeScore: 4,
    awayScore: 1,
  });
  await repositories.results.publishMatchResult({
    ...version,
    expectedResultVersion: score.version,
    revisionNo: score.latest.revisionNo,
    requestId: requestId(),
  });
  await switchDemoRole('student');
  return completed.id;
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/competitions/:id', element: <CompetitionPage /> },
      { path: '/matches/:id', element: <MatchPage /> },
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
}

afterEach(async () => switchDemoRole('student'));

describe('published scores on public pages', () => {
  it('shows the score on the competition page and the match page', async () => {
    await publishedResult();

    renderAt(`/competitions/${competitionId}`);
    expect(await screen.findByText('4 – 1')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Completed' })).toBeInTheDocument();
  });

  it('shows the score on the match page', async () => {
    const matchId = await publishedResult();
    renderAt(`/matches/${matchId}`);
    expect(await screen.findByText('4 – 1')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });

  it('leaves the score out while nothing is published', async () => {
    renderAt('/matches/demo-match-1');
    expect(await screen.findByText('Scheduled')).toBeInTheDocument();
    expect(screen.queryByText(/\d – \d/)).not.toBeInTheDocument();
  });
});
