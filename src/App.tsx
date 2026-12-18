import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { Toaster } from '@/components/ui/overlay';
import { Skeleton } from '@/components/ui/primitives';
import { useAppStore } from '@/store/useAppStore';
import { FeedPage, PostDetailPage } from '@/pages/FeedPage';
import { ExplorePage } from '@/pages/ExplorePage';
import { ProjectDetailPage } from '@/pages/ProjectDetailPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { MessagesPage } from '@/pages/MessagesPage';
import { FeedbackDetailPage } from '@/pages/FeedbackDetailPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

// Workspace-heavy routes are code-split so the discovery surface loads first.
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const LeaderboardPage = lazy(() =>
  import('@/pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })),
);
const ModerationPage = lazy(() =>
  import('@/pages/ModerationPage').then((m) => ({ default: m.ModerationPage })),
);
const TesterDashboardPage = lazy(() =>
  import('@/pages/tester/Dashboard').then((m) => ({ default: m.TesterDashboardPage })),
);
const TesterTestsPage = lazy(() =>
  import('@/pages/tester/TestsPage').then((m) => ({ default: m.TesterTestsPage })),
);
const TesterWorkspacePage = lazy(() =>
  import('@/pages/tester/TestWorkspacePage').then((m) => ({ default: m.TesterWorkspacePage })),
);
const TesterApplicationsPage = lazy(() =>
  import('@/pages/tester/ApplicationsPage').then((m) => ({ default: m.TesterApplicationsPage })),
);
const TesterProgressPage = lazy(() =>
  import('@/pages/tester/ProgressPage').then((m) => ({ default: m.TesterProgressPage })),
);
const DeveloperDashboardPage = lazy(() =>
  import('@/pages/developer/Dashboard').then((m) => ({ default: m.DeveloperDashboardPage })),
);
const DeveloperProjectsPage = lazy(() =>
  import('@/pages/developer/ProjectsPage').then((m) => ({ default: m.DeveloperProjectsPage })),
);
const ProjectWizardPage = lazy(() =>
  import('@/pages/developer/ProjectWizardPage').then((m) => ({ default: m.ProjectWizardPage })),
);
const ManageProjectPage = lazy(() =>
  import('@/pages/developer/ManageProjectPage').then((m) => ({ default: m.ManageProjectPage })),
);
const DeveloperApplicationsPage = lazy(() =>
  import('@/pages/developer/ApplicationsPage').then((m) => ({
    default: m.DeveloperApplicationsPage,
  })),
);
const DeveloperFeedbackInboxPage = lazy(() =>
  import('@/pages/developer/FeedbackInboxPage').then((m) => ({
    default: m.DeveloperFeedbackInboxPage,
  })),
);

/** Keeps the <html> element in sync with the persisted theme preference. */
function ThemeSync() {
  const theme = useAppStore((state) => state.settings.theme);
  const reduceMotion = useAppStore((state) => state.settings.reduceMotion);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const apply = () => {
      const effective = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme;
      root.classList.remove('light', 'dark');
      root.classList.add(effective);
      root.style.colorScheme = effective;
    };

    apply();
    if (theme === 'system') media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.reduceMotion = reduceMotion ? 'true' : 'false';
  }, [reduceMotion]);

  return null;
}

/** Recomputes achievements once per app open (no background automation). */
function ProgressionSync() {
  const refresh = useAppStore((state) => state.refreshProgression);
  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeSync />
      <ProgressionSync />
      <AppRoutes />
      <Toaster />
    </BrowserRouter>
  );
}

/** Route table, exported separately so tests can mount it under MemoryRouter. */
export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route element={<AppShell />}>
        <Route path="/" element={<Navigate to="/feed" replace />} />
        <Route path="/feed" element={<FeedPage />} />
        <Route path="/feed/:postId" element={<PostDetailPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
        <Route path="/projects/:projectId/chat" element={<ProjectChatRedirect />} />
        <Route path="/users/:handle" element={<ProfilePage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/messages" element={<MessagesPage />} />
        <Route path="/messages/:conversationId" element={<MessagesPage />} />
        <Route path="/moderation" element={<ModerationPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/feedback/:feedbackId" element={<FeedbackDetailPage />} />

        <Route path="/developer" element={<DeveloperDashboardPage />} />
        <Route path="/developer/projects" element={<DeveloperProjectsPage />} />
        <Route path="/developer/projects/new" element={<ProjectWizardPage />} />
        <Route path="/developer/projects/:projectId" element={<ManageProjectPage />} />
        <Route path="/developer/projects/:projectId/edit" element={<ProjectWizardPage />} />
        <Route path="/developer/applications" element={<DeveloperApplicationsPage />} />
        <Route path="/developer/feedback" element={<DeveloperFeedbackInboxPage />} />

        <Route path="/tester" element={<TesterDashboardPage />} />
        <Route path="/tester/tests" element={<TesterTestsPage />} />
        <Route path="/tester/tests/:roundId" element={<TesterWorkspacePage />} />
        <Route path="/tester/applications" element={<TesterApplicationsPage />} />
        <Route path="/tester/progress" element={<TesterProgressPage />} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
    </Suspense>
  );
}

function RouteFallback() {
  return (
    <div className="mx-auto max-w-5xl space-y-3 p-4" aria-busy="true" aria-label="กำลังโหลด">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
      </div>
    </div>
  );
}

function ProjectChatRedirect() {
  const params = new URLSearchParams(window.location.search);
  params.set('tab', 'chat');
  return <Navigate to={{ pathname: window.location.pathname.replace(/\/chat$/, ''), search: `?${params.toString()}` }} replace />;
}
