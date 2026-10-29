import React, { useState, useEffect } from 'react';
import {
  Bell,
  Clock,
  Calendar,
  Sparkles,
  Send,
  ShieldCheck,
  Coffee,
  Palmtree,
  Target,
  ClipboardList,
  Flame,
} from 'lucide-react';
import { Reminder, ReminderRepeatType, Habit, Challenge } from '../types';
import { CustomSelect, SelectOption } from './CustomSelect';
import {
  ModalShell,
  Field,
  formClass,
  bodyClass,
  footerClass,
  inputClass,
  inputBaseClass,
  textareaClass,
  sectionBoxClass,
  hintTextClass,
  primaryBtnClass,
  ghostBtnClass,
} from './FormKit';

interface ReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (reminder: Reminder) => void;
  initialReminder?: Reminder | null;
  habits?: Habit[];
  challenges?: Challenge[];
}

export const ReminderModal: React.FC<ReminderModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialReminder,
  habits = [],
  challenges = [],
}) => {
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('08:00');
  const [repeatType, setRepeatType] = useState<ReminderRepeatType>('daily');
  const [repeatDays, setRepeatDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [monthlyDays, setMonthlyDays] = useState<number[]>([1]);
  const [associatedHabitId, setAssociatedHabitId] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [skipOnLeave, setSkipOnLeave] = useState<boolean>(true);
  const [skipOnRest, setSkipOnRest] = useState<boolean>(true);

  useEffect(() => {
    if (initialReminder) {
      setTitle(initialReminder.title);
      setTime(initialReminder.time || '08:00');
      setRepeatType(initialReminder.repeatType || 'daily');
      setRepeatDays(initialReminder.repeatDays || [1, 2, 3, 4, 5, 6, 7]);
      setMonthlyDays(initialReminder.monthlyDays && initialReminder.monthlyDays.length > 0 ? initialReminder.monthlyDays : [1]);
      setAssociatedHabitId(initialReminder.associatedHabitId || '');
      setNotes(initialReminder.notes || '');
      setSkipOnLeave(initialReminder.skipOnLeave !== false);
      setSkipOnRest(initialReminder.skipOnRest !== false);
    } else {
      setTitle('');
      setTime('08:00');
      setRepeatType('daily');
      setRepeatDays([1, 2, 3, 4, 5, 6, 7]);
      setMonthlyDays([1]);
      setAssociatedHabitId('');
      setNotes('');
      setSkipOnLeave(true);
      setSkipOnRest(true);
    }
  }, [initialReminder, isOpen]);

  if (!isOpen) return null;

  const handleWeekdayToggle = (day: number) => {
    if (repeatDays.includes(day)) {
      if (repeatDays.length > 1) {
        setRepeatDays(repeatDays.filter((d) => d !== day));
      }
    } else {
      setRepeatDays([...repeatDays, day].sort((a, b) => a - b));
    }
  };

  const handleMonthlyDayToggle = (day: number) => {
    if (monthlyDays.includes(day)) {
      if (monthlyDays.length > 1) {
        setMonthlyDays(monthlyDays.filter((d) => d !== day));
      }
    } else {
      setMonthlyDays([...monthlyDays, day].sort((a, b) => a - b));
    }
  };

  const handleHabitSelect = (selectedId: string) => {
    setAssociatedHabitId(selectedId);
    if (selectedId && !title) {
      const selectedHabit = habits.find((h) => h.id === selectedId);
      if (selectedHabit) {
        setTitle(`${selectedHabit.title} 提醒`);
        if (!notes) {
          setNotes(`该开始「${selectedHabit.title}」了，保持自律，专注达成目标！`);
        }
        return;
      }
      const selectedChallenge = challenges.find((c) => c.id === selectedId);
      if (selectedChallenge) {
        setTitle(`${selectedChallenge.title} 攻坚提醒`);
        if (!notes) {
          setNotes(`该开始极限挑战「${selectedChallenge.title}」了，专注攻坚，不轻言放弃！`);
        }
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const habitObj = habits.find((h) => h.id === associatedHabitId);
    const challengeObj = challenges.find((c) => c.id === associatedHabitId);
    const associatedTitle = habitObj ? habitObj.title : (challengeObj ? challengeObj.title : undefined);
    const category = habitObj ? habitObj.category : (challengeObj ? challengeObj.category : 'general');

    const newReminder: Reminder = {
      id: initialReminder?.id || `reminder-${Date.now()}`,
      title: title.trim(),
      time,
      enabled: initialReminder ? initialReminder.enabled : true,
      repeatType,
      repeatDays: repeatType === 'weekly' ? repeatDays : undefined,
      monthlyDays: repeatType === 'monthly' ? monthlyDays : undefined,
      associatedHabitId: associatedHabitId || undefined,
      associatedHabitTitle: associatedTitle,
      category,
      notes: notes.trim() || undefined,
      skipOnLeave: associatedHabitId ? skipOnLeave : false,
      skipOnRest: associatedHabitId ? skipOnRest : false,
      soundEnabled: true,
      createdAt: initialReminder?.createdAt || new Date().toISOString(),
      lastTriggeredAt: initialReminder?.lastTriggeredAt,
    };

    onSave(newReminder);
    onClose();
  };

  const weekDayNames = [
    { day: 1, label: '一' },
    { day: 2, label: '二' },
    { day: 3, label: '三' },
    { day: 4, label: '四' },
    { day: 5, label: '五' },
    { day: 6, label: '六' },
    { day: 7, label: '日' },
  ];

  const quickTimes = [
    { time: '07:30', label: '晨起' },
    { time: '12:00', label: '午间' },
    { time: '18:00', label: '傍晚' },
    { time: '21:30', label: '晚间' },
  ];

  const selectedHabit = habits.find((h) => h.id === associatedHabitId);
  const selectedChallenge = challenges.find((c) => c.id === associatedHabitId);
  const selectedTitle = selectedHabit?.title || selectedChallenge?.title || '任务';
  const isSelectedChallenge = Boolean(selectedChallenge);

  const habitSelectOptions: SelectOption[] = [
    {
      value: '',
      label: '独立提醒 (不绑定任务)',
      icon: Bell,
      iconColor: 'text-slate-400',
      description: '独立按时间推送，不进行任务状态联动',
    },
    {
      value: 'all_unfinished',
      label: '【今日未完成习惯与挑战汇总】',
      icon: ClipboardList,
      iconColor: 'text-[#5c67f2]',
      description: '触发时自动扫描并发送今日未打卡的全部习惯与极限挑战列表',
    },
    ...habits.map((h) => ({
      value: h.id,
      label: h.title,
      icon: Target,
      iconColor: 'text-indigo-500',
      description: `日常习惯 • 目标: ${h.targetCount || 1}${h.unit || '次'}`,
    })),
    ...challenges
      .filter((c) => c.status === 'in_progress')
      .map((c) => ({
        value: c.id,
        label: `[挑战] ${c.title}`,
        icon: Flame,
        iconColor: 'text-amber-500',
        description: `极限挑战 • 持续${c.durationDays}天 • 目标: ${c.targetCount || 1}${c.unit || '次'}`,
      })),
  ];

  const segmentBase =
    'h-9 rounded-[10px] border text-[12.5px] font-semibold transition-all cursor-pointer';

  return (
    <ModalShell
      icon={Bell}
      title={initialReminder ? '编辑定时提醒' : '创建新提醒'}
      subtitle="配置定时提醒规则与个性化通知寄语"
      onClose={onClose}
      maxWidth="max-w-[640px]"
    >
      <form onSubmit={handleSubmit} className={formClass}>
        <div className={bodyClass}>
          {/* Title */}
          <Field label="提醒名称" required>
            <input
              type="text"
              required
              placeholder="例如：早读提醒、喝水、深度专注复盘..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </Field>

          {/* Time */}
          <Field label="触发时间" hint="24 小时制，可点击右侧预设快速设定">
            <div className="flex items-center gap-2">
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={`${inputBaseClass} w-[122px] shrink-0 font-mono font-bold`}
              />
              <div className="flex items-center gap-1.5 flex-1 overflow-x-auto no-scrollbar">
                {quickTimes.map((qt) => {
                  const active = time === qt.time;
                  return (
                    <button
                      key={qt.time}
                      type="button"
                      onClick={() => setTime(qt.time)}
                      className={`h-8 px-2.5 rounded-[8px] border text-[11.5px] font-semibold transition-all shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#eef0ff] dark:bg-[#1e2440] text-[#5c67f2] dark:text-[#8b93ff] border-[#c9cdff] dark:border-[#343c72]'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300'
                      }`}
                    >
                      {qt.label} {qt.time}
                    </button>
                  );
                })}
              </div>
            </div>
          </Field>

          {/* Repeat */}
          <Field label="重复频次">
            <div className="grid grid-cols-4 gap-2">
              {[
                { type: 'daily' as ReminderRepeatType, label: '每天' },
                { type: 'monthly' as ReminderRepeatType, label: '每月指定日' },
                { type: 'weekly' as ReminderRepeatType, label: '每周指定' },
                { type: 'once' as ReminderRepeatType, label: '仅一次' },
              ].map((item) => {
                const active = repeatType === item.type;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => setRepeatType(item.type)}
                    className={`${segmentBase} ${
                      active
                        ? 'bg-[#eef0ff] dark:bg-[#1e2440] text-[#5c67f2] dark:text-[#8b93ff] border-[#c9cdff] dark:border-[#343c72]'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {repeatType === 'monthly' && (
              <div className={`${sectionBoxClass} mt-2 space-y-2 animate-in fade-in duration-150`}>
                <span className="block text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                  选择每月的具体提醒日（至少选 1 天）
                </span>
                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((dayNum) => {
                    const isSelected = monthlyDays.includes(dayNum);
                    return (
                      <button
                        type="button"
                        key={dayNum}
                        onClick={() => handleMonthlyDayToggle(dayNum)}
                        className={`h-7 rounded-[7px] text-center font-semibold text-[11.5px] transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#eef0ff] dark:bg-[#1e2440] text-[#5c67f2] dark:text-[#8b93ff] border border-[#c9cdff] dark:border-[#343c72]'
                            : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {dayNum}日
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {repeatType === 'weekly' && (
              <div className={`${sectionBoxClass} mt-2 space-y-2 animate-in fade-in duration-150`}>
                <span className="block text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                  选择每星期的具体提醒日
                </span>
                <div className="grid grid-cols-7 gap-1.5">
                  {weekDayNames.map((w) => {
                    const isSelected = repeatDays.includes(w.day);
                    return (
                      <button
                        key={w.day}
                        type="button"
                        onClick={() => handleWeekdayToggle(w.day)}
                        className={`h-8 rounded-[8px] font-bold text-[12px] transition-all cursor-pointer flex items-center justify-center ${
                          isSelected
                            ? 'bg-[#eef0ff] dark:bg-[#1e2440] text-[#5c67f2] dark:text-[#8b93ff] border border-[#c9cdff] dark:border-[#343c72]'
                            : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </Field>

          {/* Associated Habit */}
          <Field
            label="关联已有习惯"
            action={<span className={hintTextClass}>可选 · 支持智能休假跳过</span>}
          >
            <CustomSelect
              value={associatedHabitId}
              onChange={handleHabitSelect}
              options={habitSelectOptions}
              placeholder="选择关联的习惯或提醒模式"
            />

            {associatedHabitId === 'all_unfinished' ? (
              <div className={`${sectionBoxClass} mt-2 space-y-1.5 animate-in fade-in`}>
                <div className="text-[11.5px] font-semibold text-[#5c67f2] dark:text-[#8b93ff] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>智能未完成清单模式</span>
                </div>
                <p className="text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                  到达设定时间时，系统将自动扫描并推送今日尚未完成打卡的习惯与极限挑战清单。若全部已打卡完成，则自动免打扰静音。
                </p>
              </div>
            ) : associatedHabitId ? (
              <div className={`${sectionBoxClass} mt-2 space-y-2 animate-in fade-in`}>
                <div className="text-[11.5px] font-semibold text-[#5c67f2] dark:text-[#8b93ff] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>与「{selectedTitle}」的智能联动静音规则</span>
                </div>

                {isSelectedChallenge ? (
                  <p className="text-[11.5px] leading-relaxed text-slate-500 dark:text-slate-400">
                    极限挑战攻坚模式：今日一旦完成打卡即刻自动静音免打扰；未打卡时将准时推送提醒，保持坚定自律。
                  </p>
                ) : (
                  <>
                    <label className="flex items-center gap-2 text-[12px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={skipOnLeave}
                        onChange={(e) => setSkipOnLeave(e.target.checked)}
                        className="rounded-[4px] text-[#5c67f2] focus:ring-[#5c67f2] w-3.5 h-3.5"
                      />
                      <Palmtree className="w-3.5 h-3.5 text-amber-600" />
                      <span>习惯请假时静音（当天自动跳过提醒推送）</span>
                    </label>

                    <label className="flex items-center gap-2 text-[12px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={skipOnRest}
                        onChange={(e) => setSkipOnRest(e.target.checked)}
                        className="rounded-[4px] text-[#5c67f2] focus:ring-[#5c67f2] w-3.5 h-3.5"
                      />
                      <Coffee className="w-3.5 h-3.5 text-teal-600" />
                      <span>习惯轮休/休息日时静音（非执行日跳过提醒）</span>
                    </label>
                  </>
                )}
              </div>
            ) : null}
          </Field>

          {/* Notes */}
          <Field label="提醒寄语 / 备注内容" action={<span className={hintTextClass}>触发时发送的正文</span>}>
            <textarea
              rows={3}
              placeholder="输入触发提醒时发送给手机/设备的通知内容，例如：该去背单词了，保持节奏！"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={textareaClass}
            />
          </Field>
        </div>

        {/* Footer */}
        <div className={footerClass}>
          <button type="button" onClick={onClose} className={ghostBtnClass}>
            取消
          </button>
          <button type="submit" className={primaryBtnClass}>
            <Sparkles className="w-3.5 h-3.5" />
            <span>{initialReminder ? '保存修改' : '创建提醒'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
