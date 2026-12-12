import { useEffect, useState } from 'react';
import {
  ArrowRightIcon,
  CloseIcon,
  HeartIcon,
  MailIcon,
  MapPinIcon,
  MenuIcon,
  PhoneIcon,
  SearchIcon,
  ShoppingCartIcon,
} from './components/Icons.jsx';
import { DbOnlyToggle } from './components/UI.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import AuthPage from './pages/AuthPage.jsx';
import HomePage from './pages/HomePage.jsx';
import OrganizerDashboard from './pages/OrganizerDashboard.jsx';
import ParticipantDashboard from './pages/ParticipantDashboard.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import StorePage from './pages/StorePage.jsx';
import VolunteerDashboard from './pages/VolunteerDashboard.jsx';
import { isValidEmail } from './utils/validation.js';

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
  const [homeMode, setHomeMode] = useState('events'); // 'events' | 'store'
  const [activeRole, setActiveRole] = useState('Participant');
  const [activeTab, setActiveTab] = useState('dashboard');

  // Store state
  const [cart, setCart] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);

  // Database-only toggle (when ON, removes all dummy data)
  const [dbOnly, setDbOnly] = useState(() => localStorage.getItem('khelsetu_db_only') === 'true');
  const [headerSearch, setHeaderSearch] = useState('');
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState({ type: '', message: '' });

  function toggleDbOnly() {
    setDbOnly((prev) => {
      const next = !prev;
      localStorage.setItem('khelsetu_db_only', String(next));
      return next;
    });
  }

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function handleNewsletterSubmit(e) {
    e.preventDefault();
    if (!newsletterEmail.trim() || !isValidEmail(newsletterEmail)) {
      setNewsletterStatus({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    setNewsletterStatus({ type: 'success', message: 'Subscribed to KhelSetu updates!' });
    setNewsletterEmail('');
  }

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
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground font-medium">
        Loading KhelSetu...
      </div>
    );
  }

  if (view === 'auth' && !user) {
    return <AuthPage onBrowsePublic={() => setView('home')} />;
  }

  // Home / Landing Page with Bloom-inspired Header, Mode Bar (Events | Store), and Footer
  if (view === 'home' || !user) {
    const visibleCart = dbOnly ? cart.filter((i) => !i.is_demo && !String(i.product_id).startsWith('prod-')) : cart;
    const visibleWishlist = dbOnly ? wishlist.filter((w) => !w.is_demo && !String(w.product_id).startsWith('prod-')) : wishlist;
    const cartCount = visibleCart.reduce((sum, i) => sum + i.quantity, 0);

    return (
      <div className="min-h-screen flex flex-col bg-background text-foreground">
        {/* Top Mode & DB-Only Switcher Bar */}
        <div className="border-b border-border bg-muted/80 text-foreground">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
            <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
              {homeMode === 'events' ? 'Sports Event Calendar & Management' : 'KhelSetu Official Sports Gear'}
            </span>
            <div className="inline-flex items-center gap-1 rounded-full border border-border bg-card p-1 shadow-2xs">
              <button
                onClick={() => {
                  setHomeMode('events');
                  setHeaderSearch('');
                }}
                className={`rounded-full px-4 py-1 text-xs font-semibold transition ${
                  homeMode === 'events'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Sports Events
              </button>
              <button
                onClick={() => {
                  setHomeMode('store');
                  setHeaderSearch('');
                }}
                className={`rounded-full px-4 py-1 text-xs font-semibold transition ${
                  homeMode === 'store'
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Sports Store
              </button>
            </div>
            <DbOnlyToggle dbOnly={dbOnly} onToggle={toggleDbOnly} />
          </div>
        </div>

        {/* Bloom Glassmorphic Sticky Header */}
        <header
          className={`sticky top-0 z-40 transition-all duration-300 border-b border-border ${
            isScrolled ? 'bg-white/95 backdrop-blur-xl shadow-lg' : 'bg-white/85 backdrop-blur-md shadow-sm'
          }`}
        >
          <div className="mx-auto max-w-7xl px-4 py-3.5 sm:px-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-8">
                <button
                  onClick={() => scrollToSection(homeMode === 'events' ? 'home-hero' : 'store-hero')}
                  className="text-left text-2xl font-bold tracking-tight text-foreground transition hover:opacity-85"
                >
                  KHEL<span className="text-primary">SETU</span>
                </button>

                {homeMode === 'events' ? (
                  <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
                    {[
                      ['home-hero', 'Home'],
                      ['upcoming-events', 'Events'],
                      ['categories', 'Categories'],
                      ['how-it-works', 'How It Works'],
                    ].map(([target, label]) => (
                      <button
                        key={target}
                        onClick={() => scrollToSection(target)}
                        className="rounded-lg px-3.5 py-2 text-sm font-medium text-foreground/80 transition hover:bg-muted hover:text-foreground"
                      >
                        {label}
                      </button>
                    ))}
                  </nav>
                ) : (
                  <nav className="hidden items-center gap-1 md:flex" aria-label="Store navigation">
                    {[
                      ['store-hero', 'Store'],
                      ['store-categories', 'Categories'],
                      ['store-products', 'Products'],
                      ['store-deals', 'Deals'],
                    ].map(([target, label]) => (
                      <button
                        key={target}
                        onClick={() => scrollToSection(target)}
                        className="rounded-lg px-3.5 py-2 text-sm font-medium text-foreground/80 transition hover:bg-muted hover:text-foreground"
                      >
                        {label}
                      </button>
                    ))}
                  </nav>
                )}
              </div>

              {/* Bloom Header Pill Search */}
              <div className="hidden flex-1 max-w-md lg:flex">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    scrollToSection(homeMode === 'events' ? 'upcoming-events' : 'store-products');
                  }}
                  className="relative w-full"
                >
                  <input
                    type="search"
                    placeholder={homeMode === 'events' ? 'Search events, cities, sports...' : 'Search sports gear & apparel...'}
                    value={headerSearch}
                    onChange={(e) => setHeaderSearch(e.target.value)}
                    className="w-full rounded-full border border-border bg-background py-2 pl-10 pr-4 text-sm text-foreground placeholder-muted-foreground transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
                  />
                  <SearchIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                </form>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                {homeMode === 'store' && (
                  <>
                    <button
                      onClick={() => setWishlistOpen(true)}
                      aria-label={`Wishlist with ${visibleWishlist.length} items`}
                      className="relative rounded-full p-2 text-foreground/80 transition hover:bg-muted hover:text-foreground"
                    >
                      <HeartIcon className="h-5 w-5" filled={visibleWishlist.length > 0} />
                      {visibleWishlist.length > 0 && (
                        <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">
                          {visibleWishlist.length}
                        </span>
                      )}
                    </button>
                    <button
                      onClick={() => setCartOpen(true)}
                      aria-label={`Shopping cart with ${cartCount} items`}
                      className="relative rounded-full p-2 text-foreground/80 transition hover:bg-muted hover:text-foreground"
                    >
                      <ShoppingCartIcon className="h-5 w-5" />
                      {cartCount > 0 && (
                        <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">
                          {cartCount > 99 ? '99+' : cartCount}
                        </span>
                      )}
                    </button>
                  </>
                )}

                <div className="hidden items-center gap-2 sm:flex">
                  {user ? (
                    <>
                      <button
                        onClick={() => setView('dashboard')}
                        className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-xs transition hover:opacity-90"
                      >
                        {activeRole} Dashboard
                      </button>
                      <button
                        onClick={logout}
                        className="rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-medium text-foreground transition hover:bg-muted"
                      >
                        Sign Out
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => setView('auth')}
                        className="rounded-xl px-3.5 py-2 text-sm font-medium text-foreground/80 transition hover:bg-muted hover:text-foreground"
                      >
                        Sign In
                      </button>
                      <button
                        onClick={() => setView('auth')}
                        className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-xs transition hover:opacity-90"
                      >
                        {homeMode === 'events' ? 'Register' : 'Sign Up'}
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((p) => !p)}
                  aria-label="Toggle menu"
                  className="rounded-full p-2 text-foreground/80 transition hover:bg-muted md:hidden"
                >
                  {mobileMenuOpen ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {mobileMenuOpen && (
              <div className="mt-3 space-y-3 border-t border-border pt-3 md:hidden">
                <input
                  type="search"
                  placeholder={homeMode === 'events' ? 'Search events...' : 'Search products...'}
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                  className="w-full rounded-full border border-border bg-background px-4 py-2 text-sm focus:border-primary focus:outline-none"
                />
                <div className="flex flex-wrap gap-2">
                  {user ? (
                    <>
                      <button
                        onClick={() => {
                          setMobileMenuOpen(false);
                          setView('dashboard');
                        }}
                        className="flex-1 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                      >
                        {activeRole} Dashboard
                      </button>
                      <button
                        onClick={() => {
                          setMobileMenuOpen(false);
                          logout();
                        }}
                        className="rounded-xl border border-border px-4 py-2 text-xs font-medium"
                      >
                        Sign Out
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setView('auth');
                      }}
                      className="w-full rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                    >
                      Sign In / Register
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {homeMode === 'events' ? (
            <HomePage
              user={user}
              dbOnly={dbOnly}
              externalSearch={headerSearch}
              onNavigateAuth={() => setView('auth')}
              onGoDashboard={() => setView('dashboard')}
            />
          ) : (
            <StorePage
              dbOnly={dbOnly}
              externalSearch={headerSearch}
              cart={visibleCart}
              setCart={setCart}
              wishlist={visibleWishlist}
              setWishlist={setWishlist}
              cartOpen={cartOpen}
              setCartOpen={setCartOpen}
              wishlistOpen={wishlistOpen}
              setWishlistOpen={setWishlistOpen}
            />
          )}
        </main>

        {/* Bloom-inspired Footer */}
        <footer className="border-t border-border bg-background">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="border-b border-border py-12">
              <div className="mx-auto max-w-2xl text-center">
                <h3 className="mb-3 text-2xl font-bold text-foreground">Stay in the loop</h3>
                <p className="mb-6 text-sm text-muted-foreground">
                  Subscribe for upcoming tournament alerts, early-bird registrations, and exclusive sports gear drops.
                </p>
                <form noValidate onSubmit={handleNewsletterSubmit} className="mx-auto flex max-w-md gap-2">
                  <input
                    type="email"
                    placeholder="Enter your email"
                    value={newsletterEmail}
                    onChange={(e) => {
                      setNewsletterEmail(e.target.value);
                      if (newsletterStatus.message) setNewsletterStatus({ type: '', message: '' });
                    }}
                    className="flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-sm text-foreground placeholder-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                  <button
                    type="submit"
                    aria-label="Subscribe"
                    className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-primary-foreground shadow-xs transition hover:opacity-90"
                  >
                    <ArrowRightIcon className="h-4 w-4" />
                  </button>
                </form>
                {newsletterStatus.message && (
                  <p
                    className={`mt-2 text-xs font-medium ${
                      newsletterStatus.type === 'error' ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    {newsletterStatus.message}
                  </p>
                )}
              </div>
            </div>

            <div className="py-12">
              <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-6">
                <div className="lg:col-span-2">
                  <button
                    onClick={() => scrollToSection(homeMode === 'events' ? 'home-hero' : 'store-hero')}
                    className="text-2xl font-bold tracking-tight text-foreground"
                  >
                    KHEL<span className="text-primary">SETU</span>
                  </button>
                  <p className="mt-3 mb-6 max-w-sm text-sm text-muted-foreground">
                    Discover verified sports events and pro-grade gear across India. Built for athletes, organizers, and volunteers.
                  </p>
                  <div className="space-y-2.5 text-sm text-muted-foreground">
                    <div className="flex items-center gap-3">
                      <MapPinIcon className="h-4 w-4 text-primary" />
                      <span>Sports Complex Hub, Ahmedabad &amp; Mumbai, India</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <PhoneIcon className="h-4 w-4 text-primary" />
                      <span>+91 (079) 4000-5432</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <MailIcon className="h-4 w-4 text-primary" />
                      <span>support@khelsetu.in</span>
                    </div>
                  </div>
                </div>

                {[
                  {
                    title: 'Events',
                    items: [
                      { label: 'Upcoming Events', action: () => { setHomeMode('events'); scrollToSection('upcoming-events'); } },
                      { label: 'Sports Categories', action: () => { setHomeMode('events'); scrollToSection('categories'); } },
                      { label: 'Host an Event', action: () => setView('auth') },
                      { label: 'Volunteer Portal', action: () => setView('auth') },
                    ],
                  },
                  {
                    title: 'Sports Store',
                    items: [
                      { label: 'All Products', action: () => { setHomeMode('store'); scrollToSection('store-products'); } },
                      { label: 'Categories', action: () => { setHomeMode('store'); scrollToSection('store-categories'); } },
                      { label: 'Store Deals', action: () => { setHomeMode('store'); scrollToSection('store-deals'); } },
                      { label: 'View Cart', action: () => { setHomeMode('store'); setCartOpen(true); } },
                    ],
                  },
                  {
                    title: 'Portals',
                    items: [
                      { label: 'Participant Portal', action: () => setView('auth') },
                      { label: 'Organizer Portal', action: () => setView('auth') },
                      { label: 'Volunteer Portal', action: () => setView('auth') },
                      { label: 'Admin Console', action: () => setView('auth') },
                    ],
                  },
                  {
                    title: 'Platform',
                    items: [
                      { label: dbOnly ? 'Switch to Demo Preview' : 'Switch to DB Only', action: toggleDbOnly },
                      { label: 'How It Works', action: () => { setHomeMode('events'); scrollToSection('how-it-works'); } },
                      { label: 'Sign In', action: () => setView('auth') },
                    ],
                  },
                ].map((col) => (
                  <div key={col.title}>
                    <h4 className="mb-4 text-xs font-semibold uppercase tracking-wider text-foreground">
                      {col.title}
                    </h4>
                    <ul className="space-y-2.5">
                      {col.items.map((item) => (
                        <li key={item.label}>
                          <button
                            onClick={item.action}
                            className="text-sm text-muted-foreground transition hover:text-foreground"
                          >
                            {item.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-border py-6 flex flex-col items-center justify-between gap-4 text-sm text-muted-foreground md:flex-row">
              <div className="flex items-center gap-1.5">
                <span>© {new Date().getFullYear()} KhelSetu. Made with</span>
                <HeartIcon className="h-4 w-4 text-rose-500" filled />
                <span>for Indian Sports.</span>
              </div>
              <div className="flex items-center gap-6">
                <button onClick={() => setHomeMode('events')} className="hover:text-foreground">
                  Sports Events
                </button>
                <button onClick={() => setHomeMode('store')} className="hover:text-foreground">
                  Sports Store
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  const tabs = ROLE_TABS[activeRole] || ROLE_TABS.Participant;

  return (
    <div className="min-h-screen flex bg-muted/40 text-foreground">
      {/* Bloom-styled Sidebar */}
      <aside className="hidden w-64 flex-col border-r border-sidebar-border bg-sidebar p-4 md:flex">
        <button
          onClick={() => setView('home')}
          className="mb-6 flex items-center gap-2.5 px-2 text-left"
        >
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-accent-foreground">Portal</p>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              KHEL<span className="text-primary">SETU</span>
            </h1>
          </div>
        </button>

        <nav className="flex-1 space-y-1">
          <button
            onClick={() => setView('home')}
            className="w-full rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-muted-foreground transition hover:bg-card hover:text-foreground"
          >
            ← Back to Home
          </button>
          <div className="my-2 border-t border-border" />
          {tabs.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`w-full rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                activeTab === key
                  ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                  : 'text-foreground/75 hover:bg-card hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="border-t border-border pt-4 text-xs text-muted-foreground">
          <div className="space-y-2">
            <p className="font-semibold text-foreground">{user.first_name} {user.last_name}</p>
            <p className="truncate">{user.email}</p>
            <button
              onClick={logout}
              className="w-full rounded-xl border border-border bg-card py-2 text-xs font-medium text-foreground transition hover:bg-muted"
            >
              Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-white/90 px-6 py-4 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-amber-200 bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
              {activeRole} Portal
            </span>
            <h2 className="text-base font-semibold text-foreground">
              {tabs.find(([k]) => k === activeTab)?.[1] || 'Dashboard'}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <DbOnlyToggle dbOnly={dbOnly} onToggle={toggleDbOnly} />
            <button
              onClick={() => setActiveTab('profile')}
              className="rounded-xl border border-amber-200 bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground transition hover:opacity-90"
            >
              View Profile
            </button>
            <button
              onClick={() => setView('home')}
              className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-muted"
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
                className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground"
              >
                {user.roles.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            )}
            <button
              onClick={logout}
              className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground md:hidden"
            >
              Sign Out
            </button>
          </div>
        </header>

        {/* Mobile navigation */}
        <div className="flex gap-2 overflow-x-auto border-b border-border bg-card px-4 py-2 md:hidden">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold ${
                activeTab === key ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground/80'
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
              {activeRole === 'Admin' && <AdminDashboard activeTab={activeTab} dbOnly={dbOnly} />}
              {activeRole === 'Organizer' && <OrganizerDashboard activeTab={activeTab} dbOnly={dbOnly} />}
              {activeRole === 'Participant' && <ParticipantDashboard activeTab={activeTab} dbOnly={dbOnly} onRequireAuth={() => setView('auth')} />}
              {activeRole === 'Volunteer' && <VolunteerDashboard activeTab={activeTab} dbOnly={dbOnly} />}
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
