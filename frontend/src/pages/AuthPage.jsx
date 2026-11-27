import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage({ onSuccess }) {
  const { login, register, quickSwitch } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isRegister) {
        await register({
          name,
          email,
          phone_number: phone,
          password,
          role: 'member'
        });
        await login(email, password);
      } else {
        await login(email, password);
      }
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role) => {
    setLoading(true);
    setError(null);
    try {
      await quickSwitch(role);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto my-10 px-4 animate-fade-in">
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2">
        {/* Left Deep Dark-Mode Showcase Panel */}
        <div className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-violet-900/90 to-slate-900 border-b md:border-b-0 md:border-r border-indigo-500/25 p-8 sm:p-10 text-white flex flex-col justify-between">
          <div className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-fuchsia-400/30 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-cyan-400/25 blur-2xl" />

          <div className="relative">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-md border border-white/30 rounded-2xl flex items-center justify-center text-white font-extrabold text-2xl mb-6">
              SL
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight mb-3">
              Smart Library Management System
            </h1>
            <p className="text-sm text-indigo-100 leading-relaxed">
              Discover books using natural language search, track loans & fines effortlessly, and explore personalized reading recommendations.
            </p>
          </div>

          <div className="relative mt-8 space-y-2.5 text-xs font-semibold text-indigo-50">
            <div className="flex items-center gap-2.5 bg-white/10 px-3.5 py-2.5 rounded-xl backdrop-blur-sm">
              <span>✨</span>
              <span>Conversational Smart Book Search</span>
            </div>
            <div className="flex items-center gap-2.5 bg-white/10 px-3.5 py-2.5 rounded-xl backdrop-blur-sm">
              <span>💬</span>
              <span>Reader Reviews & Sentiment Insights</span>
            </div>
            <div className="flex items-center gap-2.5 bg-white/10 px-3.5 py-2.5 rounded-xl backdrop-blur-sm">
              <span>📊</span>
              <span>Role-Isolated Student, Librarian & Admin Portals</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-8 sm:p-10">
          <div className="mb-6">
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {isRegister ? 'Create Member Account' : 'Sign In'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {isRegister ? 'Register as a student member to start exploring.' : 'Enter your credentials or pick a quick demo role below.'}
            </p>
          </div>

          {/* 1-Click Demo Role Switcher */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 mb-6">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block mb-2 text-center">
              ⚡ Quick 1-Click Demo Login
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleDemoLogin('admin')}
                className="px-2 py-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all shadow-sm text-center"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin('librarian')}
                className="px-2 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all shadow-sm text-center"
              >
                Librarian
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin('member')}
                className="px-2 py-2 bg-gradient-to-r from-emerald-500 to-teal-500 hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all shadow-sm text-center"
              >
                Student
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {isRegister && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    required
                    placeholder="+1-555-0199"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                placeholder="name@student.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-indigo-600 to-violet-600 hover:opacity-95 text-white font-extrabold rounded-xl shadow-md shadow-indigo-100 text-xs transition-all mt-2"
            >
              {loading ? 'Authenticating...' : isRegister ? 'Create Account' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => { setIsRegister(!isRegister); setError(null); }}
              className="text-xs font-bold text-indigo-600 hover:underline"
            >
              {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Register"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
