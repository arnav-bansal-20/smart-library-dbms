import React, { useState, useEffect, useRef } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import CatalogPage from './pages/CatalogPage';
import BookDetailPage from './pages/BookDetailPage';
import MemberDashboardPage from './pages/MemberDashboardPage';
import MyLoansPage from './pages/MyLoansPage';
import RecommendationsPage from './pages/RecommendationsPage';
import LibrarianPage from './pages/LibrarianPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AuthPage from './pages/AuthPage';

// Maps each user role to its own dedicated home dashboard (guests start at login)
function getHomeTabForRole(role) {
  if (role === 'admin') return 'admin';
  if (role === 'librarian') return 'librarian';
  if (role === 'member') return 'member-dashboard';
  return 'auth';
}

// Strict frontend route guard so roles cannot render each other's dashboards
function canAccessTab(user, tab) {
  if (tab === 'auth') return true;
  if (!user) return false;
  if (tab === 'catalog' || tab === 'book-detail') return true;
  if (tab === 'admin') return user.role === 'admin';
  if (tab === 'librarian') return user.role === 'librarian' || user.role === 'admin';
  if (tab === 'member-dashboard' || tab === 'my-loans' || tab === 'recommendations') {
    return user.role === 'member';
  }
  return false;
}

// Parse URL hash (e.g. "#/book/5" or "#/my-loans") into { tab, bookId }
function parseHashRoute() {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return null;
  if (raw.startsWith('book/')) {
    const id = Number(raw.split('/')[1]);
    if (id > 0) return { tab: 'book-detail', bookId: id };
  }
  const validTabs = [
    'catalog',
    'member-dashboard',
    'my-loans',
    'recommendations',
    'librarian',
    'admin',
    'auth',
  ];
  if (validTabs.includes(raw)) {
    return { tab: raw, bookId: null };
  }
  return null;
}

// Convert { tab, bookId } back into a URL hash string
function buildHashRoute(tab, bookId = null) {
  if (tab === 'book-detail' && bookId) {
    return `#/book/${bookId}`;
  }
  return `#/${tab}`;
}

function AppContent() {
  const { user, loading } = useAuth();

  // Initialize from current URL hash so page refresh stays on the same page
  const initialRoute = parseHashRoute();
  const [activeTab, setActiveTabState] = useState(initialRoute?.tab || 'auth');
  const [selectedBookId, setSelectedBookId] = useState(initialRoute?.bookId || null);

  // Track previous member_id so we only auto-redirect on explicit login/logout/role-switch,
  // NOT on initial page refresh hydration.
  const prevMemberIdRef = useRef(undefined);

  // Navigate helper that pushes to browser history (supports Back/Forward buttons & Refresh)
  const navigateTo = (tab, bookId = null) => {
    setActiveTabState(tab);
    setSelectedBookId(bookId);
    const targetHash = buildHashRoute(tab, bookId);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  };

  // Listen to browser Back / Forward button (hashchange)
  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      if (parsed) {
        setActiveTabState(parsed.tab);
        setSelectedBookId(parsed.bookId);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Handle initial hydration vs. explicit user/role change
  useEffect(() => {
    if (loading) return;

    const currentId = user ? user.member_id : null;
    const isInitialLoad = prevMemberIdRef.current === undefined;
    const didUserChange = !isInitialLoad && prevMemberIdRef.current !== currentId;
    prevMemberIdRef.current = currentId;

    if (isInitialLoad) {
      // On refresh: keep the hash route if present, otherwise go to role's home tab
      const parsed = parseHashRoute();
      if (!parsed) {
        navigateTo(getHomeTabForRole(user?.role));
      } else if (!window.location.hash) {
        window.location.hash = buildHashRoute(parsed.tab, parsed.bookId);
      }
      return;
    }

    if (didUserChange) {
      // User logged in, logged out, or switched Demo Roles -> jump to that role's dashboard
      navigateTo(getHomeTabForRole(user?.role));
    }
  }, [user?.member_id, user?.role, loading]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-400 font-semibold text-sm">
        Initializing Smart Library System...
      </div>
    );
  }

  const handleSelectBook = (bookId) => {
    navigateTo('book-detail', bookId);
  };

  const handleBackToCatalog = () => {
    navigateTo('catalog');
  };

  const isAllowed = canAccessTab(user, activeTab);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950/60 text-slate-100 flex flex-col">
      <Navbar activeTab={activeTab} setActiveTab={(tab) => navigateTo(tab)} />

      <main className="flex-1">
        {!isAllowed ? (
          <div className="max-w-lg mx-auto my-20 bg-white rounded-2xl border border-rose-200 p-8 text-center card-shadow">
            <span className="inline-block px-3 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-bold mb-3">
              403 · Access Restricted
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 mb-2">Dashboard Isolated by Role</h2>
            <p className="text-xs text-slate-500 mb-6">
              Your current role ({user ? user.role : 'guest'}) does not have permission to view this dashboard.
            </p>
            <button
              onClick={() => navigateTo(getHomeTabForRole(user?.role))}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl"
            >
              Go to My Dashboard
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'member-dashboard' && (
              <MemberDashboardPage onSelectBook={handleSelectBook} onNavigate={(tab) => navigateTo(tab)} />
            )}

            {activeTab === 'catalog' && (
              <CatalogPage onSelectBook={handleSelectBook} />
            )}

            {activeTab === 'book-detail' && selectedBookId && (
              <BookDetailPage
                bookId={selectedBookId}
                onBack={handleBackToCatalog}
                onLoanIssued={() => navigateTo('my-loans')}
              />
            )}

            {activeTab === 'recommendations' && (
              <RecommendationsPage onSelectBook={handleSelectBook} />
            )}

            {activeTab === 'my-loans' && (
              <MyLoansPage />
            )}

            {activeTab === 'librarian' && (
              <LibrarianPage />
            )}

            {activeTab === 'admin' && (
              <AdminDashboardPage />
            )}

            {activeTab === 'auth' && (
              <AuthPage onSuccess={() => navigateTo(getHomeTabForRole(user?.role))} />
            )}
          </>
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-6 mt-12 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>Smart Library Management System</span>
          <span>Intelligent Book Discovery & Circulation</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
