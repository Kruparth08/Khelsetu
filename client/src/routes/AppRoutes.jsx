import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { DashboardLayout } from '../components/layouts/DashboardLayout';
import { MainLayout } from '../components/layouts/MainLayout';
import { useAuth } from '../contexts/AuthContext';
import { AdminAuditLogsPage } from '../pages/admin/AdminAuditLogsPage';
import { AdminCategoriesPage } from '../pages/admin/AdminCategoriesPage';
import { AdminContentPage } from '../pages/admin/AdminContentPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminEventBibPage } from '../pages/admin/AdminEventBibPage';
import { AdminEventOperationsPage } from '../pages/admin/AdminEventOperationsPage';
import { AdminEventsPage } from '../pages/admin/AdminEventsPage';
import { AdminEventResultsAndMediaPage } from '../pages/admin/AdminEventResultsAndMediaPage';
import { AdminFinancePage } from '../pages/admin/AdminFinancePage';
import { AdminReportsPage } from '../pages/admin/AdminReportsPage';
import { AdminSettingsPage } from '../pages/admin/AdminSettingsPage';
import { AdminUsersPage } from '../pages/admin/AdminUsersPage';
import { NotificationsAndSupportPage } from '../pages/common/NotificationsAndSupportPage';
import { AiIntelligencePage } from '../pages/common/AiIntelligencePage';
import { ProfileSettingsPage } from '../pages/common/ProfileSettingsPage';
import { OrganizerDashboardPage } from '../pages/organizer/OrganizerDashboardPage';
import { OrganizerEventManagePage } from '../pages/organizer/OrganizerEventManagePage';
import { OrganizerEventsPage } from '../pages/organizer/OrganizerEventsPage';
import { OrganizerProfilePage } from '../pages/organizer/OrganizerProfilePage';
import { OrganizerReportsPage } from '../pages/organizer/OrganizerReportsPage';
import { EventWizardPage } from '../pages/organizer/EventWizardPage';
import { ParticipantDashboardPage } from '../pages/participant/ParticipantDashboardPage';
import { ParticipantProfilePage } from '../pages/participant/ParticipantProfilePage';
import { ParticipantRegistrationDetailPage } from '../pages/participant/ParticipantRegistrationDetailPage';
import { ParticipantTeamsPage } from '../pages/participant/ParticipantTeamsPage';
import { VolunteerProfilePage } from '../pages/volunteer/VolunteerProfilePage';
import { AboutPage } from '../pages/public/AboutPage';
import { BlogDetailPage } from '../pages/public/BlogDetailPage';
import { BlogsPage } from '../pages/public/BlogsPage';
import { CertificateVerifyPage } from '../pages/public/CertificateVerifyPage';
import { ContactPage } from '../pages/public/ContactPage';
import { EventDetailsPage } from '../pages/public/EventDetailsPage';
import { EventsPage } from '../pages/public/EventsPage';
import { FaqPage } from '../pages/public/FaqPage';
import { ForgotPasswordPage } from '../pages/public/ForgotPasswordPage';
import { FoundationLandingPage } from '../pages/public/FoundationLandingPage';
import { GalleryPage } from '../pages/public/GalleryPage';
import { HomePage } from '../pages/public/HomePage';
import { LeaderboardsPage } from '../pages/public/LeaderboardsPage';
import { LoginPage } from '../pages/public/LoginPage';
import { NotFoundPage } from '../pages/public/NotFoundPage';
import { PolicyPage } from '../pages/public/PolicyPage';
import { RegisterPage } from '../pages/public/RegisterPage';
import { ResetPasswordPage } from '../pages/public/ResetPasswordPage';
import { SponsorsPage } from '../pages/public/SponsorsPage';
import { VerifyEmailPage } from '../pages/public/VerifyEmailPage';
import { VolunteerDashboardPage } from '../pages/volunteer/VolunteerDashboardPage';
import { GuestRoute } from './GuestRoute';
import { ProtectedRoute } from './ProtectedRoute';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/events', label: 'Events & Approvals' },
  { to: '/admin/finance', label: 'Payments & Refunds' },
  { to: '/admin/reports', label: 'Reports & Analytics' },
  { to: '/admin/intelligence', label: 'AI Intelligence' },
  { to: '/admin/users', label: 'Users & RBAC' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/content', label: 'Sponsors, Gallery & Blogs' },
  { to: '/admin/settings', label: 'Feedback & Settings' },
  { to: '/admin/audit-logs', label: 'Audit Logs' },
  { to: '/notifications', label: 'Notifications & Support' },
];

const ORGANIZER_NAV = [
  { to: '/organizer', label: 'Dashboard', end: true },
  { to: '/organizer/events', label: 'My Events' },
  { to: '/organizer/events/new', label: 'Create Event Wizard' },
  { to: '/organizer/reports', label: 'Reports & Analytics' },
  { to: '/organizer/intelligence', label: 'AI Intelligence' },
  { to: '/organizer/profile', label: 'Organization Profile' },
  { to: '/notifications', label: 'Notifications & Support' },
];
const PARTICIPANT_NAV = [
  { to: '/participant', label: 'Dashboard', end: true },
  { to: '/participant/teams', label: 'Teams & Invites' },
  { to: '/participant/profile', label: 'Athlete Profile' },
  { to: '/notifications', label: 'Notifications & Support' },
  { to: '/events', label: 'Browse Events' },
];
const VOLUNTEER_NAV = [
  { to: '/volunteer', label: 'Volunteer Home', end: true },
  { to: '/volunteer/profile', label: 'Volunteer Profile' },
  { to: '/notifications', label: 'Notifications & Support' },
];

function ProfileShell() {
  const { primaryRole, getDashboardPath } = useAuth();
  const homePath = getDashboardPath();
  const navItems =
    primaryRole === 'Admin'
      ? ADMIN_NAV
      : homePath !== '/'
        ? [{ to: homePath, label: `${primaryRole} Home`, end: true }]
        : [];
  return <DashboardLayout roleLabel={primaryRole || 'User'} navItems={navItems} />;
}

/**
 * Top-level Phase 1 router covering Visitor/Public Website, Auth/RBAC, and Role Workspaces.
 */
export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:slug" element={<EventDetailsPage />} />
          <Route path="/blogs" element={<BlogsPage />} />
          <Route path="/blogs/:slug" element={<BlogDetailPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/leaderboards" element={<LeaderboardsPage />} />
          <Route path="/certificates/verify" element={<CertificateVerifyPage />} />
          <Route path="/sponsors" element={<SponsorsPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/terms" element={<PolicyPage type="terms" />} />
          <Route path="/privacy-policy" element={<PolicyPage type="privacy" />} />
          <Route path="/cancellation-policy" element={<PolicyPage type="cancellation" />} />
          <Route path="/system-status" element={<FoundationLandingPage />} />

          <Route
            path="/login"
            element={
              <GuestRoute>
                <LoginPage />
              </GuestRoute>
            }
          />
          <Route
            path="/register"
            element={
              <GuestRoute>
                <RegisterPage />
              </GuestRoute>
            }
          />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route
          element={
            <ProtectedRoute>
              <ProfileShell />
            </ProtectedRoute>
          }
        >
          <Route path="/profile" element={<ProfileSettingsPage />} />
          <Route path="/notifications" element={<NotificationsAndSupportPage />} />
        </Route>

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['Admin']}>
              <DashboardLayout roleLabel="Admin" navItems={ADMIN_NAV} />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="events" element={<AdminEventsPage />} />
          <Route path="events/:id/bibs" element={<AdminEventBibPage />} />
          <Route path="events/:id/operations" element={<AdminEventOperationsPage />} />
          <Route path="events/:id/results-media" element={<AdminEventResultsAndMediaPage />} />
          <Route path="finance" element={<AdminFinancePage />} />
          <Route path="reports" element={<AdminReportsPage />} />
          <Route path="intelligence" element={<AiIntelligencePage role="admin" />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="categories" element={<AdminCategoriesPage />} />
          <Route path="content" element={<AdminContentPage />} />
          <Route path="settings" element={<AdminSettingsPage />} />
          <Route path="audit-logs" element={<AdminAuditLogsPage />} />
        </Route>

        <Route
          path="/organizer"
          element={
            <ProtectedRoute allowedRoles={['Organizer']}>
              <DashboardLayout roleLabel="Organizer" navItems={ORGANIZER_NAV} />
            </ProtectedRoute>
          }
        >
          <Route index element={<OrganizerDashboardPage />} />
          <Route path="events" element={<OrganizerEventsPage />} />
          <Route path="events/new" element={<EventWizardPage />} />
          <Route path="events/:id/edit" element={<EventWizardPage />} />
          <Route path="events/:id/manage" element={<OrganizerEventManagePage />} />
          <Route path="reports" element={<OrganizerReportsPage />} />
          <Route path="intelligence" element={<AiIntelligencePage role="organizer" />} />
          <Route path="profile" element={<OrganizerProfilePage />} />
        </Route>

        <Route
          path="/participant"
          element={
            <ProtectedRoute allowedRoles={['Participant']}>
              <DashboardLayout roleLabel="Participant" navItems={PARTICIPANT_NAV} />
            </ProtectedRoute>
          }
        >
          <Route index element={<ParticipantDashboardPage />} />
          <Route path="registrations/:id" element={<ParticipantRegistrationDetailPage />} />
          <Route path="teams" element={<ParticipantTeamsPage />} />
          <Route path="profile" element={<ParticipantProfilePage />} />
        </Route>

        <Route
          path="/volunteer"
          element={
            <ProtectedRoute allowedRoles={['Volunteer']}>
              <DashboardLayout roleLabel="Volunteer" navItems={VOLUNTEER_NAV} />
            </ProtectedRoute>
          }
        >
          <Route index element={<VolunteerDashboardPage />} />
          <Route path="profile" element={<VolunteerProfilePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
