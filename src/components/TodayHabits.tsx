/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Check,
  Flame,
  Trash2,
  Plus,
  Sparkles,
  Calendar,
  Coins,
  TrendingUp,
  Tag,
  ArrowRight,
  Gift,
  Zap,
  ArrowUpDown,
  BookOpen,
  CalendarOff,
  SlidersHorizontal,
  GripVertical,
  MoreVertical,
  Layers,
  CircleDot,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Clock,
  Target,
} from 'lucide-react';
import {
  Habit,
  CheckInRecord,
  CategoryItem,
  UrgencyLevel,
  ReflectionMood,
  HabitLeaveRecord,
  Challenge,
  StreakConfig,
} from '../types';
import {
  isHabitScheduledForDate,
  formatFrequencyLabel,
  DEFAULT_CATEGORIES,
  getUrgencyConfig,
  getMoodConfig,
  getLeaveTagMeta,
  getIntervalCycleStatus,
  calculateStreakPercentageBonus,
} from '../storage';
import { IconRenderer } from './IconRenderer';
import { HabitReflectionModal } from './HabitReflectionModal';
import { useHorizontalScroll } from '../hooks/useHorizontalScroll';
import { MOTIVATIONAL_QUOTES } from '../data/motivationalQuotes';

interface TodayHabitsProps {
  habits: Habit[];
  checkins: CheckInRecord[];
  leaves?: HabitLeaveRecord[];
  challenges?: Challenge[];
  todayDateStr: string;
  categories?: CategoryItem[];
  searchKeyword?: string;
  onCheckIn: (habitId: string, count: number, notes?: string, mood?: ReflectionMood) => void;
  onUncheckIn: (habitId: string) => void;
  onCheckInChallenge?: (challengeId: string) => void;
  onEditHabit: (habit: Habit) => void;
  onDeleteHabit: (habitId: string) => void;
  onOpenNewHabitModal: () => void;
  onNavigateToRewards?: () => void;
  onNavigateToChallenges?: () => void;
  onSaveReflection: (habitId: string, date: string, notes: string, mood?: ReflectionMood) => void;
  onDeleteReflection: (checkinId: string) => void;
  onOpenLeaveModal?: (habit?: Habit, date?: string) => void;
  onCancelLeave?: (leaveId: string) => void;
  onReorderHabits?: (reorderedHabits: Habit[]) => void;
  streakConfig?: StreakConfig;
}

export const TodayHabits: React.FC<TodayHabitsProps> = ({
  habits,
  checkins,
  leaves = [],
  challenges = [],
  todayDateStr,
  categories = DEFAULT_CATEGORIES,
  searchKeyword = '',
  onCheckIn,
  onUncheckIn,
  onCheckInChallenge,
  onEditHabit,
  onDeleteHabit,
  onOpenNewHabitModal,
  onNavigateToRewards,
  onNavigateToChallenges,
  onSaveReflection,
  onDeleteReflection,
  onOpenLeaveModal,
  onCancelLeave,
  onReorderHabits,
  streakConfig,
}) => {
  const [futureDayOffset, setFutureDayOffset] = useState<number>(1);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | UrgencyLevel>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed' | 'leaves'>('all');
  const [sortByUrgency, setSortByUrgency] = useState<boolean>(false);
  const statusScrollRef = useHorizontalScroll<HTMLDivElement>();

  // Drag & drop state
  const [draggedHabitId, setDraggedHabitId] = useState<string | null>(null);
  const [dragOverHabitId, setDragOverHabitId] = useState<string | null>(null);
  const [dropPosition, setDropPosition] = useState<'before' | 'after' | null>(null);
  const [reorderNotice, setReorderNotice] = useState<string | null>(null);

  // Modals state
  const [reflectionModalHabit, setReflectionModalHabit] = useState<Habit | null>(null);
  const [habitToDelete, setHabitToDelete] = useState<Habit | null>(null);

  const activeCategories = categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES;

  useEffect(() => {
    if (selectedCategory !== 'all' && !activeCategories.some((c) => c.id === selectedCategory)) {
      setSelectedCategory('all');
    }
  }, [activeCategories, selectedCategory]);

  // Memoize today's checkins map & points
  const { todayCheckinMap, todayPointsEarned } = useMemo(() => {
    const map = new Map<string, CheckInRecord>();
    let pts = 0;
    checkins.forEach((c) => {
      if (c.date === todayDateStr) {
        map.set(c.habitId, c);
        pts += c.pointsEarned || 0;
      }
    });

    // 严密同步极限挑战当日完成状态，杜绝任何数据延迟或刷新后状态丢失
    (challenges || []).forEach((ch) => {
      if (ch.status === 'in_progress' && ch.lastCheckinDate === todayDateStr && !map.has(ch.id)) {
        map.set(ch.id, {
          id: `checkin-challenge-${todayDateStr}-${ch.id}`,
          habitId: ch.id,
          date: todayDateStr,
          timestamp: Date.now(),
          count: ch.targetCount || 1,
          pointsEarned: ch.dailyPoints || 20,
        });
        pts += ch.dailyPoints || 20;
      }
    });

    return { todayCheckinMap: map, todayPointsEarned: pts };
  }, [checkins, challenges, todayDateStr]);

  // Memoize today's leaves map
  const todayLeaveMap = useMemo(() => {
    const map = new Map<string, HabitLeaveRecord>();
    leaves.forEach((l) => {
      if (l.date === todayDateStr) {
        map.set(l.habitId, l);
      }
    });
    return map;
  }, [leaves, todayDateStr]);

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);

  // Memoize active challenge habit items (only include challenges that have reached their start date or checked in today)
  const challengeHabitItems = useMemo<Habit[]>(() => {
    const activeInProgChallenges = (challenges || []).filter((c) => {
      if (c.status !== 'in_progress') return false;
      // 若起步日期在未来（晚于今天），且今天未打卡，则今天工作台中暂不显示
      if (c.startDate && c.startDate > todayDateStr) {
        return todayCheckinMap.has(c.id);
      }
      return true;
    });
    return activeInProgChallenges.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description || '极限攻坚挑战',
      category: c.category || 'wellness',
      icon: c.icon || 'Flame',
      urgency: 'critical',
      frequency: 'daily',
      rewardPoints: c.dailyPoints,
      currentStreak: c.completedDays,
      bestStreak: c.durationDays,
      createdAt: c.createdAt || new Date().toISOString(),
      startDate: c.startDate,
      backgroundImage: c.backgroundImage,
      targetCount: c.targetCount,
      unit: c.unit,
      colorTone: 'terracotta',
      isChallenge: true,
      enableStreakBonus: false,
    }));
  }, [challenges, todayDateStr, todayCheckinMap]);

  // Memoize scheduled today habits
  const todayScheduledHabits = useMemo(() => {
    const today = new Date();
    const scheduledRegularHabits = activeHabits.filter(
      (h) => isHabitScheduledForDate(h, today) || todayCheckinMap.has(h.id) || todayLeaveMap.has(h.id)
    );
    return [...challengeHabitItems, ...scheduledRegularHabits];
  }, [activeHabits, challengeHabitItems, todayCheckinMap, todayLeaveMap]);

  // Memoize progress counts
  const { completedCount, leaveCount, pendingCount, progressPercent } = useMemo(() => {
    const comp = todayScheduledHabits.filter((h) => todayCheckinMap.has(h.id)).length;
    const lv = todayScheduledHabits.filter((h) => todayLeaveMap.has(h.id)).length;
    const pend = todayScheduledHabits.length - comp - lv;
    const effectiveScheduled = Math.max(1, todayScheduledHabits.length - lv);
    const pct =
      todayScheduledHabits.length > 0
        ? Math.min(100, Math.round((comp / effectiveScheduled) * 100))
        : 100;
    return {
      completedCount: comp,
      leaveCount: lv,
      pendingCount: pend,
      progressPercent: pct,
    };
  }, [todayScheduledHabits, todayCheckinMap, todayLeaveMap]);

  // Filtering & Sorting logic
  const filteredHabits = useMemo(() => {
    const list = todayScheduledHabits.filter((h) => {
      if (searchKeyword && !h.title.toLowerCase().includes(searchKeyword.toLowerCase())) {
        return false;
      }
      const matchesCategory = selectedCategory === 'all' || h.category === selectedCategory;
      const matchesUrgency = urgencyFilter === 'all' || (h.urgency || 'medium') === urgencyFilter;
      const isDone = todayCheckinMap.has(h.id);
      const isLeave = todayLeaveMap.has(h.id);

      let matchesStatus = true;
      if (statusFilter === 'completed') {
        matchesStatus = isDone;
      } else if (statusFilter === 'pending') {
        matchesStatus = !isDone && !isLeave;
      } else if (statusFilter === 'leaves') {
        matchesStatus = isLeave;
      }

      return matchesCategory && matchesUrgency && matchesStatus;
    });

    if (sortByUrgency) {
      return [...list].sort((a, b) => {
        const aDone = todayCheckinMap.has(a.id);
        const bDone = todayCheckinMap.has(b.id);
        const aLeave = todayLeaveMap.has(a.id);
        const bLeave = todayLeaveMap.has(b.id);

        if (aDone !== bDone) return aDone ? 1 : -1;
        if (aLeave !== bLeave) return aLeave ? 1 : -1;

        const orderMap: Record<UrgencyLevel, number> = {
          critical: 1,
          high: 2,
          medium: 3,
          low: 4,
        };
        const orderA = orderMap[a.urgency || 'medium'] || 3;
        const orderB = orderMap[b.urgency || 'medium'] || 3;
        if (orderA !== orderB) return orderA - orderB;
        return (a.order ?? 0) - (b.order ?? 0);
      });
    }

    // Default: Custom/Manual priority ordering
    return [...list].sort((a, b) => {
      const aDone = todayCheckinMap.has(a.id);
      const bDone = todayCheckinMap.has(b.id);
      const aLeave = todayLeaveMap.has(a.id);
      const bLeave = todayLeaveMap.has(b.id);

      if (aDone !== bDone) return aDone ? 1 : -1;
      if (aLeave !== bLeave) return aLeave ? 1 : -1;

      return (a.order ?? 0) - (b.order ?? 0);
    });
  }, [
    todayScheduledHabits,
    selectedCategory,
    urgencyFilter,
    statusFilter,
    sortByUrgency,
    todayCheckinMap,
    todayLeaveMap,
    searchKeyword,
  ]);

  // Reorder handler (Strictly handles regular habits and guarantees clean isolation from challenges)
  const handleReorder = (sourceId: string, targetId: string, position: 'before' | 'after' = 'before') => {
    if (sourceId === targetId) return;

    // Both items must exist in regular habits (challenges are pinned at top and cannot be scrambled into regular habits)
    const sourceHabit = habits.find((h) => h.id === sourceId);
    const targetHabit = habits.find((h) => h.id === targetId);
    if (!sourceHabit || !targetHabit || (sourceHabit as any).isChallenge || (targetHabit as any).isChallenge) {
      return;
    }

    // Work strictly on visible regular habits
    const regularFiltered = filteredHabits.filter((h) => !h.isChallenge && !(h as any).durationDays);
    const sourceIdx = regularFiltered.findIndex((h) => h.id === sourceId);
    const targetIdx = regularFiltered.findIndex((h) => h.id === targetId);
    if (sourceIdx === -1 || targetIdx === -1) return;

    const reorderedFiltered = [...regularFiltered];
    const [movedItem] = reorderedFiltered.splice(sourceIdx, 1);

    let newTargetIdx = reorderedFiltered.findIndex((h) => h.id === targetId);
    if (position === 'after') {
      newTargetIdx += 1;
    }
    reorderedFiltered.splice(newTargetIdx, 0, movedItem);

    // Map reordered visible habits into the master habits collection cleanly
    const visibleIdSet = new Set(reorderedFiltered.map((h) => h.id));
    let pointer = 0;
    const cleanMasterHabits = habits.filter((h) => !h.isChallenge && !(h as any).durationDays);
    const updatedFullHabits = cleanMasterHabits.map((h) => {
      if (visibleIdSet.has(h.id)) {
        return reorderedFiltered[pointer++];
      }
      return h;
    });

    const finalHabits = updatedFullHabits.map((h, idx) => ({
      ...h,
      order: idx,
    }));

    if (sortByUrgency) {
      setSortByUrgency(false);
    }

    if (onReorderHabits) {
      onReorderHabits(finalHabits);
    }

    setReorderNotice('已更新习惯执行优先级');
    setTimeout(() => setReorderNotice(null), 2500);
  };

  // Step Move helper (up/down) - provides 1-tap priority control on both mobile and desktop
  const handleMoveHabit = (habitId: string, direction: 'up' | 'down') => {
    const regularFiltered = filteredHabits.filter((h) => !h.isChallenge && !(h as any).durationDays);
    const curIdx = regularFiltered.findIndex((h) => h.id === habitId);
    if (curIdx === -1) return;
    const targetIdx = direction === 'up' ? curIdx - 1 : curIdx + 1;
    if (targetIdx < 0 || targetIdx >= regularFiltered.length) return;
    const targetId = regularFiltered[targetIdx].id;
    handleReorder(habitId, targetId, direction === 'up' ? 'before' : 'after');
  };

  // Urgency check-in circle styles (紧急:红, 重要:黄, 普通:绿, 随性:灰)
  const getUrgencyCircleClass = (urgency?: UrgencyLevel, isDone: boolean = false) => {
    const level = urgency || 'medium';
    switch (level) {
      case 'critical': // 紧急 -> 红色
        return isDone
          ? 'bg-rose-500 text-white shadow-xs ring-2 ring-rose-500/20'
          : 'border-2 border-rose-500 hover:border-rose-600 hover:bg-rose-50/70 dark:hover:bg-rose-950/40 text-rose-500';
      case 'high': // 重要 -> 黄色
        return isDone
          ? 'bg-amber-500 text-white shadow-xs ring-2 ring-amber-500/20'
          : 'border-2 border-amber-500 hover:border-amber-600 hover:bg-amber-50/70 dark:hover:bg-amber-950/40 text-amber-500';
      case 'low': // 随性 -> 灰色
        return isDone
          ? 'bg-slate-400 dark:bg-slate-500 text-white shadow-xs ring-2 ring-slate-400/20'
          : 'border-2 border-slate-300 dark:border-slate-500 hover:border-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400';
      case 'medium': // 普通 -> 绿色
      default:
        return isDone
          ? 'bg-emerald-500 text-white shadow-xs ring-2 ring-emerald-500/20'
          : 'border-2 border-emerald-500 hover:border-emerald-600 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 text-emerald-500';
    }
  };

  const handleDirectPunch = (habit: Habit & { isChallenge?: boolean }) => {
    const isDone = todayCheckinMap.has(habit.id) || (habit.isChallenge && challenges.some((c) => c.id === habit.id && c.lastCheckinDate === todayDateStr));
    if (isDone) {
      onUncheckIn(habit.id);
    } else {
      if (habit.isChallenge && onCheckInChallenge) {
        onCheckInChallenge(habit.id);
      } else {
        onCheckIn(habit.id, habit.targetCount || 1);
      }
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#5c67f2', '#38bdf8', '#34d399', '#f43f5e', '#fbbf24'],
      });
    }
  };

  // 7-day consistency data
  const weekDays = useMemo(() => {
    const days: { dateStr: string; dayNumber: number; dayName: string; isToday: boolean; checkinCount: number; leaveCount: number }[] = [];
    const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const dateNum = String(d.getDate()).padStart(2, '0');
      const dateStr = `${y}-${m}-${dateNum}`;
      const dayOfWeek = d.getDay();

      const cCount = checkins.filter((c) => c.date === dateStr).length;
      const lCount = leaves.filter((l) => l.date === dateStr).length;

      days.push({
        dateStr,
        dayNumber: d.getDate(),
        dayName: dayNames[dayOfWeek],
        isToday: i === 0,
        checkinCount: cCount,
        leaveCount: lCount,
      });
    }
    return days;
  }, [checkins, leaves]);

  // Computed future schedule day based on futureDayOffset
  const futureScheduleDay = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + futureDayOffset);
    d.setHours(0, 0, 0, 0);

    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const dayName = dayNames[d.getDay()];

    let prefix = '';
    if (futureDayOffset === 1) prefix = '明日 · ';
    else if (futureDayOffset === 2) prefix = '后日 · ';

    const fullDateText = `${prefix}${year}年${month}月${day}日 (${dayName})`;

    const scheduled = habits.filter((h) => !h.archived && isHabitScheduledForDate(h, d));

    const activeChallenges = (challenges || []).filter((c) => {
      if (c.status !== 'in_progress') return false;
      const start = new Date(c.startDate + 'T00:00:00');
      const end = new Date(c.startDate + 'T00:00:00');
      end.setDate(start.getDate() + c.durationDays - 1);
      return d >= start && d <= end;
    });

    const challengeItems: Habit[] = activeChallenges.map((c) => ({
      id: c.id,
      title: c.title,
      description: c.description,
      category: c.category,
      icon: c.icon || 'Flame',
      urgency: 'critical',
      frequency: 'daily',
      targetCount: c.targetCount,
      unit: c.unit,
      rewardPoints: c.dailyPoints,
      currentStreak: c.completedDays,
      bestStreak: c.durationDays,
      createdAt: c.createdAt || new Date().toISOString(),
      colorTone: 'terracotta',
      isChallenge: true,
      enableStreakBonus: false,
    }));

    return {
      dateObj: d,
      fullDateText,
      scheduledHabits: [...challengeItems, ...scheduled],
    };
  }, [habits, challenges, futureDayOffset]);

  // Sample ongoing habits for "Work Progress" cards
  const ongoingProjects = todayScheduledHabits.slice(0, 2);

  const isStreakEnabled = streakConfig ? streakConfig.enabled : true;

  return (
    <div className="space-y-6">
      {/* Main Grid: Left/Center Master Workbench (8 cols) + Right Calendar & Gantt Timeline (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left / Center 8 Columns */}
        <div className="lg:col-span-8 space-y-6">
          {/* Interactive Habit Checklist & Operations Area */}
          <div className="dashboard-card p-5 space-y-4">
            {/* Toolbar Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between sm:justify-start gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100">
                  今日执行清单 ({filteredHabits.length})
                </h3>
                {reorderNotice && (
                  <span className="text-[10px] sm:text-[11px] font-semibold text-[#5c67f2] bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded-md">
                    ✓ {reorderNotice}
                  </span>
                )}
              </div>

              {/* Status Tabs */}
              <div
                ref={statusScrollRef}
                className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 overflow-x-auto no-scrollbar max-w-full touch-pan-x cursor-grab active:cursor-grabbing select-none"
                style={{ WebkitOverflowScrolling: 'touch' }}
              >
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 font-semibold ${
                    statusFilter === 'all'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  全部
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('pending')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 font-semibold ${
                    statusFilter === 'pending'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  待打卡 ({pendingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('completed')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 font-semibold ${
                    statusFilter === 'completed'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  已达成 ({completedCount})
                </button>
                {leaveCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('leaves')}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors cursor-pointer text-amber-600 whitespace-nowrap shrink-0 font-semibold ${
                      statusFilter === 'leaves'
                        ? 'bg-white dark:bg-slate-900 shadow-2xs'
                        : 'hover:text-slate-900'
                    }`}
                  >
                    请假 ({leaveCount})
                  </button>
                )}
              </div>
            </div>

            {/* Habit Cards Stream */}
            {filteredHabits.length === 0 ? (
              <div className="text-center py-12 space-y-2">
                <Sparkles className="w-8 h-8 text-[#5c67f2] mx-auto opacity-70" />
                <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {statusFilter === 'pending'
                    ? '太棒了！待办习惯已全部达成'
                    : '当前暂无对应习惯'}
                </div>
                <button
                  type="button"
                  onClick={onOpenNewHabitModal}
                  className="mt-2 px-4 py-2 bg-[#5c67f2] text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  添加新习惯
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredHabits.map((habit) => {
                  const isDone = todayCheckinMap.has(habit.id);
                  const isLeave = todayLeaveMap.has(habit.id);
                  const record = todayCheckinMap.get(habit.id);
                  const isBeingDragged = draggedHabitId === habit.id;
                  const isDragTarget = dragOverHabitId === habit.id && !isBeingDragged;

                  return (
                    <div
                      key={habit.id}
                      draggable={!habit.isChallenge}
                      onDragStart={(e) => {
                        if (habit.isChallenge) {
                          e.preventDefault();
                          return;
                        }
                        setDraggedHabitId(habit.id);
                        e.dataTransfer.setData('text/plain', habit.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        if (!draggedHabitId || draggedHabitId === habit.id || habit.isChallenge) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverHabitId !== habit.id) {
                          setDragOverHabitId(habit.id);
                        }
                        const rect = e.currentTarget.getBoundingClientRect();
                        const offset = e.clientY - rect.top;
                        const pos = offset < rect.height / 2 ? 'before' : 'after';
                        if (pos !== dropPosition) {
                          setDropPosition(pos);
                        }
                      }}
                      onDragLeave={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                          if (dragOverHabitId === habit.id) {
                            setDragOverHabitId(null);
                            setDropPosition(null);
                          }
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggedHabitId && draggedHabitId !== habit.id && !habit.isChallenge) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const offset = e.clientY - rect.top;
                          const pos = offset < rect.height / 2 ? 'before' : 'after';
                          handleReorder(draggedHabitId, habit.id, pos);
                        }
                        setDraggedHabitId(null);
                        setDragOverHabitId(null);
                        setDropPosition(null);
                      }}
                      onDragEnd={() => {
                        setDraggedHabitId(null);
                        setDragOverHabitId(null);
                        setDropPosition(null);
                      }}
                      className={`p-3.5 sm:p-4 rounded-xl transition-all flex items-center justify-between gap-3 relative overflow-hidden group select-none ${
                        isBeingDragged
                          ? 'opacity-40 scale-[0.98] ring-2 ring-[#5c67f2] ring-dashed'
                          : isDragTarget
                          ? 'ring-2 ring-[#5c67f2]/70 shadow-md'
                          : isDone
                          ? 'bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 opacity-80'
                          : isLeave
                          ? 'bg-amber-50/30 border border-amber-200 dark:border-amber-900/50'
                          : habit.backgroundImage
                          ? 'border border-white/40 dark:border-white/10 shadow-xs hover:shadow-md'
                          : 'bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 hover:border-[#5c67f2] shadow-2xs'
                      }`}
                    >
                      {/* Insertion Indicator Bars */}
                      {isDragTarget && dropPosition === 'before' && (
                        <div className="absolute top-0 left-0 right-0 h-1 bg-[#5c67f2] rounded-full z-30 shadow-[0_0_8px_rgba(92,103,242,0.9)]" />
                      )}
                      {isDragTarget && dropPosition === 'after' && (
                        <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#5c67f2] rounded-full z-30 shadow-[0_0_8px_rgba(92,103,242,0.9)]" />
                      )}

                      {/* Background Image Layer if Present (Rendered with 100% Crisp Definition, No Blur Filters on Image, pointer-events-none to prevent drag intercept) */}
                      {habit.backgroundImage && (
                        <>
                          <div
                            className={`absolute inset-0 z-0 pointer-events-none transition-transform duration-700 ${
                              !draggedHabitId ? 'group-hover:scale-105' : ''
                            }`}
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

                      <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0 relative z-10">
                        {/* Drag Handle & Quick Priority Adjuster */}
                        {!habit.isChallenge && (
                          <div className="flex items-center gap-0.5 shrink-0 select-none group/handle">
                            <div
                              className="text-slate-300 hover:text-slate-600 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing p-1 -ml-1 rounded transition-colors"
                              title="拖拽排序调整优先级"
                            >
                              <GripVertical className="w-4 h-4" />
                            </div>
                            <div className="flex flex-col -space-y-0.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveHabit(habit.id, 'up');
                                }}
                                title="提高优先级（上移）"
                                className="p-0.5 text-slate-300 hover:text-[#5c67f2] dark:hover:text-[#818cf8] rounded transition-colors cursor-pointer"
                              >
                                <ChevronUp className="w-2.5 h-2.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveHabit(habit.id, 'down');
                                }}
                                title="降低优先级（下移）"
                                className="p-0.5 text-slate-300 hover:text-[#5c67f2] dark:hover:text-[#818cf8] rounded transition-colors cursor-pointer"
                              >
                                <ChevronDown className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Direct Punch Ring (Emergency Color-Coded: 紧急红, 重要黄, 普通绿, 随性灰) */}
                        <button
                          type="button"
                          onClick={() => handleDirectPunch(habit)}
                          title={isDone ? '点击取消打卡' : '点击完成打卡'}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 ${getUrgencyCircleClass(
                            habit.urgency,
                            isDone
                          )}`}
                        >
                          {isDone && <Check className="w-4 h-4 stroke-[3]" />}
                        </button>

                        {/* Title & Micro Meta */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            {habit.isChallenge && (
                              <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-rose-500 text-white shadow-2xs shrink-0">
                                极限攻坚
                              </span>
                            )}
                            <span
                              className={`text-xs font-bold truncate ${
                                isDone
                                  ? 'line-through text-slate-400'
                                  : habit.backgroundImage
                                  ? 'text-slate-900 dark:text-white'
                                  : 'text-slate-800 dark:text-slate-100'
                              }`}
                            >
                              {habit.title}
                            </span>
                            {habit.currentStreak > 0 && (() => {
                              const isChallenge = Boolean(habit.isChallenge);
                              const streakBonus = (!isChallenge && habit.enableStreakBonus !== false && isStreakEnabled)
                                ? calculateStreakPercentageBonus(habit.rewardPoints || 10, habit.currentStreak, streakConfig)
                                : { bonusPoints: 0, percent: 0 };
                              return (
                                <span
                                  title={
                                    isChallenge
                                      ? `已连续攻坚 ${habit.currentStreak} 天（极限挑战独立结算，不参与日常连击积分加成）`
                                      : `连续打卡 ${habit.currentStreak} 天${streakBonus.bonusPoints > 0 ? ` · 享有 +${streakBonus.percent}% 积分加成 (+${streakBonus.bonusPoints} 分)` : (habit.enableStreakBonus === false ? ' · 本任务已关闭加成' : '')}`
                                  }
                                  className={`flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.2 rounded shrink-0 shadow-2xs border ${
                                    isChallenge
                                      ? 'text-rose-600 dark:text-rose-400 bg-rose-50/90 dark:bg-rose-950/80 border-rose-200/60 dark:border-rose-800/60'
                                      : 'text-amber-600 dark:text-amber-400 bg-amber-50/90 dark:bg-amber-950/80 border-amber-200/60 dark:border-amber-800/60'
                                  }`}
                                >
                                  <Flame className={`w-3 h-3 ${isChallenge ? 'fill-rose-500' : 'fill-amber-500 animate-pulse'}`} />
                                  <span>{habit.currentStreak}天</span>
                                  {!isChallenge && streakBonus.bonusPoints > 0 && (
                                    <span>+{streakBonus.percent}%</span>
                                  )}
                                </span>
                              );
                            })()}
                          </div>
                          <div className={`text-[10px] flex items-center gap-1.5 sm:gap-2 mt-0.5 flex-wrap truncate ${
                            habit.backgroundImage
                              ? 'text-slate-600 dark:text-slate-300 font-semibold'
                              : 'text-slate-400'
                          }`}>
                            <span className="whitespace-nowrap">+{habit.rewardPoints} 积分</span>
                            <span>·</span>
                            <span className="truncate">{formatFrequencyLabel(habit)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right Action Icons */}
                      <div className="flex items-center gap-1 shrink-0 relative z-10">
                        <button
                          type="button"
                          onClick={() => setReflectionModalHabit(habit)}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            habit.backgroundImage
                              ? 'bg-white/30 hover:bg-white/50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 backdrop-blur-[2px] border border-white/40 dark:border-white/10 shadow-xs'
                              : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                          }`}
                          title="记录心得感悟"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                        </button>
                        {!habit.isChallenge ? (
                          <button
                            type="button"
                            onClick={() => onOpenLeaveModal?.(habit, todayDateStr)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              isLeave
                                ? 'text-amber-600 bg-amber-50 hover:bg-amber-100 dark:text-amber-400 dark:bg-amber-950/60 dark:hover:bg-amber-900/80 shadow-2xs'
                                : habit.backgroundImage
                                ? 'bg-white/30 hover:bg-amber-50/60 text-slate-700 hover:text-amber-600 dark:bg-slate-800/50 dark:text-slate-200 backdrop-blur-[2px] border border-white/40 dark:border-white/10 shadow-xs'
                                : 'text-slate-400 hover:text-amber-600 hover:bg-amber-50/80 dark:hover:text-amber-400 dark:hover:bg-amber-950/40'
                            }`}
                            title={isLeave ? '已请假（点击管理或取消）' : '请假'}
                          >
                            <CalendarOff className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span
                            className="p-1.5 text-slate-300 dark:text-slate-600 cursor-not-allowed"
                            title="极限挑战严禁请假"
                          >
                            <CalendarOff className="w-3.5 h-3.5 opacity-30" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 4 Columns: Future Schedule Board */}
        <div className="lg:col-span-4 space-y-6">
          {/* Upcoming Timeline Schedule */}
          <div className="dashboard-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                    未来排期看板
                  </h3>
                  {futureScheduleDay.scheduledHabits.length > 0 && (
                    <span className="text-[10px] font-bold text-[#5c67f2] bg-indigo-50 dark:bg-indigo-950 px-1.5 py-0.2 rounded-md font-mono">
                      {futureScheduleDay.scheduledHabits.length} 项
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400 font-medium">
                  {futureScheduleDay.fullDateText}
                </div>
              </div>

              {/* Left / Right small buttons to switch dates */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setFutureDayOffset((prev) => Math.max(1, prev - 1))}
                  disabled={futureDayOffset <= 1}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-20 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="前一天"
                  aria-label="前一天"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFutureDayOffset((prev) => Math.min(30, prev + 1))}
                  disabled={futureDayOffset >= 30}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-20 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="后一天"
                  aria-label="后一天"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Staggered Vertical Scrollable Container without visible scrollbar */}
            <div className="relative h-64 overflow-y-auto no-scrollbar touch-pan-y pt-1 pr-0.5">
              {/* Vertical grid background lines */}
              <div
                className="absolute inset-x-0 top-0 grid grid-cols-4 pointer-events-none"
                style={{
                  height: `${Math.max(250, futureScheduleDay.scheduledHabits.length * 56 + 12)}px`,
                }}
              >
                <div className="border-r border-slate-100 dark:border-slate-800/60" />
                <div className="border-r border-slate-100 dark:border-slate-800/60" />
                <div className="border-r border-slate-100 dark:border-slate-800/60" />
                <div className="" />
              </div>

              {futureScheduleDay.scheduledHabits.length > 0 ? (
                <div
                  className="relative w-full"
                  style={{
                    height: `${Math.max(250, futureScheduleDay.scheduledHabits.length * 56 + 12)}px`,
                  }}
                >
                  {futureScheduleDay.scheduledHabits.map((habit, idx) => {
                    const lefts = ['left-[4%]', 'left-[24%]', 'left-[12%]', 'left-[32%]', 'left-[8%]', 'left-[20%]'];
                    const widths = ['w-[56%]', 'w-[68%]', 'w-[62%]', 'w-[58%]', 'w-[65%]', 'w-[60%]'];

                    const layout = {
                      top: `${idx * 56 + 6}px`,
                      left: lefts[idx % lefts.length],
                      width: widths[idx % widths.length],
                    };

                    // Urgency colors from high to low: 红(critical), 黄(high), 绿(medium), 灰(low)
                    const urgency = habit.urgency || 'medium';
                    let borderClass = '!border-l-emerald-500 dark:!border-l-emerald-400';
                    if (urgency === 'critical') {
                      borderClass = '!border-l-rose-500 dark:!border-l-rose-400';
                    } else if (urgency === 'high') {
                      borderClass = '!border-l-amber-500 dark:!border-l-amber-400';
                    } else if (urgency === 'medium') {
                      borderClass = '!border-l-emerald-500 dark:!border-l-emerald-400';
                    } else if (urgency === 'low') {
                      borderClass = '!border-l-slate-400 dark:!border-l-slate-400';
                    }

                    const count = habit.targetCount ?? 1;
                    const unit = habit.unit || '次';
                    const unitText = `${count}${unit}`;

                    return (
                      <div
                        key={habit.id}
                        style={{ top: layout.top }}
                        className={`absolute ${layout.left} ${layout.width} h-11 bg-white dark:bg-slate-800 px-3.5 rounded-xl border-t border-r border-b border-t-slate-100 border-r-slate-100 border-b-slate-100 dark:border-t-slate-700/80 dark:border-r-slate-700/80 dark:border-b-slate-700/80 !border-l-4 ${borderClass} shadow-2xs hover:shadow-xs transition-all flex items-center justify-between gap-2`}
                      >
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {habit.title}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium shrink-0 ml-auto">
                          / {unitText}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                  该日暂无排期任务
                </div>
              )}
            </div>
          </div>

          {/* 2. 今日达成率状态 */}
          <div className="dashboard-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                今日达成率状态
              </h3>
            </div>

            {/* Circular Donut Gauge */}
            <div className="flex items-center justify-center py-2 relative">
              <div className="w-36 h-36 relative flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="38" stroke="#eeedfd" className="dark:stroke-slate-800" strokeWidth="8" fill="none" />
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    stroke="#5c67f2"
                    strokeWidth="8"
                    strokeDasharray={238.76}
                    strokeDashoffset={238.76 - (238.76 * Math.min(100, progressPercent)) / 100}
                    strokeLinecap="round"
                    fill="none"
                    className="transition-all duration-700 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-black text-slate-800 dark:text-slate-100 leading-none">
                    {progressPercent}%
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium mt-1">
                    达成达标率
                  </span>
                </div>
              </div>
            </div>

            <div className="text-center text-[11px] text-slate-400 font-medium">
              已达标 {completedCount} / 计划 {todayScheduledHabits.length} 项
            </div>
          </div>

          {/* 3. 极限挑战进度 */}
          <div className="dashboard-card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                极限挑战进度
              </h3>
              {onNavigateToChallenges && (
                <button
                  type="button"
                  onClick={onNavigateToChallenges}
                  className="text-xs font-semibold text-[#5c67f2] hover:underline cursor-pointer"
                >
                  查看全部
                </button>
              )}
            </div>

            <div className="space-y-3">
              {challenges.filter((c) => c.status === 'in_progress').length > 0 ? (
                challenges
                  .filter((c) => c.status === 'in_progress')
                  .map((c, idx) => {
                    const percent = Math.min(
                      100,
                      Math.round((c.completedDays / Math.max(1, c.durationDays)) * 100)
                    );
                    const barColor =
                      idx % 3 === 0
                        ? 'bg-[#5c67f2]'
                        : idx % 3 === 1
                        ? 'bg-[#fb7185]'
                        : 'bg-[#10b981]';

                    const remainingDays = c.status === 'success' ? 0 : Math.max(0, c.durationDays - c.completedDays);

                    return (
                      <div
                        key={c.id}
                        className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 space-y-2"
                      >
                        <div className="text-[10px] text-slate-400 font-medium">极限挑战</div>
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {c.title}
                        </div>
                        <div className="w-full bg-slate-200/80 dark:bg-slate-700/80 h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`${barColor} h-full rounded-full transition-all duration-500`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500 flex justify-between">
                          <span>{`已达成 ${percent}%`}</span>
                          <span>{`剩余 ${remainingDays} 天`}</span>
                        </div>
                      </div>
                    );
                  })
              ) : (
                <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 text-center space-y-2">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    暂无进行中的极限挑战
                  </div>
                  {onNavigateToChallenges && (
                    <button
                      type="button"
                      onClick={onNavigateToChallenges}
                      className="px-3.5 py-1.5 bg-[#5c67f2] hover:bg-[#4b55d9] text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-xs"
                    >
                      去开启极限挑战
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reflection Modal */}
      {reflectionModalHabit && (
        <HabitReflectionModal
          habit={reflectionModalHabit}
          isOpen={!!reflectionModalHabit}
          checkins={checkins}
          todayDateStr={todayDateStr}
          onClose={() => setReflectionModalHabit(null)}
          onSaveReflection={onSaveReflection}
          onDeleteReflection={onDeleteReflection}
        />
      )}

      {/* Delete Confirmation Modal */}
      {habitToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="dashboard-card p-6 max-w-sm w-full space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  删除习惯目标
                </h3>
                <p className="text-xs text-slate-400">确定删除此项习惯吗？</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              即将删除「{habitToDelete.title}」。此操作不可逆。
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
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
