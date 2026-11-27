import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';

// Category color themes for visual book cover headers
const CATEGORY_THEMES = [
  'from-indigo-800 to-blue-900',
  'from-violet-800 to-fuchsia-900',
  'from-emerald-800 to-teal-900',
  'from-amber-800 to-orange-900',
  'from-rose-800 to-pink-900',
  'from-cyan-800 to-sky-900',
  'from-purple-800 to-indigo-900',
  'from-teal-800 to-emerald-900'
];

export default function CatalogPage({ onSelectBook }) {
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNLPSearch, setIsNLPSearch] = useState(false);
  const [loading, setLoading] = useState(false);
  const [trendingKeywords, setTrendingKeywords] = useState([]);

  useEffect(() => {
    loadCategories();
    loadBooks();
    loadTrending();
  }, []);

  const loadCategories = async () => {
    try {
      const data = await apiClient.getCategories();
      setCategories(data);
    } catch (err) {
      console.error('Error fetching categories:', err);
    }
  };

  const loadTrending = async () => {
    try {
      const data = await apiClient.getTrendingSearches();
      setTrendingKeywords(data);
    } catch (err) {
      console.error('Error loading trending searches:', err);
    }
  };

  const loadBooks = async (catId = selectedCategory) => {
    setLoading(true);
    setIsNLPSearch(false);
    try {
      const params = {};
      if (catId) params.category_id = catId;
      const data = await apiClient.getBooks(params);
      setBooks(data);
    } catch (err) {
      console.error('Error fetching books:', err);
    } finally {
      setLoading(false);
    }
  };

  const runSearch = async (queryText) => {
    if (!queryText.trim()) {
      loadBooks();
      return;
    }
    setLoading(true);
    setIsNLPSearch(true);
    try {
      const resp = await apiClient.searchNLP(queryText);
      setBooks(resp.results || []);
    } catch (err) {
      console.error('NLP Search error:', err);
      const data = await apiClient.getBooks({ search: queryText });
      setBooks(data);
    } finally {
      setLoading(false);
    }
  };

  const handleNLPSearch = (e) => {
    if (e) e.preventDefault();
    runSearch(searchQuery);
  };

  const handleCategoryClick = (catId) => {
    const newCat = selectedCategory === catId ? '' : catId;
    setSelectedCategory(newCat);
    setSearchQuery('');
    loadBooks(newCat);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {/* Deep Dark-Mode Aurora Hero Search Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-indigo-950 via-violet-900/90 to-slate-900 border border-indigo-500/30 rounded-3xl p-7 sm:p-11 text-white shadow-2xl mb-9">
        {/* Decorative background glows */}
        <div className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-fuchsia-400/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-cyan-400/25 blur-3xl" />

        <div className="relative max-w-3xl">
          <div className="inline-flex items-center space-x-2 bg-white/15 border border-white/25 text-white px-3.5 py-1 rounded-full text-xs font-bold mb-4 backdrop-blur-md">
            <span>✨ Intelligent Natural Language Search</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight mb-3 leading-tight">
            Find the Right Book, Instantly.
          </h1>
          <p className="text-indigo-100 text-sm sm:text-base mb-6">
            Ask in plain English — try{' '}
            <button
              type="button"
              onClick={() => {
                const q = 'beginner books on machine learning';
                setSearchQuery(q);
                runSearch(q);
              }}
              className="font-bold text-white underline decoration-amber-300 decoration-2 underline-offset-4 hover:text-amber-200"
            >
              "beginner books on machine learning"
            </button>{' '}
            or{' '}
            <button
              type="button"
              onClick={() => {
                const q = 'distributed systems consensus';
                setSearchQuery(q);
                runSearch(q);
              }}
              className="font-bold text-white underline decoration-cyan-300 decoration-2 underline-offset-4 hover:text-cyan-200"
            >
              "distributed systems consensus"
            </button>
            .
          </p>

          {/* Glassmorphic Search Bar */}
          <form onSubmit={handleNLPSearch} className="flex flex-col sm:flex-row gap-2.5 bg-white/15 p-2 rounded-2xl backdrop-blur-md border border-white/25 shadow-xl">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Describe what you want to learn (e.g. operating systems memory, clean code...)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-5 py-3.5 rounded-xl text-slate-800 placeholder-slate-400 bg-white focus:outline-none focus:ring-2 focus:ring-amber-300 text-sm font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => { setSearchQuery(''); loadBooks(); }}
                  className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-700 text-xs font-bold"
                >
                  Clear
                </button>
              )}
            </div>
            <button
              type="submit"
              className="px-7 py-3.5 bg-slate-950 hover:bg-slate-900 text-white font-extrabold rounded-xl shadow-lg transition-all text-sm shrink-0"
            >
              Search Catalog
            </button>
          </form>

          {/* Trending Searches Pills */}
          {trendingKeywords.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-indigo-100">Trending searches:</span>
              {trendingKeywords.slice(0, 6).map((t, i) => (
                <button
                  key={i}
                  onClick={() => { setSearchQuery(t.keyword); runSearch(t.keyword); }}
                  className="bg-white/15 hover:bg-white/30 border border-white/20 px-3 py-1 rounded-full text-white font-semibold transition-all"
                >
                  #{t.keyword}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Pills Filter */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Browse by Category</h2>
          {selectedCategory && (
            <button
              onClick={() => handleCategoryClick('')}
              className="text-xs text-indigo-600 font-bold hover:underline"
            >
              Show All
            </button>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => handleCategoryClick('')}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
              selectedCategory === ''
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-200'
                : 'bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-700'
            }`}
          >
            All Books
          </button>
          {categories.map((c) => (
            <button
              key={c.category_id}
              onClick={() => handleCategoryClick(c.category_id)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                selectedCategory === c.category_id
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-200'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-700'
              }`}
            >
              {c.category_name}
            </button>
          ))}
        </div>
      </div>

      {/* Search Mode Status Bar */}
      <div className="flex justify-between items-center mb-6">
        <p className="text-sm font-medium text-slate-600">
          Showing <span className="font-extrabold text-slate-900">{books.length}</span> titles
          {isNLPSearch && (
            <span className="ml-2 px-3 py-1 rounded-full text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm">
              Ranked by Relevance
            </span>
          )}
        </p>
      </div>

      {/* Book Grid */}
      {loading ? (
        <div className="flex justify-center items-center py-24 text-slate-400 font-medium">
          Searching catalog...
        </div>
      ) : books.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-300">
          <p className="text-base font-bold text-slate-700 mb-1">No matching books found</p>
          <p className="text-xs text-slate-500 mb-4">Try broadening your search query or selecting another category.</p>
          <button
            onClick={() => { setSearchQuery(''); loadBooks(''); }}
            className="px-5 py-2.5 bg-indigo-600 text-white text-xs font-bold rounded-xl shadow-sm"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {books.map((b, idx) => {
            const theme = CATEGORY_THEMES[(b.category_id || idx) % CATEGORY_THEMES.length];
            return (
              <div
                key={b.book_id}
                onClick={() => onSelectBook(b.book_id)}
                className="group bg-white rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1.5 transition-all duration-200 cursor-pointer flex flex-col justify-between"
              >
                <div>
                  {/* Vibrant Book Cover Accent Banner */}
                  <div className={`h-20 bg-gradient-to-r ${theme} p-4 flex items-start justify-between relative overflow-hidden`}>
                    <div className="pointer-events-none absolute -right-4 -bottom-6 w-20 h-20 rounded-full bg-white/15" />
                    <span className="text-[10px] font-extrabold text-white bg-black/20 backdrop-blur-sm px-2.5 py-1 rounded-full uppercase tracking-wider">
                      {b.category?.category_name || b.category_name || 'General'}
                    </span>
                    {b.similarity_score !== undefined && (
                      <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-white text-emerald-700 shadow-sm">
                        {Math.round(b.similarity_score * 100)}% Match
                      </span>
                    )}
                  </div>

                  <div className="p-5">
                    <h3 className="font-extrabold text-slate-900 text-base leading-snug mb-1.5 line-clamp-2 group-hover:text-indigo-600 transition-colors">
                      {b.title}
                    </h3>

                    <p className="text-xs text-slate-500 font-semibold mb-3">
                      By {b.authors?.map((a) => a.author_name || a).join(', ') || 'Various Authors'}
                    </p>

                    {b.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {b.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 flex justify-between items-center text-xs">
                  <span className={`font-bold px-2 py-0.5 rounded-md ${
                    b.available_copies > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-600'
                  }`}>
                    {b.available_copies > 0 ? `${b.available_copies} available` : 'Out of Stock'}
                  </span>
                  <div className="flex items-center space-x-1">
                    <span className="text-amber-500 font-extrabold">
                      ★ {b.average_rating || (b.avg_sentiment ? (3 + b.avg_sentiment * 2).toFixed(1) : '4.5')}
                    </span>
                    {b.total_reviews > 0 && <span className="text-slate-400">({b.total_reviews})</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
