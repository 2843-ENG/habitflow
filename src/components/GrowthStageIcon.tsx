import React from 'react';
import { Sprout, Leaf, Flower2, TreePine, Trees, Sparkles, LucideIcon } from 'lucide-react';
import { GrowthStage } from '../types';

interface GrowthStageIconProps {
  level: number;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const GrowthStageIcon: React.FC<GrowthStageIconProps> = ({
  level,
  className = '',
  size = 'md',
}) => {
  const getIconConfig = (lvl: number): { Icon: LucideIcon; color: string; bg: string } => {
    switch (lvl) {
      case 1:
        return {
          Icon: Sprout,
          color: 'text-emerald-500 dark:text-emerald-400',
          bg: 'bg-emerald-50 dark:bg-emerald-950/70 border-emerald-200/80 dark:border-emerald-800/60',
        };
      case 2:
        return {
          Icon: Leaf,
          color: 'text-teal-500 dark:text-teal-400',
          bg: 'bg-teal-50 dark:bg-teal-950/70 border-teal-200/80 dark:border-teal-800/60',
        };
      case 3:
        return {
          Icon: Flower2,
          color: 'text-emerald-600 dark:text-emerald-400',
          bg: 'bg-emerald-100/70 dark:bg-emerald-950/80 border-emerald-300/80 dark:border-emerald-700/60',
        };
      case 4:
        return {
          Icon: TreePine,
          color: 'text-emerald-700 dark:text-emerald-300',
          bg: 'bg-emerald-100 dark:bg-emerald-900/50 border-emerald-300 dark:border-emerald-700',
        };
      case 5:
        return {
          Icon: Trees,
          color: 'text-teal-700 dark:text-teal-300',
          bg: 'bg-teal-100 dark:bg-teal-900/50 border-teal-300 dark:border-teal-700',
        };
      case 6:
      default:
        return {
          Icon: Sparkles,
          color: 'text-amber-500 dark:text-amber-400',
          bg: 'bg-amber-50 dark:bg-amber-950/70 border-amber-200/80 dark:border-amber-800/60',
        };
    }
  };

  const { Icon, color, bg } = getIconConfig(level);

  const sizeClasses = {
    sm: 'w-6 h-6 rounded-lg p-1',
    md: 'w-8 h-8 rounded-xl p-1.5',
    lg: 'w-10 h-10 rounded-2xl p-2',
  }[size];

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4.5 h-4.5',
    lg: 'w-6 h-6',
  }[size];

  return (
    <div
      className={`inline-flex items-center justify-center border shadow-2xs shrink-0 ${bg} ${sizeClasses} ${className}`}
    >
      <Icon className={`${iconSizes} ${color} stroke-[2.2]`} />
    </div>
  );
};
