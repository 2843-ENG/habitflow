import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Award,
  Calendar,
  Sparkles,
  Clock,
  X,
  AlertTriangle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Habit } from '../types';

interface CultivatedConfirmModalProps {
  habit: Habit;
  isOpen: boolean;
  onClose: () => void;
  onConfirmCultivated: (habitId: string) => void;
  stats: {
    startDateStr: string;
    daysElapsed: number;
    completedDays: number;
    completionRate: number;
    reflectionsCount: number;
  };
}

export const CultivatedConfirmModal: React.FC<CultivatedConfirmModalProps> = ({
  habit,
  isOpen,
  onClose,
  onConfirmCultivated,
  stats,
}) => {
  const [countdown, setCountdown] = useState<number>(5);

  useEffect(() => {
    if (!isOpen) {
      setCountdown(5);
      return;
    }

    setCountdown(5);
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (countdown > 0) return;
    confetti({
      particleCount: 70,
      spread: 80,
      origin: { y: 0.6 },
      colors: ['#5c67f2', '#38bdf8', '#34d399', '#fbbf24', '#f43f5e'],
    });
    onConfirmCultivated(habit.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="dashboard-card max-w-md w-full p-6 space-y-4">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 dark:text-amber-400 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                确认习惯已养成并归档？
              </h3>
              <p className="text-xs text-slate-400">
                重要决策 · 二次安全确认
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Target Habit Info */}
        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3.5 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100">
            <span>目标习惯</span>
            <span className="text-[#5c67f2] dark:text-indigo-400">{habit.title}</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
              <div className="text-slate-400 text-[10px]">持续天数</div>
              <div className="text-slate-800 dark:text-slate-100 font-bold mt-0.5 font-mono">
                {stats.daysElapsed} 天
              </div>
            </div>
            <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800">
              <div className="text-slate-400 text-[10px]">达成率</div>
              <div className="text-emerald-600 dark:text-emerald-400 font-bold mt-0.5 font-mono">
                {stats.completionRate}%
              </div>
            </div>
          </div>
        </div>

        {/* Notice */}
        <p className="text-xs text-slate-400 leading-relaxed">
          归档后，此习惯将认定为「已完全融入生活的熟练习惯」，转入「已养成荣誉名录」，不再占用今日打卡列表。历史打卡与手账心得完整保留。
        </p>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            稍后再说
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={countdown > 0}
            className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-2xs ${
              countdown > 0
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                : 'bg-[#5c67f2] hover:bg-[#4f5bd5] text-white cursor-pointer'
            }`}
          >
            {countdown > 0 ? (
              <>
                <Clock className="w-3.5 h-3.5 animate-spin" />
                <span>请确认 ({countdown}s)</span>
              </>
            ) : (
              <>
                <Award className="w-3.5 h-3.5" />
                <span>确认养成归档</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
