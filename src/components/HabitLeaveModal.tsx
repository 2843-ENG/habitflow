/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Habit, HabitLeaveRecord } from '../types';
import { LEAVE_TAG_PRESETS, getLeaveTagMeta, getTodayDateString } from '../storage';
import {
  X,
  CalendarOff,
  Check,
  Trash2,
  Flame,
} from 'lucide-react';
import { CustomSelect } from './CustomSelect';
import { IconRenderer } from './IconRenderer';

interface HabitLeaveModalProps {
  isOpen: boolean;
  habit: Habit | null;
  allHabits?: Habit[];
  leaves: HabitLeaveRecord[];
  initialDate?: string;
  onClose: () => void;
  onSaveLeave: (habitId: string, dates: string[], reason: string, tag: string) => void;
  onCancelLeave: (leaveId: string) => void;
}

export const HabitLeaveModal: React.FC<HabitLeaveModalProps> = ({
  isOpen,
  habit,
  allHabits = [],
  leaves,
  initialDate,
  onClose,
  onSaveLeave,
  onCancelLeave,
}) => {
  const todayStr = getTodayDateString();
  const [selectedHabitId, setSelectedHabitId] = useState<string>(habit?.id || '');
  const [startDate, setStartDate] = useState<string>(initialDate || todayStr);
  const [daysCount, setDaysCount] = useState<number>(1);
  const [selectedTag, setSelectedTag] = useState<string>(LEAVE_TAG_PRESETS[0]?.id || '加班');
  const [customReason, setCustomReason] = useState<string>(LEAVE_TAG_PRESETS[0]?.defaultReason || '突发工作项目攻坚，加班至深夜，精力耗尽');

  // Update form when modal opens or habit changes
  useEffect(() => {
    if (isOpen) {
      const activeId = habit?.id || allHabits[0]?.id || '';
      setSelectedHabitId(activeId);
      const targetDate = initialDate || todayStr;
      setStartDate(targetDate);
      setDaysCount(1);

      // Check if there is an existing leave for this habit on targetDate
      const existing = leaves.find((l) => l.habitId === activeId && l.date === targetDate);
      if (existing) {
        setSelectedTag(existing.tag || 'custom');
        setCustomReason(existing.reason || '');
      } else {
        const defaultPreset = LEAVE_TAG_PRESETS[0];
        setSelectedTag(defaultPreset.id);
        setCustomReason(defaultPreset.defaultReason);
      }
    }
  }, [isOpen, habit, initialDate, leaves, allHabits]);

  if (!isOpen) return null;

  const currentHabit = (allHabits.length > 0 ? allHabits.find((h) => h.id === selectedHabitId) : habit) || habit;

  // Calculate affected dates
  const calculateDates = (): string[] => {
    const dates: string[] = [];
    const [yStr, mStr, dStr] = (startDate || todayStr).split('-');
    const base = new Date(Number(yStr), Number(mStr) - 1, Number(dStr), 0, 0, 0);
    for (let i = 0; i < daysCount; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      dates.push(`${y}-${m}-${day}`);
    }
    return dates;
  };

  const affectedDates = calculateDates();

  // Check if current target date has an existing leave record
  const existingLeave = leaves.find(
    (l) => l.habitId === selectedHabitId && l.date === startDate
  );

  const handleTagClick = (tagId: string, defaultReason: string) => {
    setSelectedTag(tagId);
    setCustomReason(defaultReason);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHabitId) return;
    const finalReason = customReason.trim() || '因个人事务申请请假';
    const tagMeta = getLeaveTagMeta(selectedTag);
    onSaveLeave(selectedHabitId, affectedDates, finalReason, tagMeta.label);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 max-w-lg w-full max-h-[90vh] overflow-y-auto no-scrollbar p-6 space-y-4 shadow-2xl text-slate-900 dark:text-slate-100">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-2xl bg-[#5c67f2]/10 dark:bg-[#5c67f2]/20 text-[#5c67f2] dark:text-[#818cf8] border border-[#5c67f2]/20">
              <CalendarOff className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {existingLeave ? '修改请假记录' : '请假'}
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Target Habit Selection */}
          {allHabits.length > 1 ? (
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                请假目标习惯
              </label>
              <CustomSelect
                value={selectedHabitId}
                onChange={(val) => setSelectedHabitId(val)}
                options={allHabits.map((h) => ({
                  value: h.id,
                  label: `${h.title} (当前连击 ${h.currentStreak} 天)`,
                  icon: () => <IconRenderer name={h.icon} className="w-4 h-4" />,
                }))}
                align="left"
              />
            </div>
          ) : currentHabit ? (
            <div className="p-3 bg-slate-50/80 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#eeedfd] dark:bg-[#5c67f2]/20 text-[#5c67f2] dark:text-[#818cf8] flex items-center justify-center shrink-0">
                  <IconRenderer name={currentHabit.icon} className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 font-medium">申请习惯</span>
                  <p className="font-bold text-slate-800 dark:text-slate-100 text-xs truncate">
                    {currentHabit.title}
                  </p>
                </div>
              </div>
              {currentHabit.currentStreak > 0 && (
                <span className="flex items-center gap-1 text-[10px] font-bold text-amber-500 bg-amber-50 dark:bg-amber-950 px-2 py-1 rounded-lg shrink-0">
                  <Flame className="w-3 h-3 fill-amber-500" />
                  <span>{currentHabit.currentStreak} 天连击</span>
                </span>
              )}
            </div>
          ) : null}

          {/* Start Date & Days Count */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                开始请假日期
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-[#5c67f2] focus:border-[#5c67f2] text-slate-900 dark:text-slate-100 text-xs sm:text-sm font-medium"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                请假天数
              </label>
              <div className="grid grid-cols-5 gap-1 bg-slate-200/60 dark:bg-slate-700/60 p-1 rounded-xl text-xs">
                {[1, 2, 3, 5, 7].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setDaysCount(num)}
                    className={`py-1.5 rounded-lg text-center font-semibold transition-all cursor-pointer ${
                      daysCount === num
                        ? 'bg-white dark:bg-slate-850 text-[#5c67f2] dark:text-[#818cf8] shadow-2xs font-bold'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {num}天
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Reason Selection via Select */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              请假事由
            </label>
            <CustomSelect
              value={selectedTag}
              onChange={(val) => {
                setSelectedTag(val);
                const preset = LEAVE_TAG_PRESETS.find((p) => p.id === val);
                if (preset) {
                  setCustomReason(preset.defaultReason);
                }
              }}
              options={LEAVE_TAG_PRESETS.map((p) => ({
                value: p.id,
                label: p.label,
                description: p.defaultReason,
                icon: () => <IconRenderer name={p.icon} className="w-4 h-4" />,
              }))}
              align="left"
            />
          </div>

          {/* Optional Reason Detail */}
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              具体事由说明 (可选)
            </label>
            <input
              type="text"
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="补充说明请假事由..."
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-[#5c67f2] focus:border-[#5c67f2] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 text-xs font-medium"
            />
          </div>

          {/* Action Footer */}
          <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              {existingLeave && (
                <button
                  type="button"
                  onClick={() => {
                    onCancelLeave(existingLeave.id);
                    onClose();
                  }}
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer flex items-center gap-1 text-xs font-semibold"
                  title="撤销请假"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>撤销请假</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer text-xs"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#5c67f2] hover:bg-[#4b55d9] text-white font-bold shadow-md shadow-[#5c67f2]/20 transition-all cursor-pointer text-xs flex items-center gap-1.5"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>{existingLeave ? '更新请假记录' : '确认申请请假'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
