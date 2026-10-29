import React, { useState } from 'react';
import {
  X,
  BookOpen,
  Calendar,
  Trash2,
  Edit3,
  Search,
  Check,
  Flame,
  MessageSquareHeart,
  Quote,
} from 'lucide-react';
import { Habit, CheckInRecord, ReflectionMood } from '../types';
import { IconRenderer } from './IconRenderer';
import { REFLECTION_MOODS, getMoodConfig } from '../storage';

interface HabitReflectionModalProps {
  habit: Habit | null;
  isOpen: boolean;
  checkins: CheckInRecord[];
  todayDateStr: string;
  onClose: () => void;
  onSaveReflection: (habitId: string, date: string, notes: string, mood?: ReflectionMood) => void;
  onDeleteReflection: (checkinId: string) => void;
}

export const HabitReflectionModal: React.FC<HabitReflectionModalProps> = ({
  habit,
  isOpen,
  checkins,
  todayDateStr,
  onClose,
  onSaveReflection,
  onDeleteReflection,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(todayDateStr);
  const [noteContent, setNoteContent] = useState<string>('');
  const [selectedMood, setSelectedMood] = useState<ReflectionMood>('insight');
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [searchKeyword, setSearchKeyword] = useState<string>('');

  if (!isOpen || !habit) return null;

  const habitNotes = checkins
    .filter((c) => c.habitId === habit.id && c.notes && c.notes.trim().length > 0)
    .sort((a, b) => {
      if (b.date !== a.date) {
        return b.date.localeCompare(a.date);
      }
      return (b.timestamp || 0) - (a.timestamp || 0);
    });

  const filteredNotes = habitNotes.filter((item) => {
    if (!searchKeyword.trim()) return true;
    const kw = searchKeyword.toLowerCase();
    const matchesText = item.notes?.toLowerCase().includes(kw);
    const moodMeta = getMoodConfig(item.mood);
    const matchesMood = moodMeta.label.toLowerCase().includes(kw);
    const matchesDate = item.date.includes(kw);
    return matchesText || matchesMood || matchesDate;
  });

  const getPromptPlaceholder = () => {
    return '写下你今天的执行感受、抵御的诱惑、身心状态或值得记录的灵感顿悟...';
  };

  const handleStartEdit = (record: CheckInRecord) => {
    setEditingRecordId(record.id);
    setSelectedDate(record.date);
    setNoteContent(record.notes || '');
    setSelectedMood(record.mood || 'insight');
  };

  const handleCancelEdit = () => {
    setEditingRecordId(null);
    setNoteContent('');
    setSelectedDate(todayDateStr);
    setSelectedMood('insight');
  };

  const handleSubmitReflection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;

    onSaveReflection(habit.id, selectedDate, noteContent.trim(), selectedMood);
    setNoteContent('');
    setEditingRecordId(null);
    setSelectedDate(todayDateStr);
  };

  const formatRelativeDate = (dateStr: string) => {
    if (dateStr === todayDateStr) return '今日';
    const d1 = new Date(dateStr);
    const d2 = new Date(todayDateStr);
    const diffTime = Math.abs(d2.getTime() - d1.getTime());
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays === 1) return '昨天';
    if (diffDays === 2) return '前天';
    return `${diffDays}天前`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="dashboard-card max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5c67f2] dark:text-indigo-400 flex items-center justify-center shrink-0">
              <IconRenderer name={habit.icon} className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
                  {habit.title} · 心得手账
                </h2>
                {habit.currentStreak > 0 && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-950 px-1.5 py-0.2 rounded">
                    <Flame className="w-3 h-3 fill-amber-500 text-amber-500" />
                    <span>{habit.currentStreak}天</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                累计记录 {habitNotes.length} 篇心路随笔
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-5">
          
          {/* Note Composer Box */}
          <div className="bg-slate-50/80 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-xs text-slate-800 dark:text-slate-200">
                <Edit3 className="w-3.5 h-3.5 text-[#5c67f2]" />
                <span>{editingRecordId ? '修改心得随笔' : '写下新心得 · 随想与复盘'}</span>
              </div>

              {editingRecordId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="text-xs text-slate-400 hover:text-slate-600 underline cursor-pointer"
                >
                  取消编辑
                </button>
              )}
            </div>

            <form onSubmit={handleSubmitReflection} className="space-y-3">
              {/* Mood Tags Selector */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                  心境状态
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {Object.values(REFLECTION_MOODS).map((mood) => {
                    const isSelected = selectedMood === mood.id;
                    return (
                      <button
                        key={mood.id}
                        type="button"
                        onClick={() => setSelectedMood(mood.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 transition-all cursor-pointer border ${
                          isSelected
                            ? 'bg-[#5c67f2] text-white border-[#5c67f2] font-semibold shadow-2xs'
                            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>{mood.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Textarea */}
              <textarea
                rows={3}
                required
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder={getPromptPlaceholder()}
                className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5c67f2]/20 focus:border-[#5c67f2] resize-none"
              />

              {/* Date & Submit */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Calendar className="w-3.5 h-3.5" />
                  <input
                    type="date"
                    value={selectedDate}
                    max={todayDateStr}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 text-xs focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{editingRecordId ? '更新心得' : '保存心得'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Timeline Stream */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <MessageSquareHeart className="w-3.5 h-3.5 text-[#5c67f2]" />
                <span>心路历程时间线 ({filteredNotes.length} 篇)</span>
              </h3>

              {habitNotes.length > 2 && (
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                    placeholder="搜索心得..."
                    className="pl-8 pr-3 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#5c67f2] w-36 sm:w-44"
                  />
                </div>
              )}
            </div>

            {filteredNotes.length === 0 ? (
              <div className="bg-slate-50 dark:bg-slate-800/40 rounded-xl p-8 text-center text-xs text-slate-400">
                暂无心得随笔，在上方写下你的感悟吧。
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredNotes.map((record) => {
                  const moodMeta = getMoodConfig(record.mood);
                  const relativeStr = formatRelativeDate(record.date);

                  return (
                    <div
                      key={record.id}
                      className="bg-white dark:bg-slate-800/70 rounded-xl border border-slate-200/80 dark:border-slate-700/80 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {record.date}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {relativeStr}
                          </span>
                          <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold border ${moodMeta.badgeClass}`}>
                            {moodMeta.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleStartEdit(record)}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                            title="编辑"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => onDeleteReflection(record.id)}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title="删除"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50/70 dark:bg-slate-900/50 p-2.5 rounded-lg">
                        {record.notes}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            完成关闭
          </button>
        </div>
      </div>
    </div>
  );
};
