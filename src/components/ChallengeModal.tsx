/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Flame,
  Zap,
  Award,
  ShieldAlert,
  Calendar,
  Sparkles,
  Coins,
  Trophy,
  Image as ImageIcon,
  Upload,
  Trash2,
  ChevronDown,
  ChevronUp,
  Tag,
  Footprints,
  BookOpen,
  Droplets,
  Compass,
  Moon,
  Target,
  Heart,
  Activity,
  Coffee,
  Mountain,
} from 'lucide-react';
import { Challenge, CategoryItem } from '../types';
import { CHALLENGE_DURATION_PRESETS, DEFAULT_CATEGORIES, getTodayDateString } from '../storage';
import { IconRenderer } from './IconRenderer';
import { CustomSelect, SelectOption } from './CustomSelect';
import { ImagePositionControl } from './ImagePositionControl';
import {
  ModalShell,
  Field,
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
  badgeClass,
} from './FormKit';

interface ChallengeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (challengeData: Partial<Challenge>) => void;
  initialChallenge?: Challenge | null;
  categories?: CategoryItem[];
  onAddCategory?: (name: string) => CategoryItem;
  onDeleteCategory?: (categoryId: string) => void;
  onUpdateCategory?: (categoryId: string, newName: string) => void;
  onResetCategories?: () => void;
}

const CHALLENGE_ICON_OPTIONS: SelectOption<string>[] = [
  { value: 'Flame', label: '燃力烈焰', icon: () => <Flame className="w-4 h-4 text-amber-500 fill-amber-500" /> },
  { value: 'Zap', label: '能量闪电', icon: () => <Zap className="w-4 h-4 text-yellow-500 fill-yellow-500" /> },
  { value: 'Trophy', label: '荣耀奖杯', icon: () => <Trophy className="w-4 h-4 text-amber-500" /> },
  { value: 'Target', label: '专注靶心', icon: () => <Target className="w-4 h-4 text-rose-500" /> },
  { value: 'Footprints', label: '足迹漫步', icon: () => <Footprints className="w-4 h-4 text-emerald-500" /> },
  { value: 'BookOpen', label: '书本阅读', icon: () => <BookOpen className="w-4 h-4 text-blue-500" /> },
  { value: 'Droplets', label: '水滴温润', icon: () => <Droplets className="w-4 h-4 text-cyan-500" /> },
  { value: 'Mountain', label: '高山攀登', icon: () => <Mountain className="w-4 h-4 text-stone-500" /> },
  { value: 'Compass', label: '指南罗盘 ', icon: () => <Compass className="w-4 h-4 text-indigo-500" /> },
  { value: 'Moon', label: '静夜沉思', icon: () => <Moon className="w-4 h-4 text-purple-500" /> },
  { value: 'Sparkles', label: '闪亮灵感', icon: () => <Sparkles className="w-4 h-4 text-amber-400" /> },
  { value: 'ShieldAlert', label: '坚韧自律', icon: () => <ShieldAlert className="w-4 h-4 text-[#5c67f2]" /> },
  { value: 'Heart', label: '爱心身心', icon: () => <Heart className="w-4 h-4 text-rose-400" /> },
  { value: 'Activity', label: '活力体能', icon: () => <Activity className="w-4 h-4 text-emerald-600" /> },
  { value: 'Coffee', label: '咖啡自省', icon: () => <Coffee className="w-4 h-4 text-amber-700" /> },
];

export const ChallengeModal: React.FC<ChallengeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialChallenge,
  categories = DEFAULT_CATEGORIES,
  onAddCategory,
  onDeleteCategory,
  onUpdateCategory,
  onResetCategories,
}) => {
  const todayStr = getTodayDateString();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(categories[0]?.id || 'wellness');
  const [icon, setIcon] = useState('Flame');
  const [durationSelectVal, setDurationSelectVal] = useState<string>('21');
  const [customDays, setCustomDays] = useState<number | ''>(21);
  const [targetCount, setTargetCount] = useState<number | ''>(1);
  const [unit, setUnit] = useState('次');
  const [rewardPoints, setRewardPoints] = useState<number | ''>(220);
  const [dailyPoints, setDailyPoints] = useState<number | ''>(15);
  const [startDate, setStartDate] = useState(todayStr);

  // Background Image State
  const [backgroundImage, setBackgroundImage] = useState<string>('');
  const [isBgSectionExpanded, setIsBgSectionExpanded] = useState<boolean>(false);
  const [customBgInput, setCustomBgInput] = useState<string>('');
  const [bgPositionX, setBgPositionX] = useState<number>(50);
  const [bgPositionY, setBgPositionY] = useState<number>(50);
  const [bgFit, setBgFit] = useState<'cover' | 'contain' | 'fill' | 'tile'>('cover');
  const [bgScale, setBgScale] = useState<number>(100);

  useEffect(() => {
    if (initialChallenge) {
      setTitle(initialChallenge.title || '');
      setDescription(initialChallenge.description || '');
      setCategory(initialChallenge.category || (categories[0]?.id || 'wellness'));
      setIcon(initialChallenge.icon || 'Flame');
      const dDays = initialChallenge.durationDays || 21;
      const matchingPreset = CHALLENGE_DURATION_PRESETS.find((p) => p.days === dDays);
      if (matchingPreset) {
        setDurationSelectVal(String(dDays));
      } else {
        setDurationSelectVal('custom');
        setCustomDays(dDays);
      }
      setTargetCount(initialChallenge.targetCount || 1);
      setUnit(initialChallenge.unit || '次');
      setRewardPoints(initialChallenge.rewardPoints || 220);
      setDailyPoints(initialChallenge.dailyPoints || 15);
      setStartDate(initialChallenge.startDate || todayStr);
      setBackgroundImage(initialChallenge.backgroundImage || '');
      setIsBgSectionExpanded(Boolean(initialChallenge.backgroundImage));
      setCustomBgInput(initialChallenge.backgroundImage || '');
      setBgPositionX(initialChallenge.bgPositionX ?? 50);
      setBgPositionY(initialChallenge.bgPositionY ?? 50);
      setBgFit(initialChallenge.bgFit || 'cover');
      setBgScale(initialChallenge.bgScale ?? 100);
    } else {
      setTitle('');
      setDescription('');
      setCategory(categories[0]?.id || 'wellness');
      setIcon('Flame');
      setDurationSelectVal('21');
      setCustomDays(21);
      setTargetCount(1);
      setUnit('次');
      setRewardPoints(220);
      setDailyPoints(15);
      setStartDate(todayStr);
      setBackgroundImage('');
      setIsBgSectionExpanded(false);
      setCustomBgInput('');
      setBgPositionX(50);
      setBgPositionY(50);
      setBgFit('cover');
      setBgScale(100);
    }
  }, [initialChallenge, isOpen, categories, todayStr]);

  if (!isOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('选择的图片文件需小于 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setBackgroundImage(result);
        setCustomBgInput(result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCustomUrl = () => {
    const trimmed = customBgInput.trim();
    if (trimmed) {
      setBackgroundImage(trimmed);
    }
  };

  const handleClearBackgroundImage = () => {
    setBackgroundImage('');
    setCustomBgInput('');
  };

  const isCustom = durationSelectVal === 'custom';
  const effectiveDuration = isCustom ? (Number(customDays) || 21) : (parseInt(durationSelectVal, 10) || 21);

  const startD = new Date(startDate || todayStr);
  const endD = new Date(startD);
  endD.setDate(startD.getDate() + Math.max(1, effectiveDuration) - 1);
  const endDateStr = `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, '0')}-${String(endD.getDate()).padStart(2, '0')}`;

  const handleDurationChange = (val: string) => {
    setDurationSelectVal(val);
    if (val !== 'custom') {
      const days = parseInt(val, 10);
      const preset = CHALLENGE_DURATION_PRESETS.find((p) => p.days === days);
      if (preset) {
        setRewardPoints(preset.recommendedBonus);
        setDailyPoints(preset.dailyPoints);
      }
    } else {
      setRewardPoints((Number(customDays) || 21) * 10);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onSave({
      title: title.trim(),
      description: description.trim(),
      category,
      icon,
      durationDays: Math.max(1, effectiveDuration),
      startDate,
      endDate: endDateStr,
      targetCount: Math.max(1, Number(targetCount) || 1),
      unit: unit.trim() || '次',
      rewardPoints: Math.max(10, Number(rewardPoints) || 10),
      dailyPoints: Math.max(1, Number(dailyPoints) || 15),
      status: initialChallenge?.status || 'in_progress',
      currentStreak: initialChallenge?.currentStreak || 0,
      completedDays: initialChallenge?.completedDays || 0,
      createdAt: initialChallenge?.createdAt || new Date().toISOString(),
      backgroundImage: backgroundImage || undefined,
      bgPositionX,
      bgPositionY,
      bgFit,
      bgScale,
    });

    onClose();
  };

  // Category select options
  const categoryOptions: SelectOption<string>[] = categories.map((c) => ({
    value: c.id,
    label: c.name,
    icon: Tag,
    iconColor: 'text-[#5c67f2]',
    canDelete: categories.length > 1,
  }));

  const handleDeleteCategoryInSelect = (catId: string) => {
    if (onDeleteCategory) {
      onDeleteCategory(catId);
      if (category === catId) {
        const remaining = categories.filter((c) => c.id !== catId);
        if (remaining.length > 0) {
          setCategory(remaining[0].id);
        }
      }
    }
  };

  // Duration select options
  const durationOptions: SelectOption<string>[] = [
    ...CHALLENGE_DURATION_PRESETS.map((p) => ({
      value: String(p.days),
      label: `${p.days} 天 · ${p.title} (+${p.recommendedBonus} 奖池)`,
      badge: p.badge,
      icon: Calendar,
      iconColor: 'text-amber-500',
    })),
    {
      value: 'custom',
      label: '自定义持续天数...',
      badge: '灵活设定',
      icon: Calendar,
      iconColor: 'text-[#5c67f2]',
    },
  ];

  return (
    <ModalShell
      icon={Flame}
      title={initialChallenge ? '编辑极限挑战' : '发起极限自律挑战'}
      subtitle="设定攻坚周期、每日目标与通关奖池"
      onClose={onClose}
      iconClassName="bg-[#fff4e8] dark:bg-[#2a2118] text-amber-500"
    >
      <form onSubmit={handleSubmit} className={formClass}>
        <div className={bodyClass}>
          {/* Discipline Notice */}
          <div className="rounded-[12px] border border-slate-200 dark:border-slate-800 bg-[#fbfbfd] dark:bg-slate-800/30 px-3.5 py-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-700 dark:text-slate-200">
              <ShieldAlert className="w-3.5 h-3.5 text-[#5c67f2]" />
              <span>挑战守则</span>
            </div>
            <div className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-relaxed space-y-0.5">
              <div>· 严禁请假：挑战期间不支持请假</div>
              <div>· 每日攻坚：漏签即直接判定失败并归档</div>
              <div>· 通关奖赏：坚持完全部天数即可收获丰厚奖池</div>
            </div>
          </div>

          {/* Title & Description */}
          <Field label="挑战主题名称" required>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：21天晨跑突围、14天控糖减脂、30天专注早起..."
              className={inputClass}
            />
          </Field>

          <Field label="挑战誓言与描述" action={<span className={hintTextClass}>可选</span>}>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="写下你发起这次挑战的初衷与自我约定..."
              className={textareaClass}
            />
          </Field>

          {/* Date & Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="起步日期">
              <input
                type="date"
                min={todayStr}
                value={startDate < todayStr ? todayStr : startDate}
                onChange={(e) => {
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

            <Field
              label="持续攻坚周期"
              action={
                <span className="text-[11px] font-semibold text-[#5c67f2] dark:text-[#8b93ff] font-mono">
                  {effectiveDuration} 天 · 至 {endDateStr}
                </span>
              }
            >
              <CustomSelect
                value={durationSelectVal}
                onChange={handleDurationChange}
                options={durationOptions}
                placeholder="选择持续天数"
              />
            </Field>
          </div>

          {/* Custom days */}
          {isCustom && (
            <div className={`${sectionBoxClass} flex items-center justify-between gap-3 animate-in fade-in duration-150`}>
              <span className="text-[12.5px] font-semibold text-slate-600 dark:text-slate-300">
                输入自定义天数
              </span>
              <div className="relative w-28">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={customDays}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '') {
                      setCustomDays('');
                    } else {
                      const num = parseInt(val, 10);
                      setCustomDays(isNaN(num) ? '' : num);
                      setRewardPoints(isNaN(num) ? '' : num * 10);
                    }
                  }}
                  onBlur={() => {
                    if (customDays === '' || Number(customDays) < 1) {
                      setCustomDays(21);
                      setRewardPoints(210);
                    }
                  }}
                  className={`${monoInputClass} bg-white pr-7`}
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[12px] text-slate-400 pointer-events-none">
                  天
                </span>
              </div>
            </div>
          )}

          {/* Category & Icon */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="挑战所属领域">
              <CustomSelect
                value={category}
                onChange={(val) => setCategory(val)}
                options={categoryOptions}
                placeholder="选择所属分类"
                onDeleteOption={onDeleteCategory ? handleDeleteCategoryInSelect : undefined}
                deleteTooltip="删除分类"
              />
            </Field>

            <Field label="挑战专属图标">
              <CustomSelect
                value={icon}
                onChange={(val) => setIcon(val)}
                options={CHALLENGE_ICON_OPTIONS}
                placeholder="选择挑战图标"
              />
            </Field>
          </div>

          {/* Daily Target & Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="每日目标量">
              <input
                type="number"
                min={1}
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
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="例如：次、公里、分钟、页"
                className={inputClass}
              />
            </Field>
          </div>

          {/* Rewards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label={
                <span className="inline-flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-amber-500" />
                  每日打卡积分
                </span>
              }
            >
              <input
                type="number"
                min={1}
                value={dailyPoints}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const val = e.target.value;
                  setDailyPoints(val === '' ? '' : parseInt(val, 10));
                }}
                onBlur={() => {
                  if (dailyPoints === '' || Number(dailyPoints) < 1) {
                    setDailyPoints(15);
                  }
                }}
                className={monoInputClass}
              />
            </Field>
            <Field
              label={
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  通关终局大奖
                </span>
              }
            >
              <input
                type="number"
                min={10}
                value={rewardPoints}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const val = e.target.value;
                  setRewardPoints(val === '' ? '' : parseInt(val, 10));
                }}
                onBlur={() => {
                  if (rewardPoints === '' || Number(rewardPoints) < 10) {
                    setRewardPoints(100);
                  }
                }}
                className={monoInputClass}
              />
            </Field>
          </div>

          {/* Background Image (collapsible) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2 min-h-[18px]">
              <label className={labelClass}>
                自定义专属挑战背景图
                <span className="ml-1 text-slate-400 font-normal">(可选)</span>
              </label>
              <div className="flex items-center gap-2">
                {backgroundImage && (
                  <span className={`${badgeClass} bg-[#eef0ff] dark:bg-[#1e2440] text-[#5c67f2] dark:text-[#8b93ff]`}>
                    已设置
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setIsBgSectionExpanded(!isBgSectionExpanded)}
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <span>{isBgSectionExpanded ? '收起' : '展开'}</span>
                  {isBgSectionExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {isBgSectionExpanded && (
              <div className="space-y-2.5 animate-in fade-in duration-150">
                <div className="rounded-[12px] border border-dashed border-slate-200 dark:border-slate-700 bg-[#fbfbfd] dark:bg-slate-800/30 px-2.5 py-2.5 flex items-center gap-2">
                  <label className={`${softBtnClass} shrink-0 border-transparent bg-white dark:bg-slate-800`}>
                    <Upload className="w-3.5 h-3.5 text-[#5c67f2]" />
                    <span>上传本地图片</span>
                    <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                  </label>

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

                {backgroundImage && (
                  <div className="space-y-2">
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
                      title="调整挑战卡片背景显示位置与画面裁切"
                      compact
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleClearBackgroundImage}
                        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-rose-500 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>移除背景图</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className={footerClass}>
          <button type="button" onClick={onClose} className={ghostBtnClass}>
            取消
          </button>
          <button type="submit" className={primaryBtnClass}>
            <Flame className="w-3.5 h-3.5 text-amber-200" />
            <span>{initialChallenge ? '保存修改' : '签署誓约 · 发起挑战'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
