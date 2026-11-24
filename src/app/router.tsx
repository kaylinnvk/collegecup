import { createBrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { CollegePage, CollegesPage, RankingsPage } from '@/features/championship';
import { EventDetailPage, EventsPage, EventsPlaceholder } from '@/features/events';
import {
  AdminOverviewPage,
  HomePage,
  ImpactPage,
  LandingPage,
  StudentPlaceholder,
} from '@/features/student';
import { DesignSystemPage } from './DesignSystemPage';
import { PageContainer, SectionHeading } from '@/components/layout/PageContainer';

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/home', element: <HomePage /> },
      { path: '/login', element: <StudentPlaceholder routeKey="login" /> },
      { path: '/register', element: <StudentPlaceholder routeKey="register" /> },
      { path: '/onboarding', element: <StudentPlaceholder routeKey="onboarding" /> },
      { path: '/profile', element: <StudentPlaceholder routeKey="profile" /> },
      { path: '/my-impact', element: <ImpactPage /> },
      { path: '/events', element: <EventsPage /> },
      { path: '/events/:id', element: <EventDetailPage /> },
      { path: '/events/:id/register', element: <EventsPlaceholder routeKey="register" /> },
      { path: '/organizer', element: <EventsPlaceholder routeKey="organizer" /> },
      { path: '/organizer/events/new', element: <EventsPlaceholder routeKey="new" /> },
      { path: '/organizer/events/:id', element: <EventsPlaceholder routeKey="manage" /> },
      { path: '/admin/events', element: <EventsPlaceholder routeKey="admin" /> },
      { path: '/admin', element: <AdminOverviewPage /> },
      { path: '/admin/standings', element: <StudentPlaceholder routeKey="adminStandings" /> },
      { path: '/admin/moments', element: <StudentPlaceholder routeKey="adminMoments" /> },
      { path: '/admin/users', element: <StudentPlaceholder routeKey="adminUsers" /> },
      { path: '/rankings', element: <RankingsPage /> },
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
