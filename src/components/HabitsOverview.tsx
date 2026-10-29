/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Calendar,
  Award,
  TrendingUp,
  Flame,
  BookOpen,
  CheckCircle2,
  Clock,
  Sparkles,
  Plus,
  Search,
  Filter,
  ArrowUpDown,
  ChevronRight,
  ShieldAlert,
  Edit2,
  Trash2,
  Quote,
  Check,
  RotateCcw,
  CheckCheck,
  CalendarOff,
  Target,
} from 'lucide-react';
import { Habit, CheckInRecord, CategoryItem, ReflectionMood, HabitLeaveRecord, StreakConfig } from '../types';
import { DEFAULT_CATEGORIES, getUrgencyConfig, isHabitScheduledForDate, getMoodConfig, getTodayDateString, formatFrequencyLabel, getIntervalCycleStatus, calculateStreakPercentageBonus } from '../storage';
import { IconRenderer } from './IconRenderer';
import { useHorizontalScroll } from '../hooks/useHorizontalScroll';
import { HabitTimelineModal } from './HabitTimelineModal';
import { CultivatedConfirmModal } from './CultivatedConfirmModal';

interface HabitsOverviewProps {
  habits: Habit[];
  checkins: CheckInRecord[];
  leaves?: HabitLeaveRecord[];
  todayDateStr: string;
  categories?: CategoryItem[];
  onEditHabit: (habit: Habit) => void;
  onDeleteHabit: (habitId: string) => void;
  onOpenNewHabitModal: () => void;
  onCultivateHabit: (habitId: string) => void;
  onUnarchiveHabit: (habitId: string) => void;
  onSaveReflection: (habitId: string, date: string, notes: string, mood?: ReflectionMood) => void;
  onDeleteReflection?: (checkinId: string) => void;
  onOpenLeaveModal?: (habit: Habit, date?: string) => void;
  streakConfig?: StreakConfig;
}

export const HabitsOverview: React.FC<HabitsOverviewProps> = ({
  habits,
  checkins,
  leaves = [],
  todayDateStr,
  categories = DEFAULT_CATEGORIES,
  onEditHabit,
  onDeleteHabit,
  onOpenNewHabitModal,
  onCultivateHabit,
  onUnarchiveHabit,
  onSaveReflection,
  onDeleteReflection,
  onOpenLeaveModal,
  streakConfig,
}) => {
  const [activeTab, setActiveTab] = useState<'in_progress' | 'cultivated'>('in_progress');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [sortBy, setSortBy] = useState<'streak' | 'rate' | 'days' | 'created'>('streak');

  // Selected habit for Detailed Timeline Modal
  const [selectedHabitForTimeline, setSelectedHabitForTimeline] = useState<Habit | null>(null);

  // Selected habit for 5-Second Cultivated Confirmation Modal
  const [habitToCultivate, setHabitToCultivate] = useState<Habit | null>(null);
  const [habitToDelete, setHabitToDelete] = useState<Habit | null>(null);

  const activeCategories = categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES;
  const categoryScrollRef = useHorizontalScroll<HTMLDivElement>();

  useEffect(() => {
    if (selectedCategory !== 'all' && !activeCategories.some((c) => c.id === selectedCategory)) {
      setSelectedCategory('all');
    }
  }, [activeCategories, selectedCategory]);

  // Helper: compute metrics for a single habit
  const getHabitStats = useCallback((habit: Habit) => {
    const startDateStr = habit.startDate || habit.createdAt?.slice(0, 10) || todayDateStr || getTodayDateString();
    const startD = new Date(startDateStr + 'T00:00:00');
    const todayD = new Date((todayDateStr || getTodayDateString()) + 'T00:00:00');
    startD.setHours(0, 0, 0, 0);
    todayD.setHours(0, 0, 0, 0);

    let daysElapsed = 1;
    if (startD.getTime() <= todayD.getTime()) {
      const diffTime = todayD.getTime() - startD.getTime();
      daysElapsed = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
    }

    // Filter checkins for this habit
    const habitCheckins = checkins.filter((c) => c.habitId === habit.id);
    const completedDatesSet = new Set(habitCheckins.map((c) => c.date));
    const completedDays = completedDatesSet.size;

    // Filter leaves for this habit
    const habitLeaves = leaves.filter((l) => l.habitId === habit.id);
    const leaveDatesSet = new Set(habitLeaves.map((l) => l.date));
    const leaveDaysCount = leaveDatesSet.size;

    // Count scheduled days
    let scheduledDays = 0;
    for (let i = 0; i < daysElapsed; i++) {
      const d = new Date(startD);
      d.setDate(startD.getDate() + i);
      if (isHabitScheduledForDate(habit, d)) {
        scheduledDays++;
      }
    }

    // Exclude excused leave days from completion rate denominator
    const effectiveScheduled = Math.max(1, scheduledDays - leaveDaysCount);
    const completionRate = Math.min(100, Math.round((completedDays / effectiveScheduled) * 100));
    const missedDays = Math.max(0, scheduledDays - completedDays - leaveDaysCount);

    // Reflections count
    const reflections = habitCheckins.filter((c) => c.notes && c.notes.trim().length > 0);
    const reflectionsCount = reflections.length;
    const latestReflection = reflections.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))[0];

    return {
      startDateStr,
      daysElapsed,
      completedDays,
      leaveDaysCount,
      missedDays,
      scheduledDays: effectiveScheduled,
      completionRate,
      reflectionsCount,
      latestReflection,
    };
  }, [checkins, leaves, todayDateStr]);

  // Pre-compute and memoize stats for all habits to avoid expensive O(N log N) recalculations during sort & render
  const statsMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getHabitStats>>();
    habits.forEach((habit) => {
      map.set(habit.id, getHabitStats(habit));
    });
    return map;
  }, [habits, getHabitStats]);

  // Helper to get stats safely from memoized map
  const getCachedStats = (habit: Habit) => {
    return statsMap.get(habit.id) || getHabitStats(habit);
  };

  // Split in-progress vs cultivated
  const inProgressHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const cultivatedHabits = useMemo(() => habits.filter((h) => !!h.archived), [habits]);

  const currentList = activeTab === 'in_progress' ? inProgressHabits : cultivatedHabits;

  // Filter & Sort
  const filteredHabits = useMemo(() => {
    return currentList
      .filter((h) => {
        const matchCat = selectedCategory === 'all' || h.category === selectedCategory;
        const kw = searchKeyword.toLowerCase().trim();
        const matchKw = !kw || h.title.toLowerCase().includes(kw) || h.description?.toLowerCase().includes(kw);
        return matchCat && matchKw;
      })
      .sort((a, b) => {
        const statsA = getCachedStats(a);
        const statsB = getCachedStats(b);

        if (sortBy === 'rate') return statsB.completionRate - statsA.completionRate;
        if (sortBy === 'days') return statsB.daysElapsed - statsA.daysElapsed;
        if (sortBy === 'created') return b.createdAt.localeCompare(a.createdAt);
        return b.currentStreak - a.currentStreak;
      });
  }, [currentList, selectedCategory, searchKeyword, sortBy, statsMap]);

  // Overall Global Stats
  const totalInProgress = inProgressHabits.length;
  const totalCultivated = cultivatedHabits.length;
  const totalReflectionsAll = checkins.filter((c) => c.notes?.trim()).length;

  return (
    <div className="space-y-6">
      {/* 1. Top Summary KPI Rail: Clean Executive Studio Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="dashboard-card p-4.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5c67f2] dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none">
              {totalInProgress}
            </div>
            <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1">
              当前培育中习惯
            </div>
          </div>
        </div>

        <div className="dashboard-card p-4.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none">
              {totalCultivated}
            </div>
            <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1">
              已养成成果归档
            </div>
          </div>
        </div>

        <div className="dashboard-card p-4.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5c67f2] dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 text-amber-500" />
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none">
              {checkins.length}
            </div>
            <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1">
              累计打卡总次数
            </div>
          </div>
        </div>
      </div>

      {/* 2. Search, Status Switcher & Category Bar */}
      <div className="dashboard-card p-4 space-y-3.5 shadow-2xs">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search box */}
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="搜索习惯名称或描述..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5c67f2]/20 focus:border-[#5c67f2]"
            />
          </div>

          {/* In-Progress vs Cultivated Switcher & New Habit Button */}
          <div className="flex items-center justify-between sm:justify-end gap-2 w-full md:w-auto flex-wrap sm:flex-nowrap">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 flex-1 sm:flex-initial justify-center sm:justify-start">
              <button
                type="button"
                onClick={() => setActiveTab('in_progress')}
                className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold ${
                  activeTab === 'in_progress'
                    ? 'bg-[#fcfbf7] dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[#eee8df] dark:border-slate-700/60 shadow-2xs'
                    : 'hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Sparkles className={`w-3.5 h-3.5 ${activeTab === 'in_progress' ? 'text-[#5c67f2]' : 'text-slate-400'}`} />
                <span>培育中</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('cultivated')}
                className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold ${
                  activeTab === 'cultivated'
                    ? 'bg-[#fcfbf7] dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[#eee8df] dark:border-slate-700/60 shadow-2xs'
                    : 'hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Award className={`w-3.5 h-3.5 ${activeTab === 'cultivated' ? 'text-amber-500' : 'text-slate-400'}`} />
                <span>已养成</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenNewHabitModal}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>新建习惯</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div
          ref={categoryScrollRef}
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5 w-full max-w-full touch-pan-x cursor-grab active:cursor-grabbing select-none"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer shrink-0 whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-[#5c67f2] text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700'
            }`}
          >
            全部
          </button>
          {activeCategories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCategory(c.id)}
              className={`px-3.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                selectedCategory === c.id
                  ? 'bg-[#5c67f2] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Habit Cards Grid */}
      {filteredHabits.length === 0 ? (
        <div className="dashboard-card p-12 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-[#5c67f2] mx-auto opacity-70" />
          <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {activeTab === 'in_progress' ? '暂无培育中的习惯目标' : '暂无已养成荣誉归档的习惯'}
          </div>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {activeTab === 'in_progress'
              ? '点击上方「新建习惯」，开启你的崭新自律探索之旅！'
              : '当某个习惯坚持卓有成效并完全融入日常生活时，可将其归档至荣誉榜。'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4.5">
          {filteredHabits.map((habit) => {
            const stats = getHabitStats(habit);
            const urgencyMeta = getUrgencyConfig(habit.urgency);

            return (
              <div
                key={habit.id}
                className={`dashboard-card p-4.5 flex flex-col justify-between gap-3.5 hover:border-[#5c67f2]/50 transition-all duration-200 relative overflow-hidden group ${
                  habit.backgroundImage ? 'border-indigo-200/80 dark:border-indigo-900/50 shadow-md' : ''
                }`}
              >
                {/* Background Image Layer if Present with Smooth Directional Gradient Transition */}
                {habit.backgroundImage && (
                  <>
                    <div
                      className="absolute inset-0 z-0 transition-transform duration-700 group-hover:scale-105"
                      style={{
                        backgroundImage: `url(${habit.backgroundImage})`,
                        backgroundPosition: `${habit.bgPositionX ?? 50}% ${habit.bgPositionY ?? 50}%`,
                        backgroundSize:
                          habit.bgFit === 'contain'
                            ? 'contain'
                            : habit.bgFit === 'fill'
                            ? '100% 100%'
                            : habit.bgFit === 'tile'
                            ? 'auto'
                            : `${habit.bgScale ?? 100}%`,
                        backgroundRepeat: habit.bgFit === 'tile' ? 'repeat' : 'no-repeat',
                      }}
                    />
                    {/* Elegant, high-fidelity uniform glassmorphic tint overlay to guarantee contrast and 100% legibility naturally without ugly text-shadow glare */}
                    <div className="absolute inset-0 z-0 pointer-events-none bg-white/65 dark:bg-slate-950/55 backdrop-blur-[1px]" />
                  </>
                )}

                {/* Top Section */}
                <div className="space-y-3 relative z-10">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        habit.backgroundImage
                          ? 'bg-white/30 dark:bg-slate-900/40 backdrop-blur-[2px] border border-white/50 dark:border-white/10 text-[#5c67f2] dark:text-indigo-300 shadow-xs'
                          : 'bg-[#eeedfd] dark:bg-indigo-950/60 text-[#5c67f2] dark:text-indigo-300'
                      }`}>
                        <IconRenderer name={habit.icon} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className={`text-xs font-bold truncate ${
                          habit.backgroundImage
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-800 dark:text-slate-100'
                        }`} title={habit.title}>
                          {habit.title}
                        </h3>
                        <div className={`flex items-center gap-1.5 mt-1 text-[10px] ${
                          habit.backgroundImage
                            ? 'text-slate-600 dark:text-slate-300 font-semibold'
                            : 'text-slate-400'
                        }`}>
                          <span>{formatFrequencyLabel(habit)}</span>
                          <span>·</span>
                          <span>+{habit.rewardPoints} 积分</span>
                        </div>
                      </div>
                    </div>

                    {/* Top Right Badges */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* Completion Rate Badge */}
                      <div className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md font-mono ${
                        habit.backgroundImage
                          ? 'bg-white/35 dark:bg-slate-900/45 backdrop-blur-[2px] border border-white/40 dark:border-white/10 text-[#434eb8] dark:text-indigo-300 shadow-xs'
                          : 'text-[#5c67f2] dark:text-indigo-300 bg-indigo-50/90 dark:bg-indigo-950/70 border border-indigo-100/80 dark:border-indigo-900/40'
                      }`}>
                        <span>{stats.completionRate}%</span>
                      </div>

                      {/* Streak Badge */}
                      {habit.currentStreak > 0 && (() => {
                        const isStreakOn = streakConfig ? streakConfig.enabled : true;
                        const streakBonus = (habit.enableStreakBonus !== false && isStreakOn)
                          ? calculateStreakPercentageBonus(habit.rewardPoints || 10, habit.currentStreak, streakConfig)
                          : { bonusPoints: 0, percent: 0 };
                        return (
                          <div
                            title={`连续打卡 ${habit.currentStreak} 天${streakBonus.bonusPoints > 0 ? ` · 享有 +${streakBonus.percent}% 积分加成 (+${streakBonus.bonusPoints} 分)` : (habit.enableStreakBonus === false ? ' · 本任务已关闭加成' : '')}`}
                            className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              habit.backgroundImage
                                ? 'bg-amber-500/25 dark:bg-amber-950/60 backdrop-blur-[2px] border border-amber-400/40 dark:border-amber-700/30 text-amber-900 dark:text-amber-200 shadow-xs'
                                : 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border border-amber-200/60 dark:border-amber-800/60'
                            }`}
                          >
                            <Flame className="w-3 h-3 fill-amber-500 text-amber-500 animate-pulse" />
                            <span>{habit.currentStreak}天</span>
                            {streakBonus.bonusPoints > 0 && (
                              <span>+{streakBonus.percent}%</span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Description */}
                  {habit.description && (
                    <p className={`text-[11px] line-clamp-1 ${
                      habit.backgroundImage
                        ? 'text-slate-700 dark:text-slate-300 font-semibold'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}>
                      {habit.description}
                    </p>
                  )}

                  {/* 4-Metric Clean Summary with High-Translucent Glassmorphism */}
                  <div className="grid grid-cols-4 gap-1 sm:gap-1.5 pt-1">
                    <div className={`p-1 sm:p-1.5 text-center rounded-lg transition-all ${
                      habit.backgroundImage
                        ? 'bg-white/45 hover:bg-white/60 dark:bg-slate-900/55 dark:hover:bg-slate-900/70 backdrop-blur-[1px] border border-white/50 dark:border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
                        : 'bg-slate-50/80 dark:bg-slate-800/50'
                    }`}>
                      <div className={`text-[9px] sm:text-[10px] ${
                        habit.backgroundImage
                          ? 'text-slate-500 dark:text-slate-400 font-bold'
                          : 'text-slate-400'
                      }`}>
                        开启
                      </div>
                      <div className={`text-[11px] sm:text-xs font-extrabold mt-0.5 font-mono truncate ${
                        habit.backgroundImage
                          ? 'text-slate-800 dark:text-slate-100'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}>
                        {stats.daysElapsed}天
                      </div>
                    </div>
                    <div className={`p-1 sm:p-1.5 text-center rounded-lg transition-all ${
                      habit.backgroundImage
                        ? 'bg-white/45 hover:bg-white/60 dark:bg-slate-900/55 dark:hover:bg-slate-900/70 backdrop-blur-[1px] border border-white/50 dark:border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
                        : 'bg-slate-50/80 dark:bg-slate-800/50'
                    }`}>
                      <div className={`text-[9px] sm:text-[10px] ${
                        habit.backgroundImage
                          ? 'text-slate-500 dark:text-slate-400 font-bold'
                          : 'text-slate-400'
                      }`}>
                        已打卡
                      </div>
                      <div className={`text-[11px] sm:text-xs font-extrabold mt-0.5 font-mono truncate ${
                        habit.backgroundImage
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {stats.completedDays}天
                      </div>
                    </div>
                    <div className={`p-1 sm:p-1.5 text-center rounded-lg transition-all ${
                      habit.backgroundImage
                        ? 'bg-white/45 hover:bg-white/60 dark:bg-slate-900/55 dark:hover:bg-slate-900/70 backdrop-blur-[1px] border border-white/50 dark:border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
                        : 'bg-slate-50/80 dark:bg-slate-800/50'
                    }`}>
                      <div className={`text-[9px] sm:text-[10px] ${
                        habit.backgroundImage
                          ? 'text-slate-500 dark:text-slate-400 font-bold'
                          : 'text-slate-400'
                      }`}>
                        请假
                      </div>
                      <div className={`text-[11px] sm:text-xs font-extrabold mt-0.5 font-mono truncate ${
                        habit.backgroundImage
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}>
                        {stats.leaveDaysCount}天
                      </div>
                    </div>
                    <div className={`p-1 sm:p-1.5 text-center rounded-lg transition-all ${
                      habit.backgroundImage
                        ? 'bg-white/45 hover:bg-white/60 dark:bg-slate-900/55 dark:hover:bg-slate-900/70 backdrop-blur-[1px] border border-white/50 dark:border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
                        : 'bg-slate-50/80 dark:bg-slate-800/50'
                    }`}>
                      <div className={`text-[9px] sm:text-[10px] ${
                        habit.backgroundImage
                          ? 'text-slate-500 dark:text-slate-400 font-bold'
                          : 'text-slate-400'
                      }`}>
                        漏卡
                      </div>
                      <div className={`text-[11px] sm:text-xs font-extrabold mt-0.5 font-mono truncate ${
                        habit.backgroundImage
                          ? 'text-slate-600 dark:text-slate-400'
                          : 'text-slate-500'
                      }`}>
                        {stats.missedDays}天
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Card Actions */}
                <div className={`pt-2.5 flex items-center justify-between gap-1.5 sm:gap-2 relative z-10 flex-wrap sm:flex-nowrap ${
                  habit.backgroundImage
                    ? 'border-t border-white/30 dark:border-white/10'
                    : 'border-t border-slate-100 dark:border-slate-800'
                }`}>
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedHabitForTimeline(habit)}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] sm:text-xs font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                        habit.backgroundImage
                          ? 'bg-white/25 hover:bg-white/45 dark:bg-slate-900/35 dark:hover:bg-slate-900/55 backdrop-blur-[2px] border border-white/40 dark:border-white/10 text-slate-800 dark:text-slate-200 font-semibold shadow-xs'
                          : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-700/60 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5 text-[#5c67f2] shrink-0" />
                      <span>打卡日历</span>
                    </button>

                    {!habit.archived ? (
                      <button
                        type="button"
                        onClick={() => setHabitToCultivate(habit)}
                        className={`py-1.5 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          habit.backgroundImage
                            ? 'bg-[#5c67f2]/90 hover:bg-[#4f5bd5] dark:bg-indigo-600/80 dark:hover:bg-indigo-600 text-white dark:text-white font-bold backdrop-blur-[2px] border border-white/30 shadow-xs'
                            : 'bg-[#eeedfd] hover:bg-[#e2e0fb] dark:bg-indigo-950 dark:hover:bg-indigo-900 text-[#5c67f2] dark:text-indigo-300'
                        }`}
                        title="标记为已养成"
                      >
                        <Award className={`w-3.5 h-3.5 shrink-0 ${habit.backgroundImage ? 'text-amber-300 dark:text-amber-400' : 'text-amber-500'}`} />
                        <span>养成</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUnarchiveHabit(habit.id)}
                        className={`py-1.5 px-2 sm:px-2.5 rounded-lg text-[11px] sm:text-xs font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          habit.backgroundImage
                            ? 'bg-white/25 hover:bg-white/45 dark:bg-slate-900/35 backdrop-blur-[2px] border border-white/40 dark:border-white/10 text-slate-800 dark:text-slate-200 font-semibold shadow-xs'
                            : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                        <span>恢复</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditHabit(habit)}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        habit.backgroundImage
                          ? 'bg-white/25 hover:bg-white/45 dark:bg-slate-900/35 dark:hover:bg-slate-900/55 backdrop-blur-[2px] border border-white/40 dark:border-white/10 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white shadow-xs'
                          : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                      title="编辑"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setHabitToDelete(habit)}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        habit.backgroundImage
                          ? 'bg-white/25 hover:bg-rose-500/25 dark:bg-slate-900/35 dark:hover:bg-rose-950/60 backdrop-blur-[2px] border border-white/40 dark:border-white/10 text-slate-700 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 shadow-xs'
                          : 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                      }`}
                      title="删除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detailed Timeline Modal */}
      {selectedHabitForTimeline && (
        <HabitTimelineModal
          habit={selectedHabitForTimeline}
          isOpen={!!selectedHabitForTimeline}
          checkins={checkins}
          leaves={leaves}
          todayDateStr={todayDateStr}
          onClose={() => setSelectedHabitForTimeline(null)}
          onRequestCultivate={(h) => {
            setSelectedHabitForTimeline(null);
            setHabitToCultivate(h);
          }}
          onUnarchiveHabit={onUnarchiveHabit}
          onSaveReflection={onSaveReflection}
          onDeleteReflection={onDeleteReflection}
          onOpenLeaveModal={onOpenLeaveModal}
        />
      )}

      {/* Strict 5-Second Countdown Cultivated & Archive Confirmation Modal */}
      {habitToCultivate && (
        <CultivatedConfirmModal
          habit={habitToCultivate}
          isOpen={!!habitToCultivate}
          onClose={() => setHabitToCultivate(null)}
          onConfirmCultivated={(habitId) => {
            onCultivateHabit(habitId);
            setHabitToCultivate(null);
          }}
          stats={getHabitStats(habitToCultivate)}
        />
      )}

      {/* Delete Habit Confirmation Modal */}
      {habitToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="dashboard-card max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">删除习惯目标</h3>
                <p className="text-xs text-slate-400 mt-0.5">确定删除此项习惯吗？</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              即将删除「{habitToDelete.title}」。此操作不可逆。
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setHabitToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteHabit(habitToDelete.id);
                  setHabitToDelete(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white cursor-pointer"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
