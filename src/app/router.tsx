import { createBrowserRouter, Navigate } from 'react-router';
import { AuditLogPage } from '@/modules/audit/audit-log-page';
import { LoginPage } from '@/modules/auth/login-page';
import { POLICIES } from '@/modules/legal/policies';
import { SessionsPage } from '@/modules/account/sessions-page';
import { ProfilePage } from '@/modules/account/profile-page';
import { RolesPage } from '@/modules/users/roles-page';
import { CrashDetailPage, CrashReportsPage } from '@/modules/crashes/crash-reports-page';
import { RecentChangesPage } from '@/modules/content/recent-changes-page';
import { SeoHealthPage } from '@/modules/seo/seo-health-page';
import { AnalyticsPage } from '@/modules/insights/analytics-page';
import { DashboardPage as CustomDashboardPage, DashboardsPage } from '@/modules/insights/dashboards-page';
import { LinkSignInPage } from '@/modules/onboarding/link-sign-in-page';
import { SignInActivityPage } from '@/modules/security/sign-in-activity-page';
import { PolicyPage } from '@/modules/legal/policy-page';
import { ContentOverviewPage } from '@/modules/content/content-overview-page';
import { EntryEditorPage } from '@/modules/content/entry-editor-page';
import { EntryListPage } from '@/modules/content/entry-list-page';
import { MediaPage } from '@/modules/media/media-page';
import { PublishingPage } from '@/modules/publishing/publishing-page';
import { DashboardPage } from '@/modules/dashboard/dashboard-page';
import { LeadDetailPage } from '@/modules/leads/lead-detail-page';
import { CareerLeadsPage } from '@/modules/leads/career-leads-page';
import { LeadsPage } from '@/modules/leads/leads-page';
import { CrmPage } from '@/modules/automation/crm-page';
import { CampaignsPage } from '@/modules/campaigns/campaigns-page';
import { CallbacksPage } from '@/modules/callbacks/callbacks-page';
import { ChatbotPage } from '@/modules/chatbot/chatbot-page';
import { UsersPage } from '@/modules/users/users-page';
import { UserManualPage } from '@/modules/manual/user-manual-page';
import { useSessionStore } from '@/stores/session-store';
import { AppShell } from './layouts/app-shell';
import { visibleNavItems } from './navigation';
import { NotFound } from './not-found';
import { RouteErrorPage } from '@/components/error-page';
import { RequireAuth } from './require-auth';
import { RequirePermission } from './require-permission';

/** `/` opens the first screen this admin may use. */
function Home() {
  const me = useSessionStore((s) => s.me);
  const first = visibleNavItems(me)[0];
  return first ? <Navigate to={first.to} replace /> : <NoAccess />;
}

function NoAccess() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-lg font-semibold">No screens yet</h1>
      <p className="mt-2 text-sm text-muted">Your account has no roles. Ask a Super Admin to assign one.</p>
    </div>
  );
}

export const router = createBrowserRouter([
  // Any crash or missing chunk shows the error page instead of a blank screen.
  {
    errorElement: <RouteErrorPage />,
    children: [
  { path: '/login', element: <LoginPage /> },
  { path: '/auth/link', element: <LinkSignInPage /> },
  // Public policy pages (linked from the sign-in card and every footer).
  ...POLICIES.map((policy) => ({ path: policy.path, element: <PolicyPage policy={policy} /> })),
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Home /> },
          { path: 'dashboard', element: <RequirePermission permission="leads.read"><DashboardPage /></RequirePermission> },
          { path: 'leads', element: <RequirePermission permission="leads.read"><LeadsPage /></RequirePermission> },
          { path: 'career-leads', element: <RequirePermission permission="leads.read"><CareerLeadsPage /></RequirePermission> },
          { path: 'automation/crm', element: <RequirePermission permission="automation.manage"><CrmPage /></RequirePermission> },
          { path: 'campaigns', element: <RequirePermission permission="campaigns.read"><CampaignsPage /></RequirePermission> },
          { path: 'leads/:id', element: <RequirePermission permission="leads.read"><LeadDetailPage /></RequirePermission> },
          { path: 'callbacks', element: <RequirePermission permission="callbacks.read"><CallbacksPage /></RequirePermission> },
          { path: 'chatbot', element: <RequirePermission permission="chatbot.manage"><ChatbotPage /></RequirePermission> },
          { path: 'content', element: <RequirePermission permission="content.read"><ContentOverviewPage /></RequirePermission> },
          { path: 'content/:type', element: <RequirePermission permission="content.read"><EntryListPage /></RequirePermission> },
          { path: 'content/:type/:id', element: <RequirePermission permission="content.read"><EntryEditorPage /></RequirePermission> },
          { path: 'media', element: <RequirePermission permission="media.manage"><MediaPage /></RequirePermission> },
          { path: 'seo', element: <RequirePermission permission="content.read"><SeoHealthPage /></RequirePermission> },
          { path: 'publishing', element: <RequirePermission permission="content.read"><PublishingPage /></RequirePermission> },
          { path: 'account/profile', element: <ProfilePage /> },
          { path: 'crash-reports', element: <RequirePermission permission="audit.read"><CrashReportsPage /></RequirePermission> },
          { path: 'crash-reports/:id', element: <RequirePermission permission="audit.read"><CrashDetailPage /></RequirePermission> },
          { path: 'content/history', element: <RequirePermission permission="content.read"><RecentChangesPage /></RequirePermission> },
          { path: 'roles', element: <RequirePermission permission="users.read"><RolesPage /></RequirePermission> },
          { path: 'dashboards', element: <DashboardsPage /> },
          { path: 'dashboards/:id', element: <CustomDashboardPage /> },
          { path: 'analytics', element: <RequirePermission permission="analytics.read"><AnalyticsPage /></RequirePermission> },
          { path: 'account/sessions', element: <SessionsPage /> },
          { path: 'security/sign-in-activity', element: <RequirePermission permission="audit.read"><SignInActivityPage /></RequirePermission> },
          { path: 'users', element: <RequirePermission permission="users.read"><UsersPage /></RequirePermission> },
          { path: 'audit-log', element: <RequirePermission permission="audit.read"><AuditLogPage /></RequirePermission> },
          { path: 'manual', element: <UserManualPage /> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
    ],
  },
], {
  // Every route is under /admin (vite.config.ts `base`).
  basename: import.meta.env.BASE_URL.replace(/\/$/, ''),
});
