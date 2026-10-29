import React from 'react';
import { CheckCircle2, BarChart3, Gift, Cloud, Plus, Flame, Sparkles } from 'lucide-react';
import { GrowthStage } from '../types';
import { GrowthStageIcon } from './GrowthStageIcon';

interface HeaderProps {
  activeTab: 'today' | 'visualize' | 'points' | 'cloudflare' | 'push';
  setActiveTab: (tab: any) => void;
  totalPoints: number;
  growthStage: GrowthStage;
  onOpenNewHabitModal: () => void;
  todayCompletedCount: number;
  totalHabitsCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  totalPoints,
  growthStage,
  onOpenNewHabitModal,
  todayCompletedCount,
  totalHabitsCount,
}) => {
  return (
    <header className="bg-white/95 backdrop-blur-md sticky top-0 z-30 border-b border-slate-200/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-3">
          
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-sm shadow-emerald-600/20">
              <CheckCircle2 className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-bold text-slate-900 tracking-tight">
                  HabitFlow
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                  养成版
                </span>
              </div>
              <p className="text-[11px] text-slate-500 hidden md:block">
                点滴习惯 · 持续精进 · 积分激励
              </p>
            </div>
          </div>

          {/* Desktop Navigation Segment Tabs */}
          <nav className="hidden lg:flex items-center p-1 bg-slate-100/80 rounded-xl border border-slate-200/60">
            <button
              id="nav-tab-today"
              onClick={() => setActiveTab('today')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                activeTab === 'today'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>今日打卡</span>
              <span className={`ml-1 text-[11px] px-1.5 py-0.2 rounded-full font-medium ${
                todayCompletedCount === totalHabitsCount && totalHabitsCount > 0
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-slate-200 text-slate-700'
              }`}>
                {todayCompletedCount}/{totalHabitsCount}
              </span>
            </button>

            <button
              id="nav-tab-visualize"
              onClick={() => setActiveTab('visualize')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                activeTab === 'visualize'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
              <span>数据统计</span>
            </button>

            <button
              id="nav-tab-points"
              onClick={() => setActiveTab('points')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                activeTab === 'points'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <Gift className="w-3.5 h-3.5 text-amber-500" />
              <span>积分商城</span>
            </button>

            <button
              id="nav-tab-cloudflare"
              onClick={() => setActiveTab('cloudflare')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                activeTab === 'cloudflare'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              <Cloud className="w-3.5 h-3.5 text-sky-500" />
              <span>Cloudflare D1</span>
            </button>
          </nav>

          {/* Right Area: Points badge & Add habit action */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              id="header-points-summary-btn"
              onClick={() => setActiveTab('points')}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-all text-left"
              title="查看积分与成长等级"
            >
              <div className="w-5 h-5 flex items-center justify-center text-emerald-600">
                <GrowthStageIcon level={growthStage.level} size="sm" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900 leading-tight flex items-center gap-1">
                  <span>{totalPoints}</span>
                  <span className="text-[10px] text-amber-600 font-medium">积分</span>
                </div>
                <div className="text-[10px] text-slate-500 leading-none">
                  {growthStage.title}
                </div>
              </div>
            </button>

            <button
              id="header-add-habit-btn"
              onClick={onOpenNewHabitModal}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden sm:inline">新建习惯</span>
            </button>
          </div>

        </div>

        {/* Mobile secondary navigation strip */}
        <div className="lg:hidden flex items-center justify-around py-2 border-t border-slate-100 overflow-x-auto gap-1">
          <button
            onClick={() => setActiveTab('today')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              activeTab === 'today' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>今日打卡 ({todayCompletedCount}/{totalHabitsCount})</span>
          </button>
          <button
            onClick={() => setActiveTab('visualize')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              activeTab === 'visualize' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>数据统计</span>
          </button>
          <button
            onClick={() => setActiveTab('points')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              activeTab === 'points' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>积分商城</span>
          </button>
          <button
            onClick={() => setActiveTab('cloudflare')}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
              activeTab === 'cloudflare' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>D1 同步</span>
          </button>
        </div>
      </div>
    </header>
  );
};
