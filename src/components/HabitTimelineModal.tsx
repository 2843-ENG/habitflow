/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  X,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  Award,
  BookOpen,
  Flame,
  Edit2,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  CalendarOff,
  Plus,
  Check,
  Trash2,
} from 'lucide-react';
import { Habit, CheckInRecord, HabitLeaveRecord, ReflectionMood } from '../types';
import { isHabitScheduledForDate, getUrgencyConfig, getMoodConfig, getLeaveTagMeta, getTodayDateString, REFLECTION_MOODS } from '../storage';
import { IconRenderer } from './IconRenderer';

interface HabitTimelineModalProps {
  habit: Habit;
  isOpen: boolean;
  checkins: CheckInRecord[];
  leaves?: HabitLeaveRecord[];
  todayDateStr: string;
  onClose: () => void;
  onRequestCultivate: (habit: Habit) => void;
  onUnarchiveHabit?: (habitId: string) => void;
  onSaveReflection: (habitId: string, date: string, notes: string, mood?: ReflectionMood) => void;
  onDeleteReflection?: (checkinId: string) => void;
  onOpenLeaveModal?: (habit: Habit, date?: string) => void;
}

export const HabitTimelineModal: React.FC<HabitTimelineModalProps> = ({
  habit,
  isOpen,
  checkins,
  leaves = [],
  todayDateStr,
  onClose,
  onRequestCultivate,
  onUnarchiveHabit,
  onSaveReflection,
  onDeleteReflection,
  onOpenLeaveModal,
}) => {
  // Navigation Tabs: 'calendar' (直观日历) | 'reflections' (心路手账)
  const [activeTab, setActiveTab] = useState<'calendar' | 'reflections'>('calendar');

  // Toggle filter: 点一下就过滤带有【心得感悟】标签的心得，再点就取消过滤
  const [onlyShowInsight, setOnlyShowInsight] = useState<boolean>(false);

  // Calendar month state
  const todayD = new Date();
  const [viewYear, setViewYear] = useState<number>(todayD.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(todayD.getMonth()); // 0-indexed

  // Selected date on calendar for detail preview / edit
  const [selectedDateStr, setSelectedDateStr] = useState<string>(todayDateStr);

  // Reflection edit modal / drawer state
  const [isEditingReflection, setIsEditingReflection] = useState<boolean>(false);
  const [editingTargetDate, setEditingTargetDate] = useState<string>(todayDateStr);
  const [noteContent, setNoteContent] = useState<string>('');
  const [noteMood, setNoteMood] = useState<ReflectionMood>('insight');

  if (!isOpen) return null;

  // 1. Calculate Start Date & Global Stats
  const startDateStr = habit.startDate || habit.createdAt?.slice(0, 10) || todayDateStr || getTodayDateString();
  const startD = new Date(startDateStr + 'T00:00:00');
  startD.setHours(0, 0, 0, 0);

  const currentTodayD = new Date((todayDateStr || getTodayDateString()) + 'T00:00:00');
  currentTodayD.setHours(0, 0, 0, 0);

  let daysElapsed = 1;
  if (startD.getTime() <= currentTodayD.getTime()) {
    const diffTime = currentTodayD.getTime() - startD.getTime();
    daysElapsed = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1;
  }

  // Checkins & Leaves maps
  const habitCheckinMap = new Map<string, CheckInRecord>();
  checkins.forEach((c) => {
    if (c.habitId === habit.id) {
      habitCheckinMap.set(c.date, c);
    }
  });

  const habitLeaveMap = new Map<string, HabitLeaveRecord>();
  leaves.forEach((l) => {
    if (l.habitId === habit.id) {
      habitLeaveMap.set(l.date, l);
    }
  });

  // Calculate global completed / scheduled / leave days
  let completedDaysTotal = 0;
  let scheduledDaysTotal = 0;
  let leaveDaysTotal = 0;
  let reflectionsTotal = 0;

  for (let i = 0; i < daysElapsed; i++) {
    const cur = new Date(startD);
    cur.setDate(startD.getDate() + i);
    const y = cur.getFullYear();
    const m = String(cur.getMonth() + 1).padStart(2, '0');
    const d = String(cur.getDate()).padStart(2, '0');
    const dStr = `${y}-${m}-${d}`;

    const isSched = isHabitScheduledForDate(habit, cur);
    const hasCheckin = habitCheckinMap.has(dStr);
    const hasLeave = habitLeaveMap.has(dStr);
    const checkin = habitCheckinMap.get(dStr);

    if (isSched) scheduledDaysTotal++;
    if (hasCheckin) completedDaysTotal++;
    if (hasLeave) leaveDaysTotal++;
    if (checkin?.notes && checkin.notes.trim().length > 0) reflectionsTotal++;
  }

  const effectiveScheduledTotal = Math.max(1, scheduledDaysTotal - leaveDaysTotal);
  const globalCompletionRate = Math.min(100, Math.round((completedDaysTotal / effectiveScheduledTotal) * 100));

  // 2. Calendar Month Generation
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  const lastDayOfMonth = new Date(viewYear, viewMonth + 1, 0);
  const daysInMonth = lastDayOfMonth.getDate();
  const startDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7; // Monday = 0, Sunday = 6

  const prevMonthLastDay = new Date(viewYear, viewMonth, 0).getDate();

  // Calendar cells
  const calendarGridDays: {
    dateStr: string;
    dayNum: number;
    isCurrentMonth: boolean;
    isToday: boolean;
    isBeforeStart: boolean;
    isFuture: boolean;
    isScheduled: boolean;
    isCompleted: boolean;
    isLeave: boolean;
    checkinRecord?: CheckInRecord;
    leaveRecord?: HabitLeaveRecord;
  }[] = [];

  // Previous month trailing days
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const dayNum = prevMonthLastDay - i;
    const prevDate = new Date(viewYear, viewMonth - 1, dayNum);
    const y = prevDate.getFullYear();
    const m = String(prevDate.getMonth() + 1).padStart(2, '0');
    const d = String(dayNum).padStart(2, '0');
    const dStr = `${y}-${m}-${d}`;

    const isBeforeStart = prevDate < startD;
    const isFuture = prevDate > currentTodayD;
    const isSched = isHabitScheduledForDate(habit, prevDate);
    const checkin = habitCheckinMap.get(dStr);
    const leaveRec = habitLeaveMap.get(dStr);

    calendarGridDays.push({
      dateStr: dStr,
      dayNum,
      isCurrentMonth: false,
      isToday: dStr === todayDateStr,
      isBeforeStart,
      isFuture,
      isScheduled: isSched,
      isCompleted: !!checkin,
      isLeave: !!leaveRec,
      checkinRecord: checkin,
      leaveRecord: leaveRec,
    });
  }

  // Current month days
  let currentMonthCompleted = 0;
  let currentMonthScheduled = 0;
  let currentMonthLeaves = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const curDate = new Date(viewYear, viewMonth, day);
    const y = viewYear;
    const m = String(viewMonth + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    const dStr = `${y}-${m}-${d}`;

    const isBeforeStart = curDate < startD;
    const isFuture = curDate > currentTodayD;
    const isSched = isHabitScheduledForDate(habit, curDate);
    const checkin = habitCheckinMap.get(dStr);
    const leaveRec = habitLeaveMap.get(dStr);
    const isCompleted = !!checkin;
    const isLeave = !!leaveRec;

    if (!isBeforeStart && !isFuture) {
      if (isSched) currentMonthScheduled++;
      if (isCompleted) currentMonthCompleted++;
      if (isLeave) currentMonthLeaves++;
    }

    calendarGridDays.push({
      dateStr: dStr,
      dayNum: day,
      isCurrentMonth: true,
      isToday: dStr === todayDateStr,
      isBeforeStart,
      isFuture,
      isScheduled: isSched,
      isCompleted,
      isLeave,
      checkinRecord: checkin,
      leaveRecord: leaveRec,
    });
  }

  // Next month leading days
  const totalSlots = calendarGridDays.length <= 35 ? 35 : 42;
  const remainingSlots = totalSlots - calendarGridDays.length;
  for (let day = 1; day <= remainingSlots; day++) {
    const nextDate = new Date(viewYear, viewMonth + 1, day);
    const y = nextDate.getFullYear();
    const m = String(nextDate.getMonth() + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    const dStr = `${y}-${m}-${d}`;

    const isBeforeStart = nextDate < startD;
    const isFuture = nextDate > currentTodayD;
    const isSched = isHabitScheduledForDate(habit, nextDate);
    const checkin = habitCheckinMap.get(dStr);
    const leaveRec = habitLeaveMap.get(dStr);

    calendarGridDays.push({
      dateStr: dStr,
      dayNum: day,
      isCurrentMonth: false,
      isToday: dStr === todayDateStr,
      isBeforeStart,
      isFuture,
      isScheduled: isSched,
      isCompleted: !!checkin,
      isLeave: !!leaveRec,
      checkinRecord: checkin,
      leaveRecord: leaveRec,
    });
  }

  // Month navigation handlers
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear(viewYear - 1);
      setViewMonth(11);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear(viewYear + 1);
      setViewMonth(0);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const handleGoToCurrentMonth = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDateStr(todayDateStr);
  };

  // Selected date details
  const selectedDayInfo = useMemo(() => {
    const item = calendarGridDays.find((d) => d.dateStr === selectedDateStr);
    if (item) return item;
    const dateObj = new Date(selectedDateStr);
    const isSched = isHabitScheduledForDate(habit, dateObj);
    return {
      dateStr: selectedDateStr,
      dayNum: dateObj.getDate(),
      isCurrentMonth: true,
      isToday: selectedDateStr === todayDateStr,
      isBeforeStart: dateObj < startD,
      isFuture: dateObj > currentTodayD,
      isScheduled: isSched,
      isCompleted: habitCheckinMap.has(selectedDateStr),
      isLeave: habitLeaveMap.has(selectedDateStr),
      checkinRecord: habitCheckinMap.get(selectedDateStr),
      leaveRecord: habitLeaveMap.get(selectedDateStr),
    };
  }, [selectedDateStr, calendarGridDays, habitCheckinMap, habitLeaveMap]);

  // 3. Reflections List (ONLY reflections with notes, completely excluding leaves)
  const allReflectionsList = useMemo(() => {
    const list: {
      dateStr: string;
      checkin: CheckInRecord;
    }[] = [];

    checkins.forEach((c) => {
      if (c.habitId === habit.id && c.notes && c.notes.trim().length > 0) {
        list.push({
          dateStr: c.date,
          checkin: c,
        });
      }
    });

    return list.sort((a, b) => b.dateStr.localeCompare(a.dateStr));
  }, [checkins, habit.id]);

  // Check if a reflection has the "心得感悟" tag
  const isInsightRecord = (checkin: CheckInRecord) => {
    const cfg = getMoodConfig(checkin.mood);
    return cfg.id === 'insight' || cfg.label === '心得感悟' || checkin.mood === 'insight' || checkin.mood === 'neutral' || !checkin.mood;
  };

  // Dedicated list of only "心得感悟"
  const insightReflectionsList = useMemo(() => {
    return allReflectionsList.filter((r) => isInsightRecord(r.checkin));
  }, [allReflectionsList]);

  // Filtered reflections: if onlyShowInsight is true, filter only records with 【心得感悟】
  const displayedReflections = useMemo(() => {
    if (onlyShowInsight) {
      return insightReflectionsList;
    }
    return allReflectionsList;
  }, [allReflectionsList, insightReflectionsList, onlyShowInsight]);

  const urgencyMeta = getUrgencyConfig(habit.urgency);

  const handleStartEditReflection = (dateStr: string, existing?: CheckInRecord) => {
    setEditingTargetDate(dateStr);
    setNoteContent(existing?.notes || '');
    setNoteMood(existing?.mood || 'insight');
    setIsEditingReflection(true);
  };

  const handleSaveReflectionSubmit = () => {
    if (!noteContent.trim()) return;
    onSaveReflection(habit.id, editingTargetDate, noteContent.trim(), noteMood);
    setIsEditingReflection(false);
  };

  const dayWeekNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 w-full max-w-4xl max-h-[94vh] sm:max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100">
        
        {/* Top Sticky Header */}
        <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/90 backdrop-blur-md shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            
            {/* Top row on mobile / Left block on desktop */}
            <div className="flex items-center justify-between gap-3 min-w-0 w-full sm:w-auto">
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#eeedfd] dark:bg-[#5c67f2]/15 border border-[#5c67f2]/20 text-[#5c67f2] dark:text-[#818cf8] flex items-center justify-center shrink-0 shadow-xs">
                  <IconRenderer name={habit.icon} className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                      {habit.title}
                    </h2>
                    <span className={`text-[10px] px-2 py-0.5 rounded-lg font-bold border whitespace-nowrap shrink-0 ${urgencyMeta.badgeClass}`}>
                      {urgencyMeta.shortLabel}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                    {habit.description || '自律践行打卡日历与心路记录'}
                  </p>
                </div>
              </div>

              {/* Close button on mobile */}
              <button
                onClick={onClose}
                className="sm:hidden p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                aria-label="关闭"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Action buttons (Right-aligned, hidden on mobile) */}
            <div className="hidden sm:flex items-center gap-2 shrink-0 justify-end">
              {/* Mark as Cultivated & Archive Button - Desktop Only */}
              {!habit.archived ? (
                <button
                  type="button"
                  onClick={() => onRequestCultivate(habit)}
                  className="px-4 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4b55d9] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-[#5c67f2]/20 transition-all cursor-pointer whitespace-nowrap"
                  title="此操作将弹出5秒二次确认并归档"
                >
                  <Award className="w-4 h-4 shrink-0" />
                  <span>标记已养成</span>
                </button>
              ) : (
                onUnarchiveHabit && (
                  <button
                    type="button"
                    onClick={() => onUnarchiveHabit(habit.id)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>恢复至培养中</span>
                  </button>
                )
              )}

              {/* Close button on desktop */}
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="关闭"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Tab Switcher: 直观日历 vs 自律心得手账 */}
        <div className="px-3 sm:px-6 py-2 sm:py-2.5 bg-slate-50/90 dark:bg-slate-850 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center p-1 bg-slate-200/60 dark:bg-slate-800 rounded-xl overflow-x-auto max-w-full no-scrollbar shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'calendar'
                  ? 'bg-white dark:bg-slate-900 text-[#5c67f2] dark:text-[#818cf8] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">直观打卡日历</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reflections')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'reflections'
                  ? 'bg-white dark:bg-slate-900 text-[#5c67f2] dark:text-[#818cf8] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">自律心得手账</span>
            </button>
          </div>

          <div className="text-xs text-slate-400 dark:text-slate-500 hidden sm:block whitespace-nowrap shrink-0">
            {activeTab === 'calendar'
              ? '点击日历格可查看单日详情与添加心得'
              : '专注展示打卡过程中的真实心得与感悟'}
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-3 sm:p-6 space-y-3 sm:space-y-5">
          
          {/* TAB 1: INTUITIVE CALENDAR VIEW */}
          {activeTab === 'calendar' && (
            <div className="space-y-3 sm:space-y-4 animate-in fade-in duration-150">
              
              {/* Calendar Month Controls & Quick Stats */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50/80 dark:bg-slate-800/40 p-2.5 sm:p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70">
                <div className="flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2">
                  <button
                    onClick={handlePrevMonth}
                    className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
                    title="上个月"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 font-mono px-1 sm:px-2 min-w-[100px] text-center whitespace-nowrap shrink-0">
                    {viewYear} 年 {viewMonth + 1} 月
                  </h3>

                  <button
                    onClick={handleNextMonth}
                    className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
                    title="下个月"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  <button
                    onClick={handleGoToCurrentMonth}
                    className="ml-1 sm:ml-2 px-2.5 sm:px-3 py-1 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    回到本月
                  </button>
                </div>

                {/* Monthly summary pills */}
                <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono flex-wrap">
                  <span className="px-2 sm:px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs whitespace-nowrap text-[11px] sm:text-xs">
                    本月打卡: <b className="text-[#5c67f2] dark:text-[#818cf8]">{currentMonthCompleted}</b> 天
                  </span>
                  {currentMonthLeaves > 0 && (
                    <span className="px-2 sm:px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs whitespace-nowrap text-[11px] sm:text-xs">
                      请假: <b className="text-amber-600 dark:text-amber-400">{currentMonthLeaves}</b> 天
                    </span>
                  )}
                  <span className="px-2 sm:px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-2xs whitespace-nowrap text-[11px] sm:text-xs">
                    应打卡: <b className="text-slate-800 dark:text-slate-200">{currentMonthScheduled}</b> 天
                  </span>
                </div>
              </div>

              {/* 7-Column Calendar Grid */}
              <div className="dashboard-card p-2 sm:p-5 shadow-xs">
                
                {/* Weekday Header */}
                <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2 text-center text-xs font-bold text-slate-400 dark:text-slate-500">
                  {dayWeekNames.map((name, idx) => (
                    <div
                      key={name}
                      className={`py-0.5 sm:py-1 ${idx >= 5 ? 'text-amber-600/80 dark:text-amber-400/80 font-bold' : ''}`}
                    >
                      {name}
                    </div>
                  ))}
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7 gap-1 sm:gap-2.5">
                  {calendarGridDays.map((cell) => {
                    const isSelected = cell.dateStr === selectedDateStr;
                    const hasNotes = !!cell.checkinRecord?.notes?.trim();

                    // Status styling
                    let cellBg = 'bg-slate-50/60 dark:bg-slate-800/30 text-slate-600 dark:text-slate-400 border-slate-200/70 dark:border-slate-800/60';
                    let dayNumClass = 'text-slate-700 dark:text-slate-300';
                    let statusElement = null;

                    if (!cell.isCurrentMonth) {
                      cellBg = 'opacity-25 bg-transparent border-transparent text-slate-400 pointer-events-none';
                    } else if (cell.isBeforeStart) {
                      cellBg = 'bg-slate-50/30 dark:bg-slate-900/30 text-slate-300 dark:text-slate-700 border-dashed border-slate-200 dark:border-slate-800';
                    } else if (cell.isFuture) {
                      cellBg = 'bg-slate-50/40 dark:bg-slate-800/20 text-slate-400 dark:text-slate-600 border-slate-200/50 dark:border-slate-800/50';
                    } else if (cell.isCompleted) {
                      // Completed: Brand tint
                      cellBg = 'bg-[#eeedfd]/70 dark:bg-[#5c67f2]/15 border-[#5c67f2]/30 dark:border-[#5c67f2]/30 text-slate-900 dark:text-slate-100 font-bold';
                      dayNumClass = 'text-slate-900 dark:text-slate-100';
                      statusElement = (
                        <div className="hidden sm:flex items-center gap-1 text-[#5c67f2] dark:text-[#818cf8]">
                          <CheckCircle2 className="w-3.5 h-3.5 fill-[#5c67f2]/15" />
                        </div>
                      );
                    } else if (cell.isLeave) {
                      // Leave: Warm amber
                      cellBg = 'bg-amber-500/10 dark:bg-amber-500/15 border-amber-500/30 dark:border-amber-500/30 text-amber-900 dark:text-amber-200 font-bold';
                      dayNumClass = 'text-amber-900 dark:text-amber-200';
                      statusElement = (
                        <span className="text-[9px] sm:text-[10px] px-1 py-0.2 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 font-semibold whitespace-nowrap">
                          请假
                        </span>
                      );
                    } else if (!cell.isScheduled) {
                      // Rest day
                      cellBg = 'bg-slate-100/40 dark:bg-slate-800/30 border-slate-200/50 dark:border-slate-800/50 text-slate-400';
                      statusElement = (
                        <span className="text-[9px] sm:text-[10px] text-slate-400 font-normal">休</span>
                      );
                    } else if (cell.isToday) {
                      // TODAY (NOT checked in yet)
                      cellBg = 'bg-white dark:bg-slate-800/80 border-[#5c67f2] dark:border-[#818cf8] text-slate-800 dark:text-slate-100 shadow-xs';
                      dayNumClass = 'text-[#5c67f2] dark:text-[#818cf8] font-bold';
                      statusElement = (
                        <span className="hidden sm:inline-block text-[10px] px-1 py-0.2 rounded bg-[#eeedfd] dark:bg-[#5c67f2]/20 text-[#5c67f2] dark:text-[#818cf8] font-medium whitespace-nowrap">
                          今日待打卡
                        </span>
                      );
                    } else {
                      // PAST MISSED DAY (旷打): Hidden on mobile, shown on desktop
                      cellBg = 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200/90 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 font-semibold';
                      dayNumClass = 'text-rose-600 dark:text-rose-400 font-bold';
                      statusElement = (
                        <span className="hidden sm:inline-block text-[10px] px-1 py-0.2 rounded bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 font-bold whitespace-nowrap">
                          旷打
                        </span>
                      );
                    }

                    return (
                      <button
                        key={cell.dateStr}
                        onClick={() => setSelectedDateStr(cell.dateStr)}
                        className={`relative min-h-[44px] sm:min-h-[72px] p-1 sm:p-2 rounded-xl sm:rounded-2xl border flex flex-col justify-between text-left transition-all cursor-pointer ${cellBg} ${
                          isSelected
                            ? 'ring-2 ring-[#5c67f2] border-transparent shadow-md scale-[1.02] z-10'
                            : 'hover:border-slate-400 dark:hover:border-slate-500'
                        } ${cell.isToday ? 'border-[#5c67f2] dark:border-[#818cf8]' : ''}`}
                      >
                        {/* Day Number Header & Today Indicator */}
                        <div className="flex items-center justify-between w-full">
                          <span
                            className={`text-xs font-mono ${dayNumClass} ${
                              cell.isToday
                                ? 'px-1.5 py-0.2 rounded-md bg-[#5c67f2] text-white shadow-xs text-[10px]'
                                : ''
                            }`}
                          >
                            {cell.dayNum}
                          </span>

                          {/* Sparkle badge if notes exist - Hidden on Mobile */}
                          {hasNotes && (
                            <span className="hidden sm:inline-block text-[#5c67f2] dark:text-[#818cf8]" title="含有自律心得">
                              <Sparkles className="w-3 h-3 fill-[#5c67f2]/30" />
                            </span>
                          )}
                        </div>

                        {/* Status Icon or Badge in Cell */}
                        <div className="mt-0.5 sm:mt-1 flex items-center justify-between w-full">
                          {statusElement}
                          {/* +20 Points text - Hidden on Mobile */}
                          {cell.isCompleted && cell.checkinRecord?.count && (
                            <span className="hidden sm:inline-block text-[9px] text-[#5c67f2] dark:text-[#818cf8] font-mono opacity-80">
                              +{cell.checkinRecord.pointsEarned || 10}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Calendar Legend Bar - Hidden on Mobile */}
                <div className="hidden sm:flex mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex-wrap items-center justify-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#5c67f2]" />
                    <span>已完成打卡</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <span>请假 / 缓一天</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">旷打 / 缺卡</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-slate-200 dark:bg-slate-700" />
                    <span>免打卡休息日</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#5c67f2] fill-[#5c67f2]/20" />
                    <span>含心得记录</span>
                  </div>
                </div>
              </div>

              {/* Selected Day Details Panel */}
              {selectedDayInfo && (
                <div className="dashboard-card p-4 sm:p-5 space-y-3.5 animate-in fade-in duration-100 shadow-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100 font-mono">
                        {selectedDayInfo.dateStr}
                      </span>
                      {selectedDayInfo.isToday && (
                        <span className="px-2 py-0.5 rounded-md bg-[#eeedfd] dark:bg-[#5c67f2]/20 text-[#5c67f2] dark:text-[#818cf8] text-[10px] font-bold">
                          今日
                        </span>
                      )}
                      {selectedDayInfo.isCompleted ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#eeedfd] dark:bg-[#5c67f2]/20 text-[#5c67f2] dark:text-[#818cf8] text-[10px] font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          已打卡 ({selectedDayInfo.checkinRecord?.count || 1} {habit.unit})
                        </span>
                      ) : selectedDayInfo.isLeave ? (
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 text-[10px] font-bold flex items-center gap-1">
                          <CalendarOff className="w-3 h-3" />
                          已请假
                        </span>
                      ) : !selectedDayInfo.isScheduled ? (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-medium">
                          休息日
                        </span>
                      ) : selectedDayInfo.isToday ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#eeedfd] dark:bg-[#5c67f2]/20 text-[#5c67f2] dark:text-[#818cf8] text-[10px] font-bold">
                          今日待打卡
                        </span>
                      ) : selectedDayInfo.isFuture ? (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[10px] font-medium">
                          未来日期
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold">
                          旷打
                        </span>
                      )}
                    </div>

                    {/* Quick action to write reflection */}
                    <button
                      onClick={() => handleStartEditReflection(selectedDayInfo.dateStr, selectedDayInfo.checkinRecord)}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-[#5c67f2]" />
                      <span>{selectedDayInfo.checkinRecord?.notes ? '修改该日心得' : '撰写该日心得'}</span>
                    </button>
                  </div>

                  {/* Reflection Notes preview if any */}
                  {selectedDayInfo.checkinRecord?.notes ? (
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-[#eeedfd]/80 via-white to-indigo-50/40 dark:from-[#5c67f2]/15 dark:via-slate-900 dark:to-indigo-950/30 border border-[#5c67f2]/30 dark:border-[#5c67f2]/40 shadow-xs ring-1 ring-[#5c67f2]/15">
                      <div className="flex items-center justify-between text-xs text-[#5c67f2] dark:text-[#818cf8] font-bold mb-2">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-[#5c67f2]" />
                          <span className="font-extrabold text-sm">自律心路手账</span>
                        </span>
                        {selectedDayInfo.checkinRecord.mood && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#5c67f2] text-white shadow-2xs">
                            {getMoodConfig(selectedDayInfo.checkinRecord.mood).label}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed italic font-medium pl-3 border-l-2 border-[#5c67f2] dark:border-[#818cf8]">
                        “{selectedDayInfo.checkinRecord.notes}”
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      该日暂无手账心得，点击右上角「+ 撰写该日心得」记录此刻感悟。
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DEDICATED REFLECTIONS & JOURNAL STREAM */}
          {activeTab === 'reflections' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="flex items-center justify-between gap-2">
                {/* 只显示心得按钮：点一下就过滤带有【心得感悟】标签的心得，再点就取消过滤 */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlyShowInsight((prev) => !prev)}
                    className={`px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      onlyShowInsight
                        ? 'bg-[#5c67f2] text-white shadow-md shadow-[#5c67f2]/20 ring-2 ring-[#5c67f2]/30'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>只显示心得</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-extrabold ${
                        onlyShowInsight
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {onlyShowInsight ? insightReflectionsList.length : allReflectionsList.length} 篇
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStartEditReflection(todayDateStr, habitCheckinMap.get(todayDateStr))}
                    className="px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#5c67f2] hover:bg-[#4b55d9] text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-[#5c67f2]/20 transition-all cursor-pointer active:scale-95 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>记录今日心得</span>
                  </button>
                </div>
              </div>

              {displayedReflections.length === 0 ? (
                <div className="dashboard-card p-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#eeedfd] dark:bg-[#5c67f2]/15 border border-[#5c67f2]/20 text-[#5c67f2] flex items-center justify-center mx-auto">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    {onlyShowInsight ? '暂无带有【心得感悟】标签的心得' : '暂无手账心得感悟'}
                  </h4>
                  <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm mx-auto">
                    {onlyShowInsight && allReflectionsList.length > 0
                      ? '当前习惯暂无带有【心得感悟】标签的记录，可点击上方按钮取消过滤或撰写新心得。'
                      : '打卡时写下自己的心流状态与自律心得，这里将汇聚成你专属的成长时间画卷。'}
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-1">
                    {onlyShowInsight && allReflectionsList.length > 0 && (
                      <button
                        onClick={() => setOnlyShowInsight(false)}
                        className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors cursor-pointer"
                      >
                        取消过滤 ({allReflectionsList.length})
                      </button>
                    )}
                    <button
                      onClick={() => handleStartEditReflection(todayDateStr, habitCheckinMap.get(todayDateStr))}
                      className="px-4 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4b55d9] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>立即写心得感悟</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {displayedReflections.map(({ dateStr, checkin }) => {
                    const moodMeta = checkin.mood ? getMoodConfig(checkin.mood) : getMoodConfig('insight');
                    const isInsight = isInsightRecord(checkin);
                    const isTodayItem = dateStr === todayDateStr;

                    // Special Highlight for 心得感悟 / Today's reflections
                    return (
                      <div
                        key={`ref-${dateStr}`}
                        className={`rounded-3xl p-5 space-y-3 transition-all flex flex-col justify-between shadow-xs ${
                          isInsight || isTodayItem
                            ? 'bg-gradient-to-br from-[#eeedfd]/90 via-white to-indigo-50/50 dark:from-[#5c67f2]/15 dark:via-slate-900 dark:to-indigo-950/25 border-2 border-[#5c67f2]/40 dark:border-[#5c67f2]/50 shadow-md shadow-[#5c67f2]/10 ring-1 ring-[#5c67f2]/20'
                            : 'dashboard-card hover:border-[#5c67f2]/50'
                        }`}
                      >
                        <div>
                          {/* Header: Date & Mood Badge */}
                          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100/90 dark:border-slate-800">
                            <div className="flex items-center gap-2">
                              <CalendarIcon className="w-3.5 h-3.5 text-[#5c67f2]" />
                              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 font-mono">
                                {dateStr}
                              </span>
                              {isTodayItem && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-[#5c67f2] text-white font-bold shadow-2xs">
                                  今日
                                </span>
                              )}
                              {(isInsight || isTodayItem) && (
                                <Sparkles className="w-3.5 h-3.5 text-[#5c67f2] fill-[#5c67f2]/30" />
                              )}
                            </div>

                            {moodMeta && (
                              <span
                                className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border transition-all ${
                                  isInsight || isTodayItem
                                    ? 'bg-[#5c67f2] text-white border-[#5c67f2] shadow-xs'
                                    : moodMeta.badgeClass || `${moodMeta.color} border`
                                }`}
                              >
                                {moodMeta.label}
                              </span>
                            )}
                          </div>

                          {/* Note Quote Content */}
                          <div className={`mt-3 relative pl-3.5 border-l-2 ${
                            isInsight || isTodayItem
                              ? 'border-[#5c67f2] dark:border-[#818cf8]'
                              : 'border-slate-300 dark:border-slate-700'
                          }`}>
                            <p className={`text-xs leading-relaxed whitespace-pre-wrap ${
                              isInsight || isTodayItem
                                ? 'text-slate-900 dark:text-slate-100 font-medium'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}>
                              {checkin.notes}
                            </p>
                          </div>
                        </div>

                        {/* Footer: Edit & Delete buttons */}
                        <div className="mt-3.5 pt-2.5 border-t border-slate-100/80 dark:border-slate-800/80 flex items-center justify-end gap-2 text-xs">
                          {onDeleteReflection && (
                            <button
                              type="button"
                              onClick={() => onDeleteReflection(checkin.id)}
                              className="text-xs font-semibold text-rose-500 hover:text-rose-700 flex items-center gap-1 cursor-pointer bg-white/80 dark:bg-slate-800/80 px-2.5 py-1 rounded-lg border border-rose-200/80 dark:border-rose-900/40 shadow-2xs hover:bg-rose-50/50 transition-colors"
                              title="删除此心得"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>删除</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleStartEditReflection(dateStr, checkin)}
                            className="text-xs font-bold text-[#5c67f2] dark:text-[#818cf8] hover:opacity-80 flex items-center gap-1 cursor-pointer bg-white/80 dark:bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-200/80 dark:border-slate-700/80 shadow-2xs"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>编辑</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

        </div>

      </div>

      {/* Write/Edit Reflection Drawer / Sub-Modal */}
      {isEditingReflection && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 max-w-lg w-full shadow-2xl space-y-4 text-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#eeedfd] dark:bg-[#5c67f2]/15 text-[#5c67f2] flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    记录心路手账 · {editingTargetDate}
                  </h3>
                  <p className="text-xs text-slate-400">习惯：「{habit.title}」</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditingReflection(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mood Picker */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                心得标签 / 心境状态
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {Object.values(REFLECTION_MOODS).map((mCfg) => {
                  const isSelected = noteMood === mCfg.id || (mCfg.id === 'insight' && (!noteMood || noteMood === 'neutral'));
                  return (
                    <button
                      key={mCfg.id}
                      type="button"
                      onClick={() => setNoteMood(mCfg.id)}
                      className={`py-2 px-1 rounded-xl text-xs font-bold border text-center transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#5c67f2] text-white border-[#5c67f2] shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{mCfg.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Reflection Text Area */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                手账心得感悟
              </label>
              <textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="记录今日的突破、心得感悟、阻碍或小成就..."
                rows={4}
                className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#5c67f2] focus:ring-1 focus:ring-[#5c67f2]/20 resize-none"
                autoFocus
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditingReflection(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                onClick={handleSaveReflectionSubmit}
                disabled={!noteContent.trim()}
                className="px-4 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4b55d9] disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-[#5c67f2]/20 transition-all cursor-pointer"
              >
                保存心得手账
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
