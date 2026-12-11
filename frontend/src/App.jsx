import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AuthPage from './pages/AuthPage.jsx';
import HomePage from './pages/HomePage.jsx';
import OrganizerDashboard from './pages/OrganizerDashboard.jsx';
import ParticipantDashboard from './pages/ParticipantDashboard.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import VolunteerDashboard from './pages/VolunteerDashboard.jsx';

const ROLE_TABS = {
  Admin: [
    ['dashboard', 'Admin Dashboard'],
    ['approvals', 'Approval Requests'],
    ['events', 'Manage Events'],
    ['categories', 'Categories & Subcategories'],
    ['participants', 'Manage Participants'],
    ['volunteers', 'Manage Volunteers'],
    ['sponsors', 'Manage Sponsors'],
    ['payments', 'Event Payments'],
    ['reports', 'Event Reports'],
    ['profile', 'View Profile'],
  ],
  Organizer: [
    ['dashboard', 'Organizer Dashboard'],
    ['my-events', 'My Events & Workspace'],
    ['reports', 'Event Reports'],
    ['profile', 'View Profile'],
  ],
  Participant: [
    ['dashboard', 'Participant Dashboard'],
    ['browse', 'Browse Events'],
    ['registrations', 'My Registrations'],
    ['payments', 'My Payments'],
    ['certificates', 'My Certificates'],
    ['profile', 'View Profile'],
  ],
  Volunteer: [
    ['dashboard', 'Volunteer Dashboard'],
    ['available', 'Available Events'],
    ['assignments', 'My Assignments & Attendance'],
    ['profile', 'View Profile'],
  ],
};

function MainShell() {
  const { user, loading, logout } = useAuth();
  const [view, setView] = useState('home'); // 'home' | 'auth' | 'dashboard'
  const [activeRole, setActiveRole] = useState('Participant');
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    if (user?.roles?.length > 0) {
      setActiveRole(user.roles[0]);
      setActiveTab('dashboard');
      if (view === 'auth') {
        setView('dashboard');
      }
    } else if (!loading && view === 'dashboard') {
      setView('home');
    }
  }, [user, loading]);

  function scrollToSection(id) {
    if (view !== 'home') {
      setView('home');
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 60);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600 font-medium">
        Loading KhelSetu...
      </div>
    );
  }

  if (view === 'auth' && !user) {
    return <AuthPage onBrowsePublic={() => setView('home')} />;
  }

  // Home / Landing Page with full Navigation Bar
  if (view === 'home' || !user) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <button
              onClick={() => scrollToSection('home-hero')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-indigo-700 text-sm font-black text-white shadow-sm">
                KS
              </div>
              <div>
                <span className="text-lg font-extrabold tracking-tight text-slate-900">KhelSetu</span>
                <span className="ml-2 hidden rounded-full bg-orange-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-600 sm:inline-block">
                  Sports Events
                </span>
              </div>
            </button>

            <nav className="hidden items-center gap-6 text-xs font-bold text-slate-600 md:flex">
              <button onClick={() => scrollToSection('home-hero')} className="hover:text-orange-600">
                Home
              </button>
              <button onClick={() => scrollToSection('upcoming-events')} className="hover:text-orange-600">
                Events
              </button>
              <button onClick={() => scrollToSection('categories')} className="hover:text-orange-600">
                Categories
              </button>
              <button onClick={() => scrollToSection('how-it-works')} className="hover:text-orange-600">
                How It Works
              </button>
              <button onClick={() => scrollToSection('for-organizers')} className="hover:text-orange-600">
                For Organizers
              </button>
            </nav>

            <div className="flex items-center gap-2.5">
              {user ? (
                <>
                  <button
                    onClick={() => setView('dashboard')}
                    className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-orange-500"
                  >
                    Go to {activeRole} Dashboard
                  </button>
                  <button
                    onClick={logout}
                    className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => setView('auth')}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => setView('auth')}
                    className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-orange-500"
                  >
                    Register / Host Event
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          <HomePage
            user={user}
            onNavigateAuth={() => setView('auth')}
            onGoDashboard={() => setView('dashboard')}
          />
        </main>

        <footer className="border-t border-slate-200 bg-white py-8">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
            <p className="font-semibold text-slate-700">
              KhelSetu — Sports Event Management &amp; Discovery Platform
            </p>
            <div className="flex gap-5 font-semibold">
              <button onClick={() => scrollToSection('home-hero')} className="hover:text-orange-600">Home</button>
              <button onClick={() => scrollToSection('upcoming-events')} className="hover:text-orange-600">Events</button>
              <button onClick={() => scrollToSection('categories')} className="hover:text-orange-600">Categories</button>
              <button onClick={() => scrollToSection('how-it-works')} className="hover:text-orange-600">How It Works</button>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  const tabs = ROLE_TABS[activeRole] || ROLE_TABS.Participant;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <button
          onClick={() => setView('home')}
          className="mb-6 flex items-center gap-2.5 px-2 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-indigo-700 text-sm font-black text-white shadow-sm">
            KS
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-orange-600">KhelSetu</p>
            <h1 className="text-base font-extrabold text-slate-900">Sports Events</h1>
          </div>
        </button>

        <nav className="flex-1 space-y-1">
          <button
            onClick={() => setView('home')}
            className="w-full rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            ← Back to Home
          </button>
          <div className="my-2 border-t border-slate-100" />
          {tabs.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`w-full rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition ${
                activeTab === key
                  ? 'bg-orange-50 text-orange-700 border border-orange-200'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="border-t border-slate-200 pt-4 text-xs text-slate-500">
          <div className="space-y-2">
            <p className="font-bold text-slate-900">{user.first_name} {user.last_name}</p>
            <p className="truncate">{user.email}</p>
            <button
              onClick={logout}
              className="w-full rounded-xl border border-slate-300 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
              {activeRole} Portal
            </span>
            <h2 className="text-base font-bold text-slate-900">
              {tabs.find(([k]) => k === activeTab)?.[1] || 'Dashboard'}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('profile')}
              className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-700 hover:bg-orange-100"
            >
              View Profile
            </button>
            <button
              onClick={() => setView('home')}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Home
            </button>
            {user.roles.length > 1 && (
              <select
                value={activeRole}
                onChange={(e) => {
                  setActiveRole(e.target.value);
                  setActiveTab('dashboard');
                }}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                {user.roles.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            )}
            <button
              onClick={logout}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 md:hidden"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Mobile navigation */}
        <div className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 md:hidden">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold ${
                activeTab === key ? 'bg-orange-600 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <main className="flex-1 p-6">
          {activeTab === 'profile' ? (
            <ProfilePage />
          ) : (
            <>
              {activeRole === 'Admin' && <AdminDashboard activeTab={activeTab} />}
              {activeRole === 'Organizer' && <OrganizerDashboard activeTab={activeTab} />}
              {activeRole === 'Participant' && <ParticipantDashboard activeTab={activeTab} onRequireAuth={() => setView('auth')} />}
              {activeRole === 'Volunteer' && <VolunteerDashboard activeTab={activeTab} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainShell />
    </AuthProvider>
  );
}
