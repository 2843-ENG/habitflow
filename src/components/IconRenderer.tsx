import React from 'react';
import * as LucideIcons from 'lucide-react';

interface IconRendererProps {
  name: string;
  className?: string;
}

export const IconRenderer: React.FC<IconRendererProps> = ({ name, className = 'w-5 h-5' }) => {
  // Safe lookup in Lucide
  const IconComponent = (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[name];

  if (!IconComponent) {
    return <LucideIcons.Sparkles className={className} />;
  }

  return <IconComponent className={className} />;
};

export const AVAILABLE_HABIT_ICONS = [
  { name: 'Droplets', label: '温水补给' },
  { name: 'Footprints', label: '自然漫步' },
  { name: 'BookOpen', label: '纸质阅读' },
  { name: 'Compass', label: '心流专注' },
  { name: 'Moon', label: '静息复盘' },
  { name: 'Sun', label: '晨光唤醒' },
  { name: 'Feather', label: '书写记录' },
  { name: 'Heart', label: '身心冥想' },
  { name: 'Flame', label: '活力运动' },
  { name: 'Trees', label: '亲近山林' },
  { name: 'Apple', label: '有机清食' },
  { name: 'Coffee', label: '慢品时光' },
  { name: 'Smile', label: '保持愉悦' },
  { name: 'Sparkles', label: '灵感探索' },
];
