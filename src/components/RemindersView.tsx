import React, { useState } from 'react';
import {
  Bell,
  Plus,
  Clock,
  Calendar,
  Trash2,
  Edit3,
  Check,
  Search,
  Send,
  Coffee,
  Palmtree,
  ShieldCheck,
} from 'lucide-react';
import { Reminder, Habit, Challenge } from '../types';
import { ReminderModal } from './ReminderModal';

interface RemindersViewProps {
  reminders: Reminder[];
  onSaveReminder: (reminder: Reminder) => void;
  onDeleteReminder: (id: string) => void;
  onToggleReminder: (id: string, enabled: boolean) => void;
  habits?: Habit[];
  challenges?: Challenge[];
  onCheckinHabit?: (habitId: string) => void;
}

export const RemindersView: React.FC<RemindersViewProps> = ({
  reminders,
  onSaveReminder,
  onDeleteReminder,
  onToggleReminder,
  habits = [],
  challenges = [],
  onCheckinHabit,
}) => {
  const [filter, setFilter] = useState<'all' | 'enabled' | 'associated' | 'disabled'>('all');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);

  // Filter reminders
  const filteredReminders = reminders.filter((rem) => {
    // Keyword match
    if (
      searchKeyword &&
      !rem.title.toLowerCase().includes(searchKeyword.toLowerCase()) &&
      !(rem.notes && rem.notes.toLowerCase().includes(searchKeyword.toLowerCase()))
    ) {
      return false;
    }
    // Filter tab match
    if (filter === 'enabled') return rem.enabled;
    if (filter === 'disabled') return !rem.enabled;
    if (filter === 'associated') return Boolean(rem.associatedHabitId);
    return true;
  });

  // Calculate stats
  const activeCount = reminders.filter((r) => r.enabled).length;
  const associatedCount = reminders.filter((r) => r.associatedHabitId).length;

  // Format repeat schedule label
  const formatRepeatLabel = (rem: Reminder) => {
    if (rem.repeatType === 'daily') return '每天';
    if (rem.repeatType === 'monthly' && rem.monthlyDays && rem.monthlyDays.length > 0) {
      return `每月 ${rem.monthlyDays.map((d) => `${d}日`).join('、')}`;
    }
    if (rem.repeatType === 'monthly') return '每月指定日';
    if (rem.repeatType === 'weekdays') return '工作日';
    if (rem.repeatType === 'once') return '仅一次';
    if (rem.repeatType === 'weekly' && rem.repeatDays) {
      const daysMap: Record<number, string> = { 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '日' };
      return `每周 ${rem.repeatDays.map((d) => daysMap[d]).join('、')}`;
    }
    return '定期';
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-300 pb-12">
      {/* 1. Sleek Top Toolbar */}
      <div className="bg-[#f7f5f0] dark:bg-[#151c2c] p-3 rounded-3xl border border-[#eee8df] dark:border-slate-800 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Left: Filter Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-[#eee9df]/60 dark:bg-slate-800/80 rounded-2xl text-xs font-semibold overflow-x-auto no-scrollbar shrink-0">
          {[
            { id: 'all', label: '全部提醒', count: reminders.length },
            { id: 'enabled', label: '已开启', count: activeCount },
            { id: 'associated', label: '习惯联动', count: associatedCount },
            { id: 'disabled', label: '已停用', count: reminders.length - activeCount },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id as any)}
              className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-700 text-[#5c67f2] dark:text-indigo-300 font-bold border border-[#e2dcce] dark:border-slate-600 shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-100 dark:bg-slate-600 text-slate-500 dark:text-slate-300 font-mono">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Right: Search + Create Button */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 md:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="搜索提醒或寄语..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-white dark:bg-slate-800 border border-[#eee8df] dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#5c67f2]/20 focus:border-[#5c67f2]"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingReminder(null);
              setIsModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white font-bold text-xs shadow-md shadow-indigo-500/20 active:scale-98 transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>新建提醒</span>
          </button>
        </div>
      </div>

      {/* 2. Reminders Grid */}
      {filteredReminders.length === 0 ? (
        <div className="bg-[#f7f5f0] dark:bg-[#151c2c] rounded-3xl border border-[#eee8df] dark:border-slate-800 p-12 text-center space-y-4 shadow-2xs">
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5c67f2] flex items-center justify-center mx-auto">
            <Bell className="w-7 h-7 opacity-80" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">暂无匹配的提醒</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              创建定时提醒与通知寄语，准时提醒习惯打卡与日程安排
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingReminder(null);
              setIsModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white font-bold text-xs shadow-md shadow-indigo-500/20 transition-all cursor-pointer inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>添加第一个提醒</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredReminders.map((rem) => {
            const associatedHabit = habits.find((h) => h.id === rem.associatedHabitId);

            return (
              <div
                key={rem.id}
                className={`bg-[#f7f5f0] dark:bg-[#151c2c] rounded-3xl border border-[#eee8df] dark:border-slate-800 p-5 flex flex-col justify-between gap-4 group shadow-2xs ${
                  rem.enabled ? 'hover:shadow-md' : 'opacity-70'
                }`}
              >
                {/* Card Header: Time + Title + Toggle */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Time Badge */}
                    <div
                      className={`px-3 py-1.5 rounded-xl font-mono text-base font-black tracking-tight shrink-0 flex items-center gap-1.5 ${
                        rem.enabled
                          ? 'bg-[#eeedfd] dark:bg-indigo-950/80 text-[#5c67f2] dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900/50'
                          : 'bg-slate-200/70 dark:bg-slate-800 text-slate-400 border border-slate-300/60 dark:border-slate-700'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{rem.time}</span>
                    </div>

                    <div className="min-w-0">
                      <h3
                        className={`text-sm font-bold truncate ${
                          rem.enabled ? 'text-slate-800 dark:text-slate-100' : 'text-slate-500 line-through'
                        }`}
                      >
                        {rem.title}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                        <span className="flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400">
                          <Calendar className="w-3 h-3 text-[#5c67f2]" />
                          {formatRepeatLabel(rem)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Enable Switch Toggle */}
                  <button
                    type="button"
                    onClick={() => onToggleReminder(rem.id, !rem.enabled)}
                    title={rem.enabled ? '点击停用提醒' : '点击开启提醒'}
                    className={`w-10 h-5.5 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                      rem.enabled ? 'bg-[#5c67f2]' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.75 left-0.75 w-4 h-4 rounded-full bg-white transition-transform ${
                        rem.enabled ? 'translate-x-4.5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Card Body: Notes & Habit Linkage */}
                {(rem.notes || associatedHabit) && (
                  <div className="space-y-2.5">
                    {/* Custom Reminder Note (only show if notes exist) */}
                    {rem.notes && (
                      <div className="bg-[#eee9df]/60 dark:bg-slate-800/80 p-3 rounded-2xl border border-[#e2dcce] dark:border-slate-700/60 space-y-1">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400 dark:text-slate-500">
                          <Send className="w-3 h-3 text-[#5c67f2]" />
                          <span>提醒寄语</span>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 font-medium line-clamp-2">
                          {rem.notes}
                        </p>
                      </div>
                    )}

                    {/* Associated Habit Info & Skip Rules */}
                    {associatedHabit && (
                      <div className="p-3 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100/70 dark:border-indigo-900/30 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[10px] font-bold text-[#5c67f2] dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-900/60 px-1.5 py-0.5 rounded-md shrink-0">
                              联动习惯
                            </span>
                            <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                              {associatedHabit.title}
                            </span>
                          </div>

                          {onCheckinHabit && (
                            <button
                              type="button"
                              onClick={() => onCheckinHabit(associatedHabit.id)}
                              className="px-2 py-0.5 rounded-lg bg-[#5c67f2] hover:bg-[#4f5bd5] text-white font-bold text-[10px] transition-colors shrink-0 cursor-pointer flex items-center gap-1"
                            >
                              <Check className="w-3 h-3 stroke-[3]" />
                              <span>打卡</span>
                            </button>
                          )}
                        </div>

                        {/* Smart Suppression Badges */}
                        <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                          {rem.skipOnLeave !== false && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-medium border border-amber-200/60 dark:border-amber-900/40">
                              <Palmtree className="w-3 h-3" />
                              <span>请假自动跳过</span>
                            </span>
                          )}
                          {rem.skipOnRest !== false && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 font-medium border border-teal-200/60 dark:border-teal-900/40">
                              <Coffee className="w-3 h-3" />
                              <span>轮休自动跳过</span>
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Actions */}
                <div className="flex items-center justify-end pt-2.5 border-t border-[#eee8df]/80 dark:border-slate-800/80 text-xs">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingReminder(rem);
                        setIsModalOpen(true);
                      }}
                      className="px-2 py-1 text-slate-500 hover:text-[#5c67f2] dark:hover:text-indigo-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>编辑</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReminder(rem.id)}
                      className="px-2 py-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>删除</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Component */}
      <ReminderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={onSaveReminder}
        initialReminder={editingReminder}
        habits={habits}
        challenges={challenges}
      />
    </div>
  );
};
