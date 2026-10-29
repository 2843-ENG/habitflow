import React, { useState } from 'react';
import {
  LayoutGrid,
  Crosshair,
  FolderKanban,
  Gift,
  Plus,
  ChevronDown,
  LogOut,
  KeyRound,
  UserCheck,
  Edit3,
  Bell,
} from 'lucide-react';
import { GrowthStage, UserProfile } from '../types';
import { DEFAULT_USER_PROFILE } from '../storage';
import { UserAvatar } from './UserAvatar';

export type TabType = 'today' | 'overview' | 'challenges' | 'reminders' | 'points';

interface AppSidebarProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  totalPoints: number;
  earnedPoints: number;
  growthStage: GrowthStage;
  todayCompletedCount: number;
  totalHabitsCount: number;
  activeChallengesCount?: number;
  unusedCardsCount?: number;
  userProfile?: UserProfile;
  onOpenNewHabitModal: () => void;
  onOpenEditProfile?: () => void;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  onLogout?: () => void;
  onChangePassword?: () => void;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  activeTab,
  setActiveTab,
  totalPoints,
  earnedPoints,
  growthStage,
  userProfile = DEFAULT_USER_PROFILE,
  onOpenNewHabitModal,
  onOpenEditProfile,
  mobileMenuOpen,
  setMobileMenuOpen,
  onLogout,
  onChangePassword,
}) => {
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  // Main navigation items
  const navItems = [
    {
      id: 'today' as TabType,
      label: '今日工作台',
      icon: LayoutGrid,
    },
    {
      id: 'overview' as TabType,
      label: '习惯追踪',
      icon: Crosshair,
    },
    {
      id: 'challenges' as TabType,
      label: '极限挑战',
      icon: FolderKanban,
    },
    {
      id: 'reminders' as TabType,
      label: '提醒中心',
      icon: Bell,
    },
    {
      id: 'points' as TabType,
      label: '卡牌集市',
      icon: Gift,
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden animate-in fade-in"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-64 bg-[#f7f5f0] dark:bg-[#0b1120] border-r border-[#e8e2d8] dark:border-slate-800/80 flex flex-col justify-between transition-transform duration-300 ease-in-out md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Top Area */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-5 pt-6 pb-4 flex flex-col">
          {/* 1. Brand Logo */}
          <div className="flex items-center gap-3 mb-6 px-1">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#5c67f2] to-[#808cf8] flex items-center justify-center text-white font-bold text-base shadow-md shadow-indigo-500/25">
              律
            </div>
            <div>
              <span className="text-base font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                自律流 · HabitFlow
              </span>
              <span className="block text-[10px] text-slate-400 font-medium">
                心流专注与成长管理
              </span>
            </div>
          </div>

          {/* 2. Main Navigation List */}
          <nav className="space-y-1 mb-6">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center px-3.5 py-3 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-[#eeedfd] dark:bg-indigo-950/60 text-[#5c67f2] dark:text-indigo-300 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-[#f2ece2] dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`w-4.5 h-4.5 ${
                        isActive ? 'text-[#5c67f2] dark:text-indigo-400' : 'text-slate-400'
                      }`}
                    />
                    <span className="leading-none text-sm font-semibold">{item.label}</span>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* 3. ADD NEW TASK Big Violet Button */}
          <div className="mt-auto pt-2">
            <button
              type="button"
              onClick={() => {
                onOpenNewHabitModal();
                setMobileMenuOpen(false);
              }}
              className="w-full bg-[#5c67f2] hover:bg-[#4f5bd5] text-white rounded-2xl py-3.5 px-3 flex flex-col items-center justify-center gap-1.5 shadow-lg shadow-indigo-500/25 active:scale-98 transition-all cursor-pointer group"
            >
              <div className="w-7 h-7 rounded-full bg-white/20 group-hover:bg-white/30 flex items-center justify-center transition-colors">
                <Plus className="w-4.5 h-4.5 text-white stroke-[2.5]" />
              </div>
              <span className="text-xs font-bold tracking-wider">
                种植新习惯
              </span>
            </button>
          </div>
        </div>

        {/* 4. User Profile Card at Bottom (Customizable Avatar & Name) */}
        <div className="p-4 border-t border-[#eee8df] dark:border-slate-800 relative">
          <div
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <UserAvatar
                avatar={userProfile.avatar}
                name={userProfile.name}
                size="md"
                className="ring-2 ring-indigo-500/15 group-hover:ring-indigo-500/30 transition-all shadow-xs"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate flex items-center gap-1">
                  <span>{userProfile.name || DEFAULT_USER_PROFILE.name}</span>
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {userProfile.tagline ? `${userProfile.tagline} · ` : ''}{growthStage.title}
                </div>
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 ml-1 shrink-0 group-hover:text-slate-600 transition-colors" />
          </div>

          {userMenuOpen && (
            <div className="absolute bottom-full left-4 right-4 mb-2 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 rounded-2xl shadow-xl p-1.5 z-30 space-y-1 animate-in fade-in zoom-in-95 duration-150">
              {/* Edit Profile Option */}
              {onOpenEditProfile && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenEditProfile();
                    setUserMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-[#5c67f2] rounded-xl cursor-pointer transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#5c67f2]" />
                  <span>自定义头像与名称</span>
                </button>
              )}

              {onChangePassword && (
                <button
                  type="button"
                  onClick={() => {
                    onChangePassword();
                    setUserMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl cursor-pointer transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                  <span>修改密码</span>
                </button>
              )}

              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setUserMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>退出登录</span>
                </button>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
