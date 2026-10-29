/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import confetti from 'canvas-confetti';
import {
  Flame,
  Zap,
  Trophy,
  ShieldAlert,
  Calendar,
  Clock,
  Sparkles,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Coins,
  ChevronRight,
  TrendingUp,
  Award,
  Trash2,
  RotateCcw,
  Check,
  XCircle,
  Flag,
  CalendarOff,
  Search,
  Edit2,
  Image as ImageIcon,
} from 'lucide-react';
import { Challenge, CheckInRecord, CategoryItem, ReflectionMood } from '../types';
import { DEFAULT_CATEGORIES, getTodayDateString } from '../storage';
import { IconRenderer } from './IconRenderer';
import { useHorizontalScroll } from '../hooks/useHorizontalScroll';

interface ChallengesViewProps {
  challenges: Challenge[];
  checkins: CheckInRecord[];
  todayDateStr: string;
  categories?: CategoryItem[];
  onOpenNewChallengeModal: () => void;
  onEditChallenge?: (challenge: Challenge) => void;
  onCheckInChallenge: (challengeId: string, notes?: string, mood?: ReflectionMood) => void;
  onForfeitChallenge: (challengeId: string) => void;
  onDeleteChallenge: (challengeId: string) => void;
}

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  challenges,
  checkins,
  todayDateStr,
  categories = DEFAULT_CATEGORIES,
  onOpenNewChallengeModal,
  onEditChallenge,
  onCheckInChallenge,
  onForfeitChallenge,
  onDeleteChallenge,
}) => {
  const [activeTab, setActiveTab] = useState<'in_progress' | 'success' | 'failed'>('in_progress');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [challengeToForfeit, setChallengeToForfeit] = useState<Challenge | null>(null);
  const [challengeToDelete, setChallengeToDelete] = useState<Challenge | null>(null);

  const activeCategories = categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES;
  const categoryScrollRef = useHorizontalScroll<HTMLDivElement>();
  const statusScrollRef = useHorizontalScroll<HTMLDivElement>();

  // Split challenges by status
  const inProgressChallenges = useMemo(() => challenges.filter((c) => c.status === 'in_progress'), [challenges]);
  const successChallenges = useMemo(() => challenges.filter((c) => c.status === 'success'), [challenges]);
  const failedChallenges = useMemo(() => challenges.filter((c) => c.status === 'failed'), [challenges]);

  const currentList = useMemo(() => {
    let list = activeTab === 'in_progress'
      ? inProgressChallenges
      : activeTab === 'success'
      ? successChallenges
      : failedChallenges;

    if (selectedCategory !== 'all') {
      list = list.filter((c) => c.category === selectedCategory);
    }

    if (searchKeyword.trim()) {
      const kw = searchKeyword.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(kw) ||
          (c.description && c.description.toLowerCase().includes(kw))
      );
    }

    return list;
  }, [activeTab, inProgressChallenges, successChallenges, failedChallenges, selectedCategory, searchKeyword]);

  // Overall Global Stats
  const totalAll = challenges.length;
  const totalSuccess = successChallenges.length;
  const winRate = totalAll > 0 ? Math.round((totalSuccess / Math.max(1, totalSuccess + failedChallenges.length)) * 100) : 100;
  const totalBonusPool = challenges.reduce((sum, c) => sum + (c.status === 'success' ? c.rewardPoints : 0), 0);

  // Confetti on daily checkin
  const triggerCelebration = () => {
    confetti({
      particleCount: 50,
      spread: 70,
      origin: { y: 0.65 },
      colors: ['#5c67f2', '#38bdf8', '#34d399', '#fbbf24', '#f43f5e'],
    });
  };

  const getCategoryName = (catId: string) => {
    const found = activeCategories.find((c) => c.id === catId);
    return found ? found.name : catId;
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Top Summary KPI Rail */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="dashboard-card p-4.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5c67f2] dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none">
              {inProgressChallenges.length}
            </div>
            <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1">
              当前攻坚挑战
            </div>
          </div>
        </div>

        <div className="dashboard-card p-4.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none">
              {totalSuccess}
            </div>
            <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1">
              已通关荣誉榜
            </div>
          </div>
        </div>

        <div className="dashboard-card p-4.5 flex items-center gap-3.5 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-[#5c67f2] dark:text-indigo-400 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight leading-none">
              {winRate}%
            </div>
            <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1">
              挑战胜率 (累计奖池 +{totalBonusPool})
            </div>
          </div>
        </div>
      </div>

      {/* 2. Search, Status Switcher & Category Bar */}
      <div className="dashboard-card p-4 space-y-3.5 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search box */}
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="搜索极限挑战名称或描述..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5c67f2]/20 focus:border-[#5c67f2]"
            />
          </div>

          {/* Status Switcher & compact '+' Button right next to it */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto flex-1 justify-between sm:justify-end">
            <div
              ref={statusScrollRef}
              className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 w-full select-none"
            >
              <button
                type="button"
                onClick={() => setActiveTab('in_progress')}
                className={`flex-1 px-2.5 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold ${
                  activeTab === 'in_progress'
                    ? 'bg-[#fcfbf7] dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[#eee8df] dark:border-slate-700/60 shadow-2xs'
                    : 'hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Zap className={`w-3.5 h-3.5 ${activeTab === 'in_progress' ? 'text-[#5c67f2]' : 'text-slate-400'}`} />
                <span>攻坚中</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('success')}
                className={`flex-1 px-2.5 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold ${
                  activeTab === 'success'
                    ? 'bg-[#fcfbf7] dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[#eee8df] dark:border-slate-700/60 shadow-2xs'
                    : 'hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Trophy className={`w-3.5 h-3.5 ${activeTab === 'success' ? 'text-amber-500' : 'text-slate-400'}`} />
                <span>通关</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('failed')}
                className={`flex-1 px-2.5 sm:px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold ${
                  activeTab === 'failed'
                    ? 'bg-[#fcfbf7] dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-[#eee8df] dark:border-slate-700/60 shadow-2xs'
                    : 'hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <XCircle className={`w-3.5 h-3.5 ${activeTab === 'failed' ? 'text-rose-500' : 'text-slate-400'}`} />
                <span>折戟</span>
              </button>

              {/* + Icon Button inside/right beside status tabs */}
              <button
                type="button"
                onClick={onOpenNewChallengeModal}
                className="p-1.5 px-2 rounded-lg bg-[#5c67f2] hover:bg-[#4f5bd5] text-white flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-2xs ml-0.5"
                title="发起新挑战"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Pills (Smooth Scrollable Rail) */}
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

      {/* 3. Challenge Cards Grid */}
      {currentList.length === 0 ? (
        <div className="dashboard-card p-12 text-center space-y-2">
          <Flame className="w-8 h-8 text-[#5c67f2] mx-auto opacity-70" />
          <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {activeTab === 'in_progress'
              ? '当前暂无正在攻坚的极限挑战'
              : activeTab === 'success'
              ? '暂无已通关归档的挑战'
              : '暂无折戟归档记录'}
          </div>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {activeTab === 'in_progress'
              ? '选择一个你渴望突破的瓶颈，发起你的专属7/14/21/30天极限自律攻坚！'
              : '完成所有持续天数的打卡后，挑战将自动归档至此。'}
          </p>
          {activeTab === 'in_progress' && (
            <button
              type="button"
              onClick={onOpenNewChallengeModal}
              className="mt-2 px-4 py-2 rounded-xl bg-[#5c67f2] hover:bg-[#4f5bd5] text-white text-xs font-semibold shadow-2xs transition-all cursor-pointer"
            >
              发起新挑战
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4.5">
          {currentList.map((challenge) => {
            const isTodayCheckedIn =
              challenge.lastCheckinDate === todayDateStr ||
              checkins.some((c) => c.habitId === challenge.id && c.date === todayDateStr);
            const isFutureStart = Boolean(challenge.startDate && challenge.startDate > todayDateStr);
            const progressPercent = Math.min(
              100,
              Math.round((challenge.completedDays / Math.max(1, challenge.durationDays)) * 100)
            );
            
            // 保持数学恒等式：目标 (21天) = 已攻坚 (0天) + 剩余 (21天)，未打卡前还需 21 次攻坚
            const remainingDays = challenge.status === 'success' ? 0 : Math.max(0, challenge.durationDays - challenge.completedDays);

            const isCompleted = challenge.status === 'success';
            const isFailed = challenge.status === 'failed';

            return (
              <div
                key={challenge.id}
                className={`dashboard-card p-4.5 flex flex-col justify-between gap-3.5 hover:border-[#5c67f2]/50 transition-all duration-200 relative overflow-hidden group ${
                  challenge.backgroundImage ? 'border-indigo-200/80 dark:border-indigo-900/50 shadow-md' : ''
                }`}
              >
                {/* Background Image Layer if Present with Smooth Directional Gradient Transition */}
                {challenge.backgroundImage && (
                  <>
                    <div
                      className="absolute inset-0 z-0 transition-transform duration-700 group-hover:scale-105"
                      style={{
                        backgroundImage: `url(${challenge.backgroundImage})`,
                        backgroundPosition: `${challenge.bgPositionX ?? 50}% ${challenge.bgPositionY ?? 50}%`,
                        backgroundSize:
                          challenge.bgFit === 'contain'
                            ? 'contain'
                            : challenge.bgFit === 'fill'
                            ? '100% 100%'
                            : challenge.bgFit === 'tile'
                            ? 'auto'
                            : `${challenge.bgScale ?? 100}%`,
                        backgroundRepeat: challenge.bgFit === 'tile' ? 'repeat' : 'no-repeat',
                      }}
                    />
                    {/* Elegant, high-fidelity uniform glassmorphic tint overlay to guarantee contrast and 100% legibility naturally without ugly text-shadow glare */}
                    <div className="absolute inset-0 z-0 pointer-events-none bg-white/65 dark:bg-slate-950/55 backdrop-blur-[1px]" />
                  </>
                )}

                {/* Top Header */}
                <div className="space-y-3 relative z-10">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        challenge.backgroundImage
                          ? 'bg-white/30 dark:bg-slate-900/40 backdrop-blur-[2px] border border-white/50 dark:border-white/10 text-[#5c67f2] dark:text-indigo-300 shadow-xs'
                          : 'bg-[#eeedfd] dark:bg-indigo-950/60 text-[#5c67f2] dark:text-indigo-300'
                      }`}>
                        <IconRenderer name={challenge.icon} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className={`text-xs font-bold truncate ${
                          challenge.backgroundImage
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-800 dark:text-slate-100'
                        }`} title={challenge.title}>
                          {challenge.title}
                        </h3>
                        <div className={`flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-[11px] leading-tight ${
                          challenge.backgroundImage
                            ? 'text-slate-600 dark:text-slate-300 font-semibold'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}>
                          <span className="font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap">{challenge.durationDays}天攻坚</span>
                          {challenge.endDate && (
                            <>
                              <span className="text-slate-300 dark:text-slate-600">·</span>
                              <span className="whitespace-nowrap">至 {challenge.endDate.slice(5).replace('-', '/')}</span>
                            </>
                          )}
                          <span className="text-slate-300 dark:text-slate-600">·</span>
                          <span className="whitespace-nowrap">{getCategoryName(challenge.category)}</span>
                          <span className="text-slate-300 dark:text-slate-600">·</span>
                          <span className="whitespace-nowrap">+{challenge.rewardPoints} 奖池</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {/* Completion Rate Badge in Top Right */}
                      <div className={`flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md font-mono ${
                        challenge.backgroundImage
                          ? 'bg-white/35 dark:bg-slate-900/45 backdrop-blur-[2px] border border-white/40 dark:border-white/10 text-[#434eb8] dark:text-indigo-300 shadow-xs'
                          : 'text-[#5c67f2] dark:text-indigo-300 bg-indigo-50/90 dark:bg-indigo-950/70 border border-indigo-100/80 dark:border-indigo-900/40'
                      }`}>
                        <span>{progressPercent}%</span>
                      </div>

                      {isCompleted ? (
                        <div className="flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/20 dark:bg-amber-950/50 backdrop-blur-[2px] border border-amber-400/40 dark:border-amber-700/30 px-2 py-0.5 rounded-md shadow-xs">
                          <Trophy className="w-3 h-3 text-amber-500" />
                          <span>已通关</span>
                        </div>
                      ) : isFailed ? (
                        <div className="flex items-center gap-1 text-[10px] font-bold text-slate-700 dark:text-slate-300 bg-white/30 dark:bg-slate-800/60 backdrop-blur-[2px] border border-white/40 dark:border-white/10 px-2 py-0.5 rounded-md shadow-xs">
                          <span>折戟归档</span>
                        </div>
                      ) : null}

                      {onEditChallenge && (
                        <button
                          type="button"
                          onClick={() => onEditChallenge(challenge)}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            challenge.backgroundImage
                              ? 'bg-white/25 hover:bg-white/45 dark:bg-slate-900/35 dark:hover:bg-slate-900/55 backdrop-blur-[2px] border border-white/40 dark:border-white/10 text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white shadow-xs'
                              : 'text-slate-400 hover:text-[#5c67f2] hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
                          }`}
                          title="编辑挑战 / 设置背景"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  {challenge.description && (
                    <p className={`text-[11px] line-clamp-1 ${
                      challenge.backgroundImage
                        ? 'text-slate-700 dark:text-slate-300 font-semibold'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}>
                      {challenge.description}
                    </p>
                  )}

                  {/* 4-Metric Clean Summary */}
                  <div className="grid grid-cols-4 gap-1.5 pt-1">
                    <div className={`p-1.5 text-center rounded-lg transition-all ${
                      challenge.backgroundImage
                        ? 'bg-white/45 hover:bg-white/60 dark:bg-slate-900/55 dark:hover:bg-slate-900/70 backdrop-blur-[1px] border border-white/50 dark:border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
                        : 'bg-slate-50/80 dark:bg-slate-800/50 backdrop-blur-2xs'
                    }`}>
                      <div className={`text-[10px] ${
                        challenge.backgroundImage ? 'text-slate-500 dark:text-slate-400 font-bold' : 'text-slate-400'
                      }`}>
                        目标
                      </div>
                      <div className={`text-xs font-extrabold mt-0.5 font-mono ${
                        challenge.backgroundImage ? 'text-slate-800 dark:text-slate-100' : 'text-slate-800 dark:text-slate-200'
                      }`}>
                        {challenge.durationDays}天
                      </div>
                    </div>
                    <div className={`p-1.5 text-center rounded-lg transition-all ${
                      challenge.backgroundImage
                        ? 'bg-white/45 hover:bg-white/60 dark:bg-slate-900/55 dark:hover:bg-slate-900/70 backdrop-blur-[1px] border border-white/50 dark:border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
                        : 'bg-slate-50/80 dark:bg-slate-800/50 backdrop-blur-2xs'
                    }`}>
                      <div className={`text-[10px] ${
                        challenge.backgroundImage ? 'text-slate-500 dark:text-slate-400 font-bold' : 'text-slate-400'
                      }`}>
                        已攻坚
                      </div>
                      <div className={`text-xs font-extrabold mt-0.5 font-mono ${
                        challenge.backgroundImage ? 'text-emerald-600 dark:text-emerald-400' : 'text-emerald-700 dark:text-emerald-400'
                      }`}>
                        {challenge.completedDays}天
                      </div>
                    </div>
                    <div className={`p-1.5 text-center rounded-lg transition-all ${
                      challenge.backgroundImage
                        ? 'bg-white/45 hover:bg-white/60 dark:bg-slate-900/55 dark:hover:bg-slate-900/70 backdrop-blur-[1px] border border-white/50 dark:border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
                        : 'bg-slate-50/80 dark:bg-slate-800/50 backdrop-blur-2xs'
                    }`}>
                      <div className={`text-[10px] ${
                        challenge.backgroundImage ? 'text-slate-500 dark:text-slate-400 font-bold' : 'text-slate-400'
                      }`}>
                        剩余
                      </div>
                      <div className={`text-xs font-extrabold mt-0.5 font-mono ${
                        challenge.backgroundImage ? 'text-amber-600 dark:text-amber-400' : 'text-amber-700 dark:text-amber-400'
                      }`}>
                        {remainingDays}天
                      </div>
                    </div>
                    <div className={`p-1.5 text-center rounded-lg transition-all ${
                      challenge.backgroundImage
                        ? 'bg-white/45 hover:bg-white/60 dark:bg-slate-900/55 dark:hover:bg-slate-900/70 backdrop-blur-[1px] border border-white/50 dark:border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.04)]'
                        : 'bg-slate-50/80 dark:bg-slate-800/50 backdrop-blur-2xs'
                    }`}>
                      <div className={`text-[10px] ${
                        challenge.backgroundImage ? 'text-slate-500 dark:text-slate-400 font-bold' : 'text-slate-400'
                      }`}>
                        日奖
                      </div>
                      <div className={`text-xs font-extrabold mt-0.5 font-mono ${
                        challenge.backgroundImage ? 'text-[#5c67f2] dark:text-indigo-300' : 'text-[#5c67f2] dark:text-indigo-300'
                      }`}>
                        +{challenge.dailyPoints}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Card Actions */}
                <div className={`pt-2.5 relative z-10 ${
                  challenge.backgroundImage ? 'border-t border-white/30 dark:border-white/10' : 'border-t border-slate-100 dark:border-slate-800'
                }`}>
                  {challenge.status === 'in_progress' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!isTodayCheckedIn && !isFutureStart) {
                            triggerCelebration();
                            onCheckInChallenge(challenge.id);
                          }
                        }}
                        disabled={isTodayCheckedIn || isFutureStart}
                        className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                          isFutureStart
                            ? 'bg-amber-500/15 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-300/60 dark:border-amber-900/40 cursor-not-allowed'
                            : isTodayCheckedIn
                            ? challenge.backgroundImage
                              ? 'bg-white/25 dark:bg-slate-800/50 text-slate-800 dark:text-slate-300 backdrop-blur-[2px] border border-white/40 dark:border-white/10 shadow-xs font-semibold'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-default'
                            : 'bg-[#5c67f2] hover:bg-[#4f5bd5] text-white shadow-xs cursor-pointer'
                        }`}
                      >
                        {isFutureStart ? (
                          <>
                            <Calendar className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>未到起步期 ({challenge.startDate ? challenge.startDate.slice(5).replace('-', '/') : '明天'}开启)</span>
                          </>
                        ) : isTodayCheckedIn ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>今日已打卡 (+{challenge.dailyPoints}分)</span>
                          </>
                        ) : (
                          <>
                            <Zap className="w-3.5 h-3.5" />
                            <span>完成今日打卡 (+{challenge.dailyPoints}分)</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setChallengeToForfeit(challenge)}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                          challenge.backgroundImage
                            ? 'bg-white/25 hover:bg-rose-500/25 dark:bg-slate-900/35 dark:hover:bg-rose-950/60 backdrop-blur-[2px] border border-white/40 dark:border-white/10 text-slate-700 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 shadow-xs'
                            : 'text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                        }`}
                        title="自愿弃权"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="text-[11px] font-mono">归档: {challenge.archivedAt?.slice(0, 10) || challenge.endDate}</span>
                      <button
                        type="button"
                        onClick={() => setChallengeToDelete(challenge)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                        title="删除记录"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Forfeit Confirmation Modal */}
      {challengeToForfeit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="dashboard-card max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Flag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">确认放弃挑战？</h3>
                <p className="text-xs text-slate-400 mt-0.5">挑战将立即判定失败并归档</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              确定放弃「{challengeToForfeit.title}」吗？
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setChallengeToForfeit(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                再坚持一下
              </button>
              <button
                type="button"
                onClick={() => {
                  onForfeitChallenge(challengeToForfeit.id);
                  setChallengeToForfeit(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white cursor-pointer"
              >
                确认放弃
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {challengeToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="dashboard-card max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">删除挑战记录</h3>
                <p className="text-xs text-slate-400 mt-0.5">彻底移除该条挑战历史</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              确定删除挑战「{challengeToDelete.title}」吗？
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setChallengeToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteChallenge(challengeToDelete.id);
                  setChallengeToDelete(null);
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
