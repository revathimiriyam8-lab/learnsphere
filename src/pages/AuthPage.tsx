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
