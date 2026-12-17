import React, { useState } from 'react';
import { ArrowLeft, Info, Lock, UserCheck } from 'lucide-react';
import { useLearnSphere } from '../context/LearnSphereContext';

interface AuthPageProps {
  initialMode: 'login' | 'register';
  redirectNotice?: string;
  onBackLanding: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialMode, redirectNotice, onBackLanding }) => {
  const { login, register, loginDemo } = useLearnSphere();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [focusArea, setFocusArea] = useState('Data Science & Quantitative Methods');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(45);
  const [rememberMe, setRememberMe] = useState(false);

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await login(email, password, rememberMe);
        if (!res.ok) setError(res.error || 'Unable to sign in.');
      } else {
        const res = await register({
          name,
          email,
          password,
          focusArea,
          dailyGoalMinutes,
        });
        if (!res.ok) setError(res.error || 'Unable to create account.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setBusy(true);
    try {
      await loginDemo();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF7F0] text-[#172B24] flex flex-col">
      <header className="border-b border-[#E5DDD0] bg-[#FBF7F0]">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <button
            type="button"
            onClick={onBackLanding}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#4D625A] hover:text-[#172B24] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to LearnSphere
          </button>
          <span className="font-display text-lg font-bold text-[#172B24]">LearnSphere</span>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10 grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E5DDD0] rounded-2xl p-6 sm:p-8">
          {redirectNotice && (
            <div className="mb-5 p-3.5 rounded-xl bg-[#FFF3ED] border border-[#F5CBB9] text-sm text-[#A43F21] flex items-center gap-2.5">
              <Lock className="w-4 h-4 shrink-0" />
              <span>{redirectNotice}</span>
            </div>
          )}

          <div className="inline-flex items-center gap-1 p-1 bg-[#F5EFE4] border border-[#E5DDD0] rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#172B24] shadow-xs' : 'text-[#4D625A]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#172B24] shadow-xs' : 'text-[#4D625A]'
              }`}
            >
              Create Account
            </button>
          </div>

          <h1 className="font-display text-2xl font-bold text-[#172B24] mb-1.5">
            {mode === 'login' ? 'Sign in to your learning workspace' : 'Create a local learning profile'}
          </h1>
          <p className="text-sm text-[#4D625A] mb-6">
            {mode === 'login'
              ? 'Access your saved courses, flashcards, notes, and assessment history.'
              : 'New accounts are initialized with 4 starter courses and full study tools.'}
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-[#FFF3ED] border border-[#E59C82] text-sm text-[#A43F21]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-[#172B24] mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jordan Rivera"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm text-[#172B24]"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#172B24] mb-1.5">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm text-[#172B24]"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-[#172B24] mb-1.5">
                Password {mode === 'register' && '(minimum 8 characters)'}
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm text-[#172B24]"
              />
            </div>

            {mode === 'register' && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="auth-focus" className="block text-xs font-semibold text-[#172B24] mb-1.5">
                    Primary Learning Focus
                  </label>
                  <input
                    id="auth-focus"
                    type="text"
                    value={focusArea}
                    onChange={(e) => setFocusArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5DDD0] bg-[#FBF7F0] text-sm text-[#172B24]"
                  />
                </div>
