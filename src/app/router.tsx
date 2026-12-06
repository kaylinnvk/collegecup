import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { CollegePage, CollegesPage, RankingsPage } from '@/features/championship';
import { EventDetailPage, EventsPlaceholder } from '@/features/events';
import { CompetitionPage, EventsPage, HighlightsPage, MatchPage } from '@/features/public';
import {
  AccountAccessPage,
  AccountHomePage,
  AdminAffiliationsPage,
  AdminOverviewPage,
  CatalogManagementPage,
  CompetitionManagementPage,
  DashboardAnnouncementsPage,
  DashboardStandingsPage,
  FixtureManagementPage,
  HomePage,
  LiveMatchesPage,
  ImpactPage,
  LandingPage,
  ProfilePage,
  ResultDashboardPage,
  ResultDetailPage,
  StudentPlaceholder,
} from '@/features/student';
import { isMockMode } from '@/data/adapters';
import { DesignSystemPage } from './DesignSystemPage';
import { RoleGuard } from './RoleGuard';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/login', element: <AccountAccessPage key="login" /> },
      { path: '/register', element: <AccountAccessPage key="register" register /> },
      {
        element: (
          <RoleGuard>
            <Outlet />
          </RoleGuard>
        ),
        children: [
          {
            path: '/home',
            element: isMockMode ? <HomePage /> : <AccountHomePage />,
            children: [
              { index: true, element: null },
              { path: 'matches', element: <LiveMatchesPage /> },
              { path: 'standings', element: <DashboardStandingsPage /> },
              { path: 'college', element: <StudentPlaceholder routeKey="college" /> },
              { path: 'highlights', element: <StudentPlaceholder routeKey="highlights" /> },
              { path: 'announcements', element: <DashboardAnnouncementsPage /> },
              { path: 'account', element: <StudentPlaceholder routeKey="account" /> },
              { path: 'settings', element: <StudentPlaceholder routeKey="settings" /> },
            ],
          },
          { path: '/announcements', element: <Navigate to="/home/announcements" replace /> },
          { path: '/onboarding', element: <ProfilePage onboarding /> },
          { path: '/profile', element: <ProfilePage /> },
          { path: '/my-impact', element: <ImpactPage /> },
        ],
      },
      { path: '/events', element: <Navigate to="/competitions" replace /> },
      { path: '/events/:id', element: <EventDetailPage /> },
      { path: '/events/:id/register', element: <EventsPlaceholder routeKey="register" /> },
      { path: '/competitions', element: <EventsPage /> },
      { path: '/competitions/:id', element: <CompetitionPage /> },
      { path: '/matches/:id', element: <MatchPage /> },
      { path: '/highlights', element: <HighlightsPage /> },
      { path: '/organizer', element: <EventsPlaceholder routeKey="organizer" /> },
      { path: '/organizer/events/new', element: <EventsPlaceholder routeKey="new" /> },
      { path: '/organizer/events/:id', element: <EventsPlaceholder routeKey="manage" /> },
      {
        element: (
          <RoleGuard allow={['administrator']}>
            <Outlet />
          </RoleGuard>
        ),
        children: [
          { path: '/admin/events', element: <EventsPlaceholder routeKey="admin" /> },
          { path: '/admin/competitions', element: <CompetitionManagementPage /> },
          { path: '/admin/catalog', element: <CatalogManagementPage /> },
          { path: '/admin/matches', element: <FixtureManagementPage /> },
          { path: '/admin/results', element: <ResultDashboardPage /> },
          { path: '/admin/results/:matchId', element: <ResultDetailPage /> },
          { path: '/admin', element: <AdminOverviewPage /> },
          { path: '/admin/standings', element: <StudentPlaceholder routeKey="adminStandings" /> },
          { path: '/admin/moments', element: <StudentPlaceholder routeKey="adminMoments" /> },
          { path: '/admin/users', element: <AdminAffiliationsPage /> },
        ],
      },
      { path: '/rankings', element: <Navigate to="/standings" replace /> },
      { path: '/standings', element: <RankingsPage /> },
      { path: '/colleges', element: <CollegesPage /> },
      { path: '/colleges/:slug', element: <CollegePage /> },
      { path: '/dev/design-system', element: <DesignSystemPage /> },
      {
        path: '*',
        element: (
          <PageContainer>
            <SectionHeading
              title="404"
              description="This route is not part of the current foundation."
            />
          </PageContainer>
        ),
      },
    ],
  },
]);
