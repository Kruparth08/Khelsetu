import { Globe, LogIn, LogOut, Mail, Menu, Trophy, UserPlus, X } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAppContext } from '../../contexts/AppContext';
import { useAuth } from '../../contexts/AuthContext';
import { useApiHealth } from '../../hooks/useApiHealth';
import { cn } from '../../utils/cn';
import { StatusPill } from '../common/StatusPill';
import { NotificationBell } from '../common/NotificationBell';
import { ContextAssistantWidget } from '../common/ContextAssistantWidget';

const PUBLIC_NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/events', label: 'Events' },
  { to: '/leaderboards', label: 'Leaderboards' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/blogs', label: 'Blogs' },
  { to: '/sponsors', label: 'Sponsors' },
  { to: '/certificates/verify', label: 'Verify Cert' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

/**
 * Public/visitor application shell with full Section 3 header and footer links.
 */
export function MainLayout() {
  const { sidebarOpen, setSidebarOpen } = useAppContext();
  const { isAuthenticated, primaryRole, getDashboardPath, logout } = useAuth();
  const { loading, apiConnected, dbConnected } = useApiHealth();
  const navigate = useNavigate();

  const apiPillVariant = loading ? 'info' : apiConnected ? 'success' : 'error';
  const apiPillLabel = loading ? 'API Checking' : apiConnected ? 'API Online' : 'API Offline';
  const dbPillVariant = loading ? 'info' : dbConnected ? 'success' : 'warning';
  const dbPillLabel = loading ? 'DB Checking' : dbConnected ? 'DB Connected' : 'DB Pending';

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Toggle navigation menu"
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                <Trophy className="h-5 w-5" />
              </span>
              <div>
                <span className="text-base font-bold tracking-tight text-slate-900">
                  KHELSETU
                </span>
                <p className="hidden text-[11px] text-slate-500 sm:block">
                  Sports Event Management
                </p>
              </div>
            </Link>
          </div>

          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
            {PUBLIC_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            {isAuthenticated && (
              <Link
                to={getDashboardPath()}
                className="rounded-lg px-2.5 py-1.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
              >
                {primaryRole} Panel
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                <NotificationBell />
                <Link
                  to="/profile"
                  className="hidden rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
                >
                  Profile
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Register
                </Link>
              </>
            )}
          </div>
        </div>

        {sidebarOpen && (
          <nav
            className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden"
            aria-label="Mobile navigation"
          >
            <div className="flex flex-col gap-1">
              {PUBLIC_NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  {item.label}
                </NavLink>
              ))}
              {isAuthenticated && (
                <Link
                  to={getDashboardPath()}
                  onClick={() => setSidebarOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
                >
                  {primaryRole} Dashboard
                </Link>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-white">
              <Trophy className="h-5 w-5 text-emerald-400" />
              <span className="text-base font-bold tracking-tight">KHELSETU</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              End-to-end sports event discovery, verified organizer approvals, athlete
              registrations, volunteer shift coordination, and transparent event operations.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <StatusPill variant={apiPillVariant} label={apiPillLabel} />
              <StatusPill variant={dbPillVariant} label={dbPillLabel} />
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold tracking-wider text-white uppercase">
              Explore
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/events" className="hover:text-emerald-400">
                  Upcoming Events
                </Link>
              </li>
              <li>
                <Link to="/gallery" className="hover:text-emerald-400">
                  Event Gallery
                </Link>
              </li>
              <li>
                <Link to="/blogs" className="hover:text-emerald-400">
                  Community Blogs
                </Link>
              </li>
              <li>
                <Link to="/sponsors" className="hover:text-emerald-400">
                  Sponsors &amp; Partners
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-emerald-400">
                  About KhelSetu
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold tracking-wider text-white uppercase">
              Support &amp; Policies
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/faq" className="hover:text-emerald-400">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-emerald-400">
                  Contact &amp; Inquiries
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-emerald-400">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="hover:text-emerald-400">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/cancellation-policy" className="hover:text-emerald-400">
                  Cancellation &amp; Refund Policy
                </Link>
              </li>
              <li>
                <Link to="/system-status" className="hover:text-emerald-400">
                  System &amp; API Diagnostics
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <h3 className="mb-3 text-xs font-semibold tracking-wider text-white uppercase">
              Connect
            </h3>
            <p className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-emerald-400" />
              <span>support@khelsetu.in</span>
            </p>
            <p className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-emerald-400" />
              <span>Ahmedabad · Pune · Bengaluru</span>
            </p>
            <div className="flex gap-3 pt-2 text-xs text-slate-400">
              <a href="https://instagram.com" target="_blank" rel="noreferrer" className="hover:text-white">
                Instagram
              </a>
              <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="hover:text-white">
                LinkedIn
              </a>
              <a href="https://youtube.com" target="_blank" rel="noreferrer" className="hover:text-white">
                YouTube
              </a>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-800 px-4 py-4 text-center text-xs text-slate-500">
          © {new Date().getFullYear()} KhelSetu Sports Event Management Platform. Phase 1 Build.
        </div>
      </footer>
      <ContextAssistantWidget />
    </div>
  );
}
