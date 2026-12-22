import { LogOut, Settings, Shield, Trophy } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { StatusPill } from '../common/StatusPill';
import { NotificationBell } from '../common/NotificationBell';
import { ContextAssistantWidget } from '../common/ContextAssistantWidget';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../utils/cn';

const ROLE_ACCENTS = {
  Admin: {
    badge: 'bg-indigo-600',
    pill: 'info',
    subtitle: 'Platform Governance & RBAC',
  },
  Organizer: {
    badge: 'bg-emerald-600',
    pill: 'success',
    subtitle: 'Organizer Operations Workspace',
  },
  Participant: {
    badge: 'bg-sky-600',
    pill: 'info',
    subtitle: 'Athlete & Participant Portal',
  },
  Volunteer: {
    badge: 'bg-amber-600',
    pill: 'warning',
    subtitle: 'Volunteer Shift Workspace',
  },
};

/**
 * Role-specific authenticated shell wrapping Admin, Organizer, Participant, and Volunteer dashboards.
 */
export function DashboardLayout({ roleLabel, navItems = [] }) {
  const { user, primaryRole, logout } = useAuth();
  const navigate = useNavigate();

  const effectiveRole = roleLabel || primaryRole || 'User';
  const theme = ROLE_ACCENTS[effectiveRole] || ROLE_ACCENTS.Organizer;

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link to="/" className="flex items-center gap-2.5">
              <span
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-lg text-white shadow-xs',
                  theme.badge
                )}
              >
                <Trophy className="h-5 w-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold tracking-tight text-slate-900">
                    KHELSETU
                  </span>
                  <StatusPill variant={theme.pill} label={effectiveRole} />
                </div>
                <p className="hidden text-xs text-slate-500 sm:block">{theme.subtitle}</p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <NotificationBell />
            <Link
              to="/profile"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{user?.firstName || 'Profile'}</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
        <aside className="w-full shrink-0 lg:w-60">
          <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
            <div className="mb-3 flex items-center gap-2.5 border-b border-slate-100 px-2 pb-3">
              {user?.profilePhoto ? (
                <img
                  src={user.profilePhoto}
                  alt={user.fullName}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                  {user?.firstName?.[0]}
                  {user?.lastName?.[0]}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{user?.fullName}</p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>

            <nav className="flex flex-wrap gap-1 lg:flex-col" aria-label={`${effectiveRole} menu`}>
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to="/profile"
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  )
                }
              >
                Profile &amp; Security
              </NavLink>
            </nav>

            <div className="mt-3 border-t border-slate-100 pt-3">
              <Link
                to="/"
                className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              >
                <Shield className="h-3.5 w-3.5" />
                Public Overview
              </Link>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
      <ContextAssistantWidget />
    </div>
  );
}
