import React from 'react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ activeTab, setActiveTab }) {
  const { user, logout, quickSwitch } = useAuth();

  // Clicking the brand logo goes to the current role's home dashboard
  const handleBrandClick = () => {
    if (!user) return setActiveTab('auth');
    if (user.role === 'admin') return setActiveTab('admin');
    if (user.role === 'librarian') return setActiveTab('librarian');
    return setActiveTab('member-dashboard');
  };

  return (
    <header className="bg-white/85 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-50 shadow-sm shadow-slate-100/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Brand Logo & Title */}
          <div className="flex items-center space-x-3 cursor-pointer" onClick={handleBrandClick}>
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-xl shadow-md shadow-indigo-100">
              SL
            </div>
            <div>
              <span className="text-lg font-bold text-slate-900 tracking-tight block">Smart Library</span>
              <span className="text-xs font-semibold text-indigo-600 tracking-wider uppercase block">Library Portal</span>
            </div>
          </div>

          {/* Role-Isolated Navigation Links */}
          <nav className="hidden md:flex space-x-1 lg:space-x-2">
            {/* Member-only tabs */}
            {user?.role === 'member' && (
              <>
                <button
                  onClick={() => setActiveTab('member-dashboard')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'member-dashboard'
                      ? 'bg-emerald-50 text-emerald-700 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Member Dashboard
                </button>
                <button
                  onClick={() => setActiveTab('catalog')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'catalog'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Book Catalog
                </button>
                <button
                  onClick={() => setActiveTab('my-loans')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'my-loans'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  My Loans & Fines
                </button>
                <button
                  onClick={() => setActiveTab('recommendations')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'recommendations'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Recommendations
                </button>
              </>
            )}

            {/* Librarian-only tabs */}
            {user?.role === 'librarian' && (
              <>
                <button
                  onClick={() => setActiveTab('librarian')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'librarian'
                      ? 'bg-amber-50 text-amber-800 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Librarian Console
                </button>
                <button
                  onClick={() => setActiveTab('catalog')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'catalog'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Book Catalog
                </button>
              </>
            )}

            {/* Admin-only tabs */}
            {user?.role === 'admin' && (
              <>
                <button
                  onClick={() => setActiveTab('admin')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'admin'
                      ? 'bg-purple-50 text-purple-700 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Admin Dashboard
                </button>
                <button
                  onClick={() => setActiveTab('librarian')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'librarian'
                      ? 'bg-amber-50 text-amber-800 font-semibold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Librarian Console
                </button>
                <button
                  onClick={() => setActiveTab('catalog')}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    activeTab === 'catalog'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  Book Catalog
                </button>
              </>
            )}

          </nav>

          {/* User Profile & Demo Switcher */}
          <div className="flex items-center space-x-3">
            {user ? (
              <div className="flex items-center space-x-3">
                <div className="hidden sm:block text-right">
                  <span className="text-sm font-semibold text-slate-800 block leading-tight">{user.name}</span>
                  <span className={`inline-block text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    user.role === 'admin' 
                      ? 'bg-purple-100 text-purple-700' 
                      : user.role === 'librarian' 
                      ? 'bg-amber-100 text-amber-700' 
                      : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {user.role}
                  </span>
                </div>
                <button
                  onClick={logout}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Sign Out
                </button>
              </div>
            ) : activeTab !== 'auth' ? (
              <button
                onClick={() => setActiveTab('auth')}
                className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm transition-colors"
              >
                Sign In
              </button>
            ) : null}

            {/* Quick Demo Switcher Dropdown (hidden on Sign In page) */}
            {activeTab !== 'auth' && (
              <div className="relative group">
                <button className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 border border-slate-300">
                  Demo Roles ▾
                </button>
                <div className="absolute right-0 mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 hidden group-hover:block z-50 animate-fade-in">
                  <div className="text-[10px] uppercase font-bold text-slate-400 px-2 py-1">Switch Account</div>
                  <button
                    onClick={() => quickSwitch('admin')}
                    className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-purple-50 hover:text-purple-700 transition-colors"
                  >
                    Admin (Root)
                  </button>
                  <button
                    onClick={() => quickSwitch('librarian')}
                    className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-amber-50 hover:text-amber-800 transition-colors"
                  >
                    Sarah (Librarian)
                  </button>
                  <button
                    onClick={() => quickSwitch('member')}
                    className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
                  >
                    Aarav (Student)
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
