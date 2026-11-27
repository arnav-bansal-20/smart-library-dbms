import React, { useState, useEffect } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function RecommendationsPage({ onSelectBook }) {
  const { user } = useAuth();
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadRecommendations();
    }
  }, [user]);

  const loadRecommendations = async () => {
    setLoading(true);
    try {
      const data = await apiClient.getRecommendations(user.member_id);
      setRecommendations(data.recommendations || []);
    } catch (err) {
      console.error('Error fetching recommendations:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      <div className="bg-gradient-to-r from-purple-700 to-indigo-800 rounded-3xl p-8 sm:p-10 text-white shadow-xl mb-8">
        <div className="inline-flex items-center space-x-2 bg-purple-500/40 text-purple-100 px-3 py-1 rounded-full text-xs font-semibold mb-4 backdrop-blur-sm">
          <span>🧠 Personalized NLP Recommender Engine</span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight mb-2">Books Recommended For You</h1>
        <p className="text-purple-100 text-sm max-w-2xl">
          Personalized book suggestions tailored to your borrowing history and reading interests.
        </p>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-400 font-medium">Computing your recommendations vector...</div>
      ) : recommendations.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          No recommendations available yet. Start borrowing books from the catalog to build your profile!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recommendations.map((rec) => (
            <div
              key={rec.book_id}
              onClick={() => onSelectBook(rec.book_id)}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden card-shadow card-shadow-hover cursor-pointer p-6 flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start gap-2 mb-3">
                  <span className="text-[11px] font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-md uppercase tracking-wider">
                    {rec.category_name}
                  </span>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                    {Math.round(rec.similarity_score * 100)}% Match
                  </span>
                </div>

                <h3 className="font-bold text-slate-900 text-lg mb-1 leading-snug">
                  {rec.title}
                </h3>
                <p className="text-xs text-slate-500 font-medium mb-3">
                  By {rec.authors?.join(', ') || 'Various Authors'}
                </p>

                <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-3 mb-4">
                  <p className="text-[11px] font-semibold text-purple-900">
                    💡 {rec.recommendation_reason}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-between items-center text-xs">
                <span className={`font-bold ${rec.available_copies > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                  {rec.available_copies > 0 ? `${rec.available_copies} available` : 'Out of stock'}
                </span>
                <span className="text-indigo-600 font-bold hover:underline">View Book →</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
