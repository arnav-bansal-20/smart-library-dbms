import React, { useState, useEffect } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { apiClient } from '../api/client';

// Register required Chart.js components once
ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Title, Tooltip, Legend);

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [membersSummary, setMembersSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  // Interactive Member Table Filters
  const [memberSearch, setMemberSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  // Live VADER Sentiment Tester State
  const [sentimentInput, setSentimentInput] = useState(
    'This book is an absolute masterpiece on distributed systems and consensus!'
  );
  const [sentimentResult, setSentimentResult] = useState(null);
  const [analyzingSentiment, setAnalyzingSentiment] = useState(false);

  useEffect(() => {
    loadDashboard();
  }, []);

  // Optional 15-second live polling when Auto-Refresh is enabled
  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      loadDashboard(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [autoRefresh]);

  const loadDashboard = async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const [statsData, summaryData] = await Promise.all([
        apiClient.getAdminStats(),
        apiClient.getMembersSummary()
      ]);
      setStats(statsData);
      setMembersSummary(summaryData);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      console.error('Error fetching admin stats:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleTestSentiment = async (e) => {
    e.preventDefault();
    if (!sentimentInput.trim()) return;
    setAnalyzingSentiment(true);
    try {
      const res = await apiClient.testSentiment(sentimentInput);
      setSentimentResult(res);
    } catch (err) {
      console.error('Sentiment test failed:', err);
    } finally {
      setAnalyzingSentiment(false);
    }
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto py-20 text-center text-slate-400">Loading system metrics...</div>;
  }

  // Derived KPI metrics
  const checkedOutCopies = (stats?.total_inventory_copies || 0) - (stats?.available_copies || 0);
  const utilizationPct = stats?.total_inventory_copies
    ? Math.round((checkedOutCopies / stats.total_inventory_copies) * 100)
    : 0;
  const fineRecoveryPct = stats?.total_fines_accrued
    ? Math.round((stats.total_fines_collected / stats.total_fines_accrued) * 100)
    : 100;

  // --- Chart 1: Loans by Category (Bar) ---
  const categoryPalette = [
    'rgba(99, 102, 241, 0.92)',  // Indigo
    'rgba(236, 72, 153, 0.92)',  // Pink
    'rgba(14, 165, 233, 0.92)',  // Sky
    'rgba(16, 185, 129, 0.92)',  // Emerald
    'rgba(245, 158, 11, 0.92)',  // Amber
    'rgba(244, 63, 94, 0.92)',   // Rose
    'rgba(168, 85, 247, 0.92)',  // Purple
    'rgba(20, 184, 166, 0.92)'   // Teal
  ];
  const categoryLabels = (stats?.loans_by_category || []).map((c) => c.category_name);
  const categoryCounts = (stats?.loans_by_category || []).map((c) => c.loan_count);
  const loansByCategoryData = {
    labels: categoryLabels,
    datasets: [
      {
        label: 'Total Loans',
        data: categoryCounts,
        backgroundColor: categoryLabels.map((_, idx) => categoryPalette[idx % categoryPalette.length]),
        borderRadius: 8
      }
    ]
  };

  // --- Chart 2: Top Borrowed Books (Bar) ---
  const topBookPalette = [
    'rgba(16, 185, 129, 0.92)',
    'rgba(6, 182, 212, 0.92)',
    'rgba(59, 130, 246, 0.92)',
    'rgba(139, 92, 246, 0.92)',
    'rgba(236, 72, 153, 0.92)'
  ];
  const topBookLabels = (stats?.popular_books || []).map((b) =>
    b.title.length > 22 ? b.title.slice(0, 20) + '...' : b.title
  );
  const topBookCounts = (stats?.popular_books || []).map((b) => b.total_times_borrowed);
  const topBooksData = {
    labels: topBookLabels,
    datasets: [
      {
        label: 'Times Borrowed',
        data: topBookCounts,
        backgroundColor: topBookLabels.map((_, idx) => topBookPalette[idx % topBookPalette.length]),
        borderRadius: 8
      }
    ]
  };

  // --- Chart 3: Trending Searches (Horizontal Bar) ---
  const searchLabels = (stats?.trending_searches || []).map((t) => `#${t._id || t.keyword}`);
  const searchCounts = (stats?.trending_searches || []).map((t) => t.count);
  const trendingSearchesData = {
    labels: searchLabels,
    datasets: [
      {
        label: 'Search Count',
        data: searchCounts,
        backgroundColor: [
          'rgba(217, 70, 239, 0.92)',
          'rgba(168, 85, 247, 0.92)',
          'rgba(139, 92, 246, 0.92)',
          'rgba(99, 102, 241, 0.92)',
          'rgba(59, 130, 246, 0.92)',
          'rgba(14, 165, 233, 0.92)'
        ],
        borderRadius: 8
      }
    ]
  };

  // --- Chart 4: Review Sentiment Breakdown (Doughnut) ---
  const sentimentMap = { positive: 0, neutral: 0, negative: 0 };
  (stats?.sentiment_breakdown || []).forEach((item) => {
    const key = (item._id || 'neutral').toLowerCase();
    if (key in sentimentMap) sentimentMap[key] = item.count;
  });
  const sentimentDoughnutData = {
    labels: ['Positive', 'Neutral', 'Negative'],
    datasets: [
      {
        data: [sentimentMap.positive, sentimentMap.neutral, sentimentMap.negative],
        backgroundColor: [
          'rgba(16, 185, 129, 0.92)',
          'rgba(245, 158, 11, 0.92)',
          'rgba(244, 63, 94, 0.92)'
        ],
        borderColor: ['#fff', '#fff', '#fff'],
        borderWidth: 3
      }
    ]
  };

  const baseBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(148, 163, 184, 0.12)' },
        ticks: { stepSize: 1, font: { size: 11 }, color: '#cbd5e1' }
      },
      x: {
        grid: { display: false },
        ticks: { font: { size: 10 }, color: '#cbd5e1' }
      }
    }
  };

  const horizontalBarOptions = {
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: {
        beginAtZero: true,
        grid: { color: 'rgba(148, 163, 184, 0.12)' },
        ticks: { stepSize: 1, font: { size: 11 }, color: '#cbd5e1' }
      },
      y: {
        grid: { display: false },
        ticks: { font: { size: 11 }, color: '#cbd5e1' }
      }
    }
  };

  // Filter Member Activity rows dynamically
  const filteredMembers = membersSummary.filter((m) => {
    const matchesSearch =
      !memberSearch.trim() ||
      m.member_name.toLowerCase().includes(memberSearch.toLowerCase()) ||
      m.email.toLowerCase().includes(memberSearch.toLowerCase());
    const matchesRole = roleFilter === 'all' || m.role === roleFilter;
    const matchesFlag =
      !onlyFlagged || Number(m.total_fines_pending || 0) > 0 || Number(m.overdue_loans_count || 0) > 0;
    return matchesSearch && matchesRole && matchesFlag;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* Deep Dark-Mode Hero Banner + Live Controls */}
      <div className="bg-gradient-to-r from-indigo-950 via-violet-900/90 to-slate-900 border border-indigo-500/30 rounded-3xl p-6 sm:p-8 text-white shadow-2xl mb-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center space-x-2 bg-violet-500/20 border border-violet-400/30 text-violet-200 px-3 py-1 rounded-full text-xs font-bold mb-2">
              <span>👑 System Administrator Portal</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white">System & Database Analytics</h1>
            <p className="text-xs text-slate-300 mt-1">
              Real-time overview of library inventory, circulation, fines, and reader engagement.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 bg-slate-900/70 border border-slate-700 px-3 py-2 rounded-xl cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded text-violet-500 focus:ring-violet-400"
              />
              <span>Auto-refresh (15s)</span>
            </label>

            <button
              onClick={() => loadDashboard(true)}
              disabled={refreshing}
              className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold rounded-xl shadow-md transition-all"
            >
              {refreshing ? 'Refreshing...' : '↻ Refresh Now'}
            </button>
          </div>
        </div>
      </div>

      {lastUpdated && (
        <div className="text-[11px] text-slate-400 font-semibold mb-4 text-right">
          Last synced: {lastUpdated} · {stats?.total_reviews || 0} reader reviews · {stats?.total_searches || 0} searches logged
        </div>
      )}

      {/* Deep Jewel-Toned KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-gradient-to-br from-blue-950/90 to-slate-900 border border-blue-500/30 rounded-2xl p-5 shadow-lg">
          <span className="text-xs font-bold text-blue-300 uppercase tracking-wider block mb-1">Catalog Inventory</span>
          <span className="text-3xl font-extrabold text-white">{stats?.total_books}</span>
          <span className="text-xs text-slate-300 block mt-1">
            {stats?.available_copies} / {stats?.total_inventory_copies} copies on shelf
          </span>
        </div>

        <div className="bg-gradient-to-br from-violet-950/90 to-slate-900 border border-violet-500/30 rounded-2xl p-5 shadow-lg">
          <span className="text-xs font-bold text-violet-300 uppercase tracking-wider block mb-1">Active Loans</span>
          <span className="text-3xl font-extrabold text-white">{stats?.active_loans}</span>
          <span className="text-xs text-violet-300 font-semibold block mt-1">
            {utilizationPct}% of copies checked out
          </span>
        </div>

        <div className="bg-gradient-to-br from-rose-950/90 to-slate-900 border border-rose-500/30 rounded-2xl p-5 shadow-lg">
          <span className="text-xs font-bold text-rose-300 uppercase tracking-wider block mb-1">Overdue Loans</span>
          <span className="text-3xl font-extrabold text-white">{stats?.overdue_loans}</span>
          <span className="text-xs text-rose-300 font-semibold block mt-1">
            {stats?.overdue_loans > 0 ? 'Accruing Rs. 2.00 / day fine' : 'No overdue items'}
          </span>
        </div>

        <div className="bg-gradient-to-br from-emerald-950/90 to-slate-900 border border-emerald-500/30 rounded-2xl p-5 shadow-lg">
          <span className="text-xs font-bold text-emerald-300 uppercase tracking-wider block mb-1">Fines Collected</span>
          <span className="text-3xl font-extrabold text-white">Rs. {stats?.total_fines_collected?.toFixed(2)}</span>
          <span className="text-xs text-emerald-300 block mt-1">
            Rs. {stats?.total_fines_pending?.toFixed(2)} pending ({fineRecoveryPct}% recovered)
          </span>
        </div>
      </div>

      {/* Reservation & Waitlist Statistics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 card-shadow">
          <span className="text-[11px] font-bold text-indigo-400 uppercase tracking-wider block">Waitlist Queue</span>
          <span className="text-2xl font-extrabold text-white">{stats?.reservation_stats?.waiting ?? 0}</span>
          <span className="text-[11px] text-slate-400 block">Waiting for copies</span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 card-shadow">
          <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider block">Ready for Pickup</span>
          <span className="text-2xl font-extrabold text-white">{stats?.reservation_stats?.ready ?? 0}</span>
          <span className="text-[11px] text-slate-400 block">48-hour hold active</span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 card-shadow">
          <span className="text-[11px] font-bold text-purple-400 uppercase tracking-wider block">Fulfilled Holds</span>
          <span className="text-2xl font-extrabold text-white">{stats?.reservation_stats?.fulfilled ?? 0}</span>
          <span className="text-[11px] text-slate-400 block">Converted to loans</span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 card-shadow">
          <span className="text-[11px] font-bold text-rose-400 uppercase tracking-wider block">Expired / Cancelled</span>
          <span className="text-2xl font-extrabold text-white">
            {(stats?.reservation_stats?.expired ?? 0) + (stats?.reservation_stats?.cancelled ?? 0)}
          </span>
          <span className="text-[11px] text-slate-400 block">
            {stats?.reservation_stats?.expired ?? 0} expired · {stats?.reservation_stats?.cancelled ?? 0} cancelled
          </span>
        </div>
      </div>

      {/* Chart.js 2x2 Visualizations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Chart 1: Loans by Category */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Loans by Category</h3>
          <p className="text-[11px] text-slate-500 mb-4">Borrowing volume across subject categories</p>
          <div className="h-60">
            <Bar data={loansByCategoryData} options={baseBarOptions} />
          </div>
        </div>

        {/* Chart 2: Top Borrowed Books */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Top Borrowed Books</h3>
          <p className="text-[11px] text-slate-500 mb-4">Most frequently checked-out titles</p>
          <div className="h-60">
            <Bar data={topBooksData} options={baseBarOptions} />
          </div>
        </div>

        {/* Chart 3: Trending Searches (Horizontal Bar) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Trending Searches</h3>
          <p className="text-[11px] text-slate-500 mb-4">Most popular search topics from readers</p>
          <div className="h-60">
            <Bar data={trendingSearchesData} options={horizontalBarOptions} />
          </div>
        </div>

        {/* Chart 4: Review Sentiment Breakdown (Doughnut) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Review Sentiment Breakdown</h3>
          <p className="text-[11px] text-slate-500 mb-4">Positive, neutral, and negative reader feedback</p>
          <div className="h-60 flex items-center justify-center">
            <Doughnut
              data={sentimentDoughnutData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'right', labels: { font: { size: 12 }, color: '#e2e8f0' } }
                }
              }}
            />
          </div>
        </div>
      </div>

      {/* Interactive Live VADER Sentiment Tester + Popular Books Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Popular Books Table */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
          <h3 className="text-base font-bold text-slate-900 mb-1">Most Borrowed Titles</h3>
          <p className="text-xs text-slate-500 mb-4">Ranked by borrow frequency and average reader rating.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Loans</th>
                  <th className="py-2.5 px-3">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {stats?.popular_books?.map((pb, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-bold text-slate-900 max-w-[200px] truncate">{pb.title}</td>
                    <td className="py-2.5 px-3 text-slate-500">{pb.category_name}</td>
                    <td className="py-2.5 px-3 font-bold text-indigo-600">{pb.total_times_borrowed}</td>
                    <td className="py-2.5 px-3 text-amber-500 font-bold">
                      {pb.average_rating ? `★ ${pb.average_rating}` : <span className="text-slate-400 font-normal">No ratings</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Sentiment Analyzer */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
          <h3 className="text-base font-bold text-slate-900 mb-1">Live Sentiment Analyzer</h3>
          <p className="text-xs text-slate-500 mb-4">
            Test any sample review sentence to inspect its sentiment score and classification.
          </p>
          <form onSubmit={handleTestSentiment} className="space-y-3">
            <textarea
              rows={3}
              value={sentimentInput}
              onChange={(e) => setSentimentInput(e.target.value)}
              placeholder="Enter a sample book review..."
              className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <button
              type="submit"
              disabled={analyzingSentiment}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all"
            >
              {analyzingSentiment ? 'Analyzing...' : 'Analyze Sentiment'}
            </button>
          </form>

          {sentimentResult && (
            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase text-slate-400 block">Compound Polarity</span>
                <span className="text-lg font-extrabold text-slate-900">
                  {sentimentResult.compound_score > 0 ? '+' : ''}{sentimentResult.compound_score}
                </span>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase ${sentimentResult.sentiment_label === 'positive'
                ? 'bg-emerald-100 text-emerald-800'
                : sentimentResult.sentiment_label === 'negative'
                  ? 'bg-rose-100 text-rose-800'
                  : 'bg-slate-200 text-slate-700'
                }`}>
                {sentimentResult.sentiment_label}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Interactive Member Loan Summary View */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 card-shadow">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Member Activity Profile</h3>
            <p className="text-xs text-slate-500">Filter by name, role, or members with overdue/pending fines.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search name or email..."
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              className="text-xs px-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />

            {['all', 'member', 'librarian', 'admin'].map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase transition-colors ${roleFilter === r
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
              >
                {r}
              </button>
            ))}

            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 ml-1 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFlagged}
                onChange={(e) => setOnlyFlagged(e.target.checked)}
                className="rounded text-rose-600 focus:ring-rose-500"
              />
              <span>Overdue / Fines Only</span>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold">
              <tr>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Total Loans</th>
                <th className="py-3 px-4">Active</th>
                <th className="py-3 px-4">Overdue</th>
                <th className="py-3 px-4">Fines Incurred</th>
                <th className="py-3 px-4">Pending Fines</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">
                    No members match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((m) => (
                  <tr key={m.member_id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <span className="font-bold text-slate-900 block">{m.member_name}</span>
                      <span className="text-[11px] text-slate-400">{m.email}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {m.role}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">{m.total_loans_count}</td>
                    <td className="py-3 px-4 text-indigo-600 font-bold">{m.active_loans_count}</td>
                    <td className="py-3 px-4">
                      <span className={m.overdue_loans_count > 0 ? 'text-rose-600 font-bold' : 'text-slate-400'}>
                        {m.overdue_loans_count}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700">Rs. {Number(m.total_fines_accrued || 0).toFixed(2)}</td>
                    <td className="py-3 px-4">
                      <span className={m.total_fines_pending > 0 ? 'text-rose-600 font-bold' : 'text-emerald-600 font-bold'}>
                        Rs. {Number(m.total_fines_pending || 0).toFixed(2)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
