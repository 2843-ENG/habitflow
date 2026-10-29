/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Plus,
  Trash2,
  Check,
  Calendar,
  Clock,
  Tag,
  Flame,
  Target,
  Image as ImageIcon,
  Upload,
  Link as LinkIcon,
  RotateCcw,
} from 'lucide-react';
import { Habit, CategoryItem, FrequencyType, UrgencyLevel, HabitMilestone } from '../types';
import { URGENCY_CONFIG, getTodayDateString } from '../storage';
import { uploadImageToR2, deleteImageFromR2 } from '../services/cloudflareD1';
import { AVAILABLE_HABIT_ICONS, IconRenderer } from './IconRenderer';
import { CustomSelect, SelectOption } from './CustomSelect';
import { ImagePositionControl } from './ImagePositionControl';
import {
  ModalShell,
  Field,
  ToggleSwitch,
  formClass,
  bodyClass,
  footerClass,
  labelClass,
  inputClass,
  monoInputClass,
  textareaClass,
  sectionBoxClass,
  hintTextClass,
  primaryBtnClass,
  ghostBtnClass,
  softBtnClass,
  linkBtnClass,
  badgeClass,
} from './FormKit';

interface HabitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (habitData: Partial<Habit>) => void;
  initialHabit?: Habit | null;
  categories: CategoryItem[];
  habits?: Habit[];
  onAddCategory: (name: string) => CategoryItem;
  onDeleteCategory: (categoryId: string) => void;
  onUpdateCategory?: (categoryId: string, newName: string) => void;
  onResetCategories?: () => void;
  onDelete?: (habitId: string) => void;
  isR2Available?: boolean;
  workerUrl?: string;
}

const WEEKDAY_NAMES = [
  { day: 1, label: '周一' },
  { day: 2, label: '周二' },
  { day: 3, label: '周三' },
  { day: 4, label: '周四' },
  { day: 5, label: '周五' },
  { day: 6, label: '周六' },
  { day: 7, label: '周日' },
];

export const HabitModal: React.FC<HabitModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialHabit,
  categories,
  habits = [],
  onAddCategory,
  onDeleteCategory,
  onUpdateCategory,
  onResetCategories,
  onDelete,
  isR2Available = false,
  workerUrl,
}) => {
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(getTodayDateString());
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('wellness');
  const [urgency, setUrgency] = useState<UrgencyLevel>('medium');
  const [icon, setIcon] = useState('Droplets');
  const [targetCount, setTargetCount] = useState<number | ''>(1);
  const [unit, setUnit] = useState('次');
  const [rewardPoints, setRewardPoints] = useState<number | ''>(10);
  const [enableStreakBonus, setEnableStreakBonus] = useState<boolean>(true);
  const [colorTone] = useState<'sage' | 'amber' | 'stone' | 'terracotta'>('sage');

  // Frequency & Date Scheduling State
  const [frequency, setFrequency] = useState<FrequencyType>('daily');
  const [weeklyDays, setWeeklyDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [monthlyDays, setMonthlyDays] = useState<number[]>([1, 15]);
  const [intervalActiveDays, setIntervalActiveDays] = useState<number | ''>(3);
  const [intervalRestDays, setIntervalRestDays] = useState<number | ''>(1);

  // Background Image State
  const [backgroundImage, setBackgroundImage] = useState<string>('');
  const [customBgInput, setCustomBgInput] = useState<string>('');
  const [bgPositionX, setBgPositionX] = useState<number>(50);
  const [bgPositionY, setBgPositionY] = useState<number>(50);
  const [bgFit, setBgFit] = useState<'cover' | 'contain' | 'fill' | 'tile'>('cover');
  const [bgScale, setBgScale] = useState<number>(100);

  // R2 Upload Status State
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Inline Category Creator State
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  useEffect(() => {
    if (initialHabit) {
      setTitle(initialHabit.title);
      setStartDate(initialHabit.startDate || initialHabit.createdAt?.slice(0, 10) || getTodayDateString());
      setDescription(initialHabit.description || '');
      setCategory(initialHabit.category || (categories[0]?.id ?? 'wellness'));
      setUrgency(initialHabit.urgency || 'medium');
      setIcon(initialHabit.icon || 'Droplets');
      setTargetCount(initialHabit.targetCount || 1);
      setUnit(initialHabit.unit || '次');
      setRewardPoints(initialHabit.rewardPoints || 10);
      setEnableStreakBonus(initialHabit.enableStreakBonus !== undefined ? initialHabit.enableStreakBonus : true);
      setFrequency(initialHabit.frequency || 'daily');
      setWeeklyDays(initialHabit.weeklyDays && initialHabit.weeklyDays.length > 0 ? initialHabit.weeklyDays : [1, 2, 3, 4, 5]);
      setMonthlyDays(initialHabit.monthlyDays && initialHabit.monthlyDays.length > 0 ? initialHabit.monthlyDays : [1, 15]);
      setIntervalActiveDays(initialHabit.intervalActiveDays || 3);
      setIntervalRestDays(initialHabit.intervalRestDays || 1);
      setBackgroundImage(initialHabit.backgroundImage || '');
      setCustomBgInput(initialHabit.backgroundImage || '');
      setBgPositionX(initialHabit.bgPositionX ?? 50);
      setBgPositionY(initialHabit.bgPositionY ?? 50);
      setBgFit(initialHabit.bgFit || 'cover');
      setBgScale(initialHabit.bgScale ?? 100);
    } else {
      setTitle('');
      setStartDate(getTodayDateString());
      setDescription('');
      setCategory(categories[0]?.id ?? 'wellness');
      setUrgency('medium');
      setIcon('Droplets');
      setTargetCount(1);
      setUnit('次');
      setRewardPoints(10);
      setEnableStreakBonus(true);
      setFrequency('daily');
      setWeeklyDays([1, 2, 3, 4, 5]);
      setMonthlyDays([1, 15]);
      setIntervalActiveDays(3);
      setIntervalRestDays(1);
      setBackgroundImage('');
      setCustomBgInput('');
      setBgPositionX(50);
      setBgPositionY(50);
      setBgFit('cover');
      setBgScale(100);
    }
    setIsAddingCategory(false);
    setNewCategoryName('');
  }, [initialHabit, isOpen, categories]);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('选择的图片文件需小于 10MB');
      return;
    }

    if (isR2Available) {
      setIsUploading(true);
      setUploadError(null);
      try {
        const res = await uploadImageToR2(file, initialHabit?.id, workerUrl);
        if (res.success && res.url) {
          if (backgroundImage && backgroundImage.includes('/api/r2/') && backgroundImage !== res.url) {
            deleteImageFromR2(backgroundImage, workerUrl);
          }
          setBackgroundImage(res.url);
          setCustomBgInput(res.url);
        } else {
          setUploadError(res.message || '上传至 R2 存储桶失败');
        }
      } catch (err: any) {
        setUploadError(err.message || '上传异常');
      } finally {
        setIsUploading(false);
        e.target.value = '';
      }
    }
  };

  const handleApplyCustomUrl = () => {
    const trimmed = customBgInput.trim();
    if (trimmed) {
      setBackgroundImage(trimmed);
    }
  };

  const handleClearBackgroundImage = () => {
    if (backgroundImage && backgroundImage.includes('/api/r2/')) {
      deleteImageFromR2(backgroundImage, workerUrl);
    }
    setBackgroundImage('');
    setCustomBgInput('');
  };

  const toggleWeekday = (day: number) => {
    setWeeklyDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== day);
      } else {
        return [...prev, day].sort((a, b) => a - b);
      }
    });
  };

  const toggleMonthlyDay = (day: number) => {
    setMonthlyDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== day);
      } else {
        return [...prev, day].sort((a, b) => a - b);
      }
    });
  };

  const handleConfirmAddCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    const created = onAddCategory(trimmed);
    setCategory(created.id);
    setNewCategoryName('');
    setIsAddingCategory(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onSave({
      ...(initialHabit ? { id: initialHabit.id } : {}),
      title: title.trim(),
      startDate: startDate || getTodayDateString(),
      description: description.trim(),
      category,
      urgency,
      icon,
      targetCount: Number(targetCount) || 1,
      unit: unit.trim() || '次',
      rewardPoints: Number(rewardPoints) || 10,
      enableStreakBonus,
      colorTone,
      frequency,
      weeklyDays: frequency === 'weekly_days' ? weeklyDays : undefined,
      monthlyDays: frequency === 'monthly_days' ? monthlyDays : undefined,
      intervalActiveDays: frequency === 'interval_cycle' ? Math.max(1, Number(intervalActiveDays) || 3) : undefined,
      intervalRestDays: frequency === 'interval_cycle' ? Math.max(1, Number(intervalRestDays) || 1) : undefined,
      backgroundImage: backgroundImage.trim() || undefined,
      bgPositionX,
      bgPositionY,
      bgFit,
      bgScale,
    });
    onClose();
  };

  // 1. Category Options for Select
  const categoryOptions: SelectOption<string>[] = categories.map((cat) => ({
    value: cat.id,
    label: cat.name,
    icon: Tag,
    iconColor: 'text-[#5c67f2] dark:text-[#818cf8]',
    canDelete: categories.length > 1,
  }));

  const handleDeleteCategoryFromSelect = (catId: string) => {
    onDeleteCategory(catId);
    if (category === catId) {
      const remaining = categories.filter((c) => c.id !== catId);
      if (remaining.length > 0) {
        setCategory(remaining[0].id);
      }
    }
  };

  // 2. Frequency Options for Select
  const frequencyOptions: SelectOption<FrequencyType>[] = [
    {
      value: 'daily',
      label: '每天执行',
      description: '每日打卡，养成持久习惯',
      icon: Calendar,
      iconColor: 'text-[#5c67f2]',
    },
    {
      value: 'weekly_days',
      label: '每周指定日',
      description: '按周设定固定执行日（如工作日或周末）',
      icon: Calendar,
      iconColor: 'text-indigo-500',
    },
    {
      value: 'monthly_days',
      label: '每月指定日',
      description: '按月固定日期打卡（如1号、15号）',
      icon: Calendar,
      iconColor: 'text-amber-500',
    },
    {
      value: 'interval_cycle',
      label: '间隔轮休',
      description: '打卡 N 天后休息 M 天，规律循环',
      icon: RotateCcw,
      iconColor: 'text-emerald-500',
    },
  ];

  // 3. Urgency Options for Select
  const urgencyOptions: SelectOption<UrgencyLevel>[] = [
    {
      value: 'critical',
      label: '紧急 · 必办',
      badge: '',
      description: '核心自律支柱，每日不可遗漏',
      iconColor: 'text-rose-500',
    },
    {
      value: 'high',
      label: '重要 · 优先',
      badge: '',
      description: '关键成长项目，优先完成',
      iconColor: 'text-amber-500',
    },
    {
      value: 'medium',
      label: '常规 · 稳步',
      badge: '',
      description: '日常习惯，循序渐进培养',
      iconColor: 'text-emerald-500',
    },
    {
      value: 'low',
      label: '随性 · 弹性',
      badge: '',
      description: '兴趣探索与弹性体验',
      iconColor: 'text-slate-400',
    },
  ];

  // 4. Icon Options for Select
  const iconOptions: SelectOption<string>[] = AVAILABLE_HABIT_ICONS.map((item) => ({
    value: item.name,
    label: item.label,
    icon: () => <IconRenderer name={item.name} className="w-4 h-4" />,
  }));

  const chipBase =
    'h-8 rounded-[8px] text-[12px] font-semibold transition-all cursor-pointer flex items-center justify-center';

  return (
    <ModalShell
      icon={Sparkles}
      title={initialHabit ? '编辑习惯' : '新建习惯'}
      subtitle="设置自律目标、执行周期与打卡奖励"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className={formClass}>
        <div className={bodyClass}>
          {/* Title & Start Date */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="习惯名称" required className="sm:col-span-2">
              <input
                type="text"
                required
                placeholder="例如：晨跑3公里、阅读20分钟、专注写作"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="起步日期">
              <input
                type="date"
                min={new Date().toLocaleDateString('en-CA')}
                value={startDate < new Date().toLocaleDateString('en-CA') ? new Date().toLocaleDateString('en-CA') : startDate}
                onChange={(e) => {
                  const todayStr = new Date().toLocaleDateString('en-CA');
                  const val = e.target.value;
                  if (val && val < todayStr) {
                    setStartDate(todayStr);
                  } else {
                    setStartDate(val);
                  }
                }}
                className={inputClass}
              />
            </Field>
          </div>

          {/* Category & Urgency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label="所属分类"
              action={
                !isAddingCategory && (
                  <button
                    type="button"
                    onClick={() => setIsAddingCategory(true)}
                    className={linkBtnClass}
                  >
                    <Plus className="w-3 h-3" />
                    <span>新建分类</span>
                  </button>
                )
              }
            >
              {isAddingCategory ? (
                <div className="flex items-center gap-1.5 w-full">
                  <input
                    type="text"
                    autoFocus
                    placeholder="分类名(如: 财务理财)"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleConfirmAddCategory();
                      }
                      if (e.key === 'Escape') {
                        setIsAddingCategory(false);
                        setNewCategoryName('');
                      }
                    }}
                    className={`${inputClass} border-[#5c67f2] bg-white`}
                  />
                  <button
                    type="button"
                    onClick={handleConfirmAddCategory}
                    className="h-[38px] px-3 rounded-[10px] bg-[#5c67f2] hover:bg-[#4c56e0] text-white font-semibold text-[12px] transition-colors shrink-0 cursor-pointer flex items-center gap-1"
                    title="确定添加"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>确定</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCategory(false);
                      setNewCategoryName('');
                    }}
                    className="h-[38px] w-[38px] rounded-[10px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors shrink-0 cursor-pointer flex items-center justify-center"
                    title="取消"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <CustomSelect
                  value={category}
                  onChange={(val) => setCategory(val)}
                  options={categoryOptions}
                  placeholder="选择所属分类"
                  align="left"
                  onDeleteOption={handleDeleteCategoryFromSelect}
                  deleteTooltip="删除分类"
                />
              )}
            </Field>

            <Field
              label="优先级与紧急度"
              action={
                <span className={`${badgeClass} border ${URGENCY_CONFIG[urgency].badgeClass}`}>
                  {URGENCY_CONFIG[urgency].shortLabel}
                </span>
              }
            >
              <CustomSelect
                value={urgency}
                onChange={(val) => setUrgency(val)}
                options={urgencyOptions}
                placeholder="选择优先级"
                align="left"
              />
            </Field>
          </div>

          {/* Icon & Frequency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="习惯代表图标">
              <CustomSelect
                value={icon}
                onChange={(val) => setIcon(val)}
                options={iconOptions}
                placeholder="选择习惯代表图标"
                align="left"
              />
            </Field>

            <Field label="执行频率与排期">
              <CustomSelect
                value={frequency}
                onChange={(val) => setFrequency(val)}
                options={frequencyOptions}
                placeholder="选择执行频率"
                align="left"
              />
            </Field>
          </div>

          {/* Frequency sub-configuration */}
          {frequency === 'weekly_days' && (
            <div className={`${sectionBoxClass} space-y-2 animate-in fade-in duration-150`}>
              <span className="block text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                每周执行日（至少选择 1 天）
              </span>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_NAMES.map((item) => {
                  const isSelected = weeklyDays.includes(item.day);
                  return (
                    <button
                      type="button"
                      key={item.day}
                      onClick={() => toggleWeekday(item.day)}
                      className={`${chipBase} ${
                        isSelected
                          ? 'bg-[#eef0ff] dark:bg-[#1e2440] text-[#5c67f2] dark:text-[#8b93ff] border border-[#c9cdff] dark:border-[#343c72]'
                          : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {frequency === 'monthly_days' && (
            <div className={`${sectionBoxClass} space-y-2 animate-in fade-in duration-150`}>
              <span className="block text-[11.5px] font-semibold text-slate-500 dark:text-slate-400">
                每月执行日（已选：{monthlyDays.map((d) => `${d}日`).join('、')}）
              </span>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: 31 }, (_, i) => i + 1).map((dayNum) => {
                  const isSelected = monthlyDays.includes(dayNum);
                  return (
                    <button
                      type="button"
                      key={dayNum}
                      onClick={() => toggleMonthlyDay(dayNum)}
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

          {frequency === 'interval_cycle' && (
            <div className={`${sectionBoxClass} animate-in fade-in duration-150`}>
              <div className="grid grid-cols-2 gap-4">
                <Field label="连续打卡天数" className="mb-0">
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={intervalActiveDays}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const val = e.target.value;
                        setIntervalActiveDays(val === '' ? '' : parseInt(val, 10));
                      }}
                      onBlur={() => {
                        if (intervalActiveDays === '' || Number(intervalActiveDays) < 1) {
                          setIntervalActiveDays(3);
                        }
                      }}
                      className={`${monoInputClass} bg-white pr-8`}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-slate-400 pointer-events-none">
                      天
                    </span>
                  </div>
                </Field>

                <Field label="轮休休息天数" className="mb-0">
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      max="90"
                      value={intervalRestDays}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const val = e.target.value;
                        setIntervalRestDays(val === '' ? '' : parseInt(val, 10));
                      }}
                      onBlur={() => {
                        if (intervalRestDays === '' || Number(intervalRestDays) < 1) {
                          setIntervalRestDays(1);
                        }
                      }}
                      className={`${monoInputClass} bg-white pr-8`}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-slate-400 pointer-events-none">
                      天
                    </span>
                  </div>
                </Field>
              </div>
            </div>
          )}

          {/* Target count, Unit, Reward Points */}
          <div className="grid grid-cols-3 gap-4">
            <Field label="每次目标">
              <input
                type="number"
                min="1"
                value={targetCount}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const val = e.target.value;
                  setTargetCount(val === '' ? '' : parseInt(val, 10));
                }}
                onBlur={() => {
                  if (targetCount === '' || Number(targetCount) < 1) {
                    setTargetCount(1);
                  }
                }}
                className={monoInputClass}
              />
            </Field>

            <Field label="计量单位">
              <input
                type="text"
                placeholder="例如：次、页、分钟"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className={inputClass}
              />
            </Field>

            <Field label="打卡奖励积分">
              <input
                type="number"
                min="0"
                value={rewardPoints}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const val = e.target.value;
                  setRewardPoints(val === '' ? '' : parseInt(val, 10));
                }}
                onBlur={() => {
                  if (rewardPoints === '' || Number(rewardPoints) < 0) {
                    setRewardPoints(10);
                  }
                }}
                className={monoInputClass}
              />
            </Field>
          </div>

          {/* Streak Bonus Toggle */}
          <div className="rounded-[12px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/30 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#5c67f2] dark:text-[#8b93ff]" />
              <span className="text-[12.5px] font-semibold text-slate-700 dark:text-slate-300">
                开启连续签到积分加成
              </span>
            </div>
            <ToggleSwitch checked={enableStreakBonus} onChange={setEnableStreakBonus} />
          </div>

          {/* Description */}
          <Field label="习惯细节与提示" action={<span className={hintTextClass}>可选</span>}>
            <textarea
              rows={2}
              placeholder="记录执行要点或触发条件（例如：起床后立即换好跑鞋）"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={textareaClass}
            />
          </Field>

          {/* Background Wallpaper */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2 min-h-[18px]">
              <label className={labelClass}>
                习惯卡片专属背景图
                <span className="ml-1 text-slate-400 font-normal">(可选)</span>
              </label>
              {backgroundImage && (
                <button
                  type="button"
                  onClick={handleClearBackgroundImage}
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-rose-500 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>清除背景</span>
                </button>
              )}
            </div>

            {backgroundImage && (
              <div className="mb-2">
                <ImagePositionControl
                  imageUrl={backgroundImage}
                  values={{
                    positionX: bgPositionX,
                    positionY: bgPositionY,
                    fitMode: bgFit,
                    scale: bgScale,
                  }}
                  onChange={(val) => {
                    setBgPositionX(val.positionX);
                    setBgPositionY(val.positionY);
                    setBgFit(val.fitMode);
                    setBgScale(val.scale);
                  }}
                  title="调整习惯卡片背景显示位置与画面裁切"
                  compact
                />
              </div>
            )}

            <div className="rounded-[12px] border border-dashed border-slate-200 dark:border-slate-700 bg-[#fbfbfd] dark:bg-slate-800/30 px-2.5 py-2.5 flex items-center gap-2">
              {isR2Available && (
                <label
                  className={`${softBtnClass} shrink-0 border-transparent bg-white dark:bg-slate-800 ${
                    isUploading ? 'opacity-60 pointer-events-none' : ''
                  }`}
                >
                  {isUploading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-[#5c67f2] border-t-transparent rounded-full animate-spin" />
                      <span>上传中…</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-3.5 h-3.5 text-[#5c67f2]" />
                      <span>上传图片到 R2</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        disabled={isUploading}
                        className="hidden"
                      />
                    </>
                  )}
                </label>
              )}

              <input
                type="url"
                placeholder="或粘贴网络图片 URL"
                value={customBgInput}
                onChange={(e) => setCustomBgInput(e.target.value)}
                className="flex-1 min-w-0 h-8 px-2.5 rounded-[8px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[12.5px] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 outline-none transition-colors focus:border-[#5c67f2]"
              />
              <button
                type="button"
                onClick={handleApplyCustomUrl}
                className="h-8 px-3.5 rounded-[8px] bg-[#5c67f2] hover:bg-[#4c56e0] text-white text-[12px] font-semibold shrink-0 cursor-pointer transition-colors"
              >
                应用
              </button>
            </div>

            {uploadError && <p className="mt-1.5 text-[11px] text-rose-500 font-medium">{uploadError}</p>}
          </div>
        </div>

        {/* Footer */}
        <div className={footerClass}>
          <button type="button" onClick={onClose} className={ghostBtnClass}>
            取消
          </button>
          <button type="submit" className={primaryBtnClass}>
            {initialHabit ? '保存修改' : '创建习惯'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
