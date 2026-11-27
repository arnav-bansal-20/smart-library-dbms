import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function MemberDashboardPage({ onSelectBook, onNavigate }) {
  const { user } = useAuth();
  const [loans, setLoans] = useState([]);
  const [fines, setFines] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadMemberDashboard();
    }
  }, [user]);

  const loadMemberDashboard = async () => {
    setLoading(true);
    try {
      const [loansData, finesData, resData, notifData, recData] = await Promise.all([
        apiClient.getMyLoans(),
        apiClient.getMyFines(),
        apiClient.getMyReservations().catch(() => []),
        apiClient.getMyNotifications().catch(() => []),
        apiClient.getRecommendations(user.member_id)
      ]);
      setLoans(loansData || []);
      setFines(finesData || []);
      setReservations(resData || []);
      setNotifications((notifData || []).filter((n) => !n.is_read));
      setRecommendations((recData?.recommendations || []).slice(0, 3));
    } catch (err) {
      console.error('Error loading member dashboard:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDismissNotification = async (notifId) => {
    try {
      await apiClient.markNotificationRead(notifId);
      setNotifications((prev) => prev.filter((n) => n.id !== notifId));
    } catch {
      // ignore
    }
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto py-20 text-center text-slate-400">Loading your student portal...</div>;
  }

  const activeLoans = loans.filter((l) => l.status === 'issued' || l.status === 'overdue');
  const overdueCount = loans.filter((l) => l.status === 'overdue').length;
  const pendingFineTotal = fines
    .filter((f) => f.paid_status === 'pending')
    .reduce((sum, f) => sum + Number(f.amount || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* Light-Mode Member Header */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 rounded-3xl p-6 sm:p-8 text-white shadow-lg mb-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center space-x-2 bg-white/15 border border-white/25 text-white px-3 py-1 rounded-full text-xs font-bold mb-2">
              <span>🎓 Member / Student Portal</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">
              Welcome back, {user?.name}
            </h1>
            <p className="text-xs text-emerald-100 mt-1">
              Member ID #{user?.member_id} · Joined {user?.join_date} · Track your active loans, fines, and personalized picks.
            </p>
          </div>

          <button
            onClick={() => onNavigate('catalog')}
            className="px-5 py-2.5 bg-white text-emerald-700 hover:bg-emerald-50 text-xs font-bold rounded-xl shadow-sm transition-all"
          >
            🔍 Search Smart Catalog
          </button>
        </div>
      </div>

      {/* Unread Reservation Notifications */}
      {notifications.length > 0 && (
        <div className="space-y-3 mb-8">
          {notifications.map((n) => (
            <div
              key={n.id}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl bg-emerald-50 border border-emerald-200"
            >
              <div className="text-xs font-semibold text-emerald-800">
                <span className="mr-2">{n.type === 'reservation_ready' ? '🔔' : 'ℹ️'}</span>
                {n.message}
              </div>
              <button
                onClick={() => handleDismissNotification(n.id)}
                className="self-start sm:self-auto px-3 py-1 rounded-lg bg-white border border-emerald-200 hover:bg-emerald-100 text-xs font-bold text-emerald-800"
              >
                Dismiss
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Light-Mode Member KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
        <div
          onClick={() => onNavigate('my-loans')}
          className="bg-white border border-slate-200 rounded-2xl p-5 card-shadow card-shadow-hover cursor-pointer"
        >
          <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider block mb-1">Active Loans</span>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-slate-900">{activeLoans.length}</span>
            <span className="text-xs font-semibold text-slate-500">/ 3 max allowed</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('my-loans')}
          className={`rounded-2xl p-5 card-shadow card-shadow-hover cursor-pointer border ${
            overdueCount > 0 ? 'bg-rose-50/70 border-rose-200' : 'bg-white border-slate-200'
          }`}
        >
          <span className={`text-xs font-bold uppercase tracking-wider block mb-1 ${overdueCount > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>Overdue Books</span>
          <span className="text-3xl font-extrabold text-slate-900">
            {overdueCount}
          </span>
          <span className="text-xs text-slate-500 block mt-1">
            {overdueCount > 0 ? 'Please return to avoid extra Rs. 2/day fines' : 'All returns on track'}
          </span>
        </div>

        <div
          onClick={() => onNavigate('my-loans')}
          className={`rounded-2xl p-5 card-shadow card-shadow-hover cursor-pointer border ${
            pendingFineTotal > 0 ? 'bg-amber-50/70 border-amber-200' : 'bg-white border-slate-200'
          }`}
        >
          <span className={`text-xs font-bold uppercase tracking-wider block mb-1 ${pendingFineTotal > 0 ? 'text-amber-600' : 'text-cyan-600'}`}>Pending Fines</span>
          <span className="text-3xl font-extrabold text-slate-900">
            Rs. {pendingFineTotal.toFixed(2)}
          </span>
          <span className="text-xs text-slate-500 block mt-1">
            {pendingFineTotal > 0 ? 'Clear fines before borrowing new books' : 'Zero unpaid fines'}
          </span>
        </div>
      </div>

      {/* Two-Column Overview: Active Borrowings + Top Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Active Loans */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base font-bold text-slate-900">Your Current Borrowings</h3>
            <button
              onClick={() => onNavigate('my-loans')}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              Manage Loans & Fines →
            </button>
          </div>

          {activeLoans.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              You have no active loans right now. Explore the catalog to borrow a book!
            </p>
          ) : (
            <div className="space-y-3">
              {activeLoans.map((l) => (
                <div
                  key={l.loan_id}
                  onClick={() => onSelectBook(l.book_id)}
                  className="p-3.5 rounded-xl border border-slate-100 bg-slate-50 hover:bg-slate-100 cursor-pointer flex justify-between items-center transition-colors"
                >
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">{l.book_title}</span>
                    <span className="text-[11px] text-slate-500">Due: {l.due_date}</span>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    l.status === 'overdue' ? 'bg-rose-100 text-rose-700' : 'bg-indigo-100 text-indigo-700'
                  }`}>
                    {l.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top 3 Personalized Recommendations */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base font-bold text-slate-900">Recommended For You (NLP)</h3>
            <button
              onClick={() => onNavigate('recommendations')}
              className="text-xs font-bold text-purple-600 hover:underline"
            >
              See All →
            </button>
          </div>

          {recommendations.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              Borrow a few books to build your personalized recommendation profile.
            </p>
          ) : (
            <div className="space-y-3">
              {recommendations.map((rec) => (
                <div
                  key={rec.book_id}
                  onClick={() => onSelectBook(rec.book_id)}
                  className="p-3.5 rounded-xl border border-purple-100 bg-purple-50/50 hover:bg-purple-50 cursor-pointer flex justify-between items-center transition-colors"
                >
                  <div className="pr-3">
                    <span className="text-xs font-bold text-slate-900 block">{rec.title}</span>
                    <span className="text-[11px] text-slate-500">{rec.category_name}</span>
                  </div>
                  <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {Math.round(rec.similarity_score * 100)}% Match
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
