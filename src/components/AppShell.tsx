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
