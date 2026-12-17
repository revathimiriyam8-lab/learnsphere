import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { useLearnSphere } from '../context/LearnSphereContext';

export type WorkspaceTab =
  | 'dashboard'
  | 'courses'
  | 'assessments'
  | 'tools'
  | 'analytics'
  | 'settings';

interface AppShellProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  breadcrumb?: string;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'courses', label: 'Courses', icon: BookOpen },
  { id: 'assessments', label: 'Assessments', icon: ClipboardCheck },
  { id: 'tools', label: 'Study Tools', icon: Compass },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AppShell: React.FC<AppShellProps> = ({ activeTab, onSelectTab, breadcrumb, children }) => {
  const { currentUser, logout } = useLearnSphere();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (currentUser?.name || 'L')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderNavContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-[#E5DDD0]">
        <span className="font-display text-xl font-bold text-[#172B24] tracking-tight">LearnSphere</span>
        <p className="text-xs text-[#4D625A] mt-0.5 truncate">Interactive Learning Environment</p>
      </div>

      <nav className="flex-1 p-3 space-y-1" aria-label="Workspace navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#EEF9F4] text-[#1B614A] border border-[#C6E8D9]'
                  : 'text-[#4D625A] hover:bg-[#F5EFE4] hover:text-[#172B24] border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#E5DDD0] space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#FFE9DE] border border-[#F5CBB9] text-[#A43F21] font-display font-bold text-xs flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#172B24] truncate">{currentUser?.name}</p>
            <p className="text-xs text-[#4D625A] truncate">
              {currentUser?.isDemo ? 'Local Demo Session' : currentUser?.email}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#E5DDD0] bg-white hover:bg-[#FFF3ED] text-xs font-semibold text-[#172B24] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FBF7F0] text-[#172B24] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-[#E5DDD0] sticky top-0 h-screen">
        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#172B24]/30"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[85vw] bg-white border-r border-[#E5DDD0] h-full z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-[#4D625A] hover:bg-[#F5EFE4] cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
            {renderNavContent()}
          </aside>
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-[#FBF7F0]/95 backdrop-blur-sm border-b border-[#E5DDD0] px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E5DDD0] bg-white text-[#172B24] cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-[#4D625A]">Workspace</span>
              <span className="text-[#9AA8A1]" aria-hidden="true">/</span>
              <span className="font-display font-bold text-[#172B24] truncate">
                {breadcrumb || NAV_ITEMS.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#4D625A] shrink-0">
            <span className="hidden sm:inline">Daily Goal:</span>
            <span className="font-mono font-semibold text-[#237A5D] tabular-nums">
              {currentUser?.dailyGoalMinutes || 45}m
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
