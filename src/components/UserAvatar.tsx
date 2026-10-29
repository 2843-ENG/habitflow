import React, { useState } from 'react';

interface UserAvatarProps {
  avatar?: string | null;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showStatusIndicator?: boolean;
}

// 统一极简渐变色调池，根据名称首字符稳定映射优雅背景色
const GRADIENT_PALETTES = [
  'from-indigo-500 to-indigo-600',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-600',
  'from-sky-500 to-blue-600',
  'from-purple-500 to-indigo-600',
  'from-rose-500 to-pink-600',
  'from-teal-500 to-emerald-600',
];

function getPaletteByName(name: string): string {
  if (!name) return GRADIENT_PALETTES[0];
  let code = 0;
  for (let i = 0; i < name.length; i++) {
    code = (code << 5) - code + name.charCodeAt(i);
    code |= 0;
  }
  const index = Math.abs(code) % GRADIENT_PALETTES.length;
  return GRADIENT_PALETTES[index];
}

const SIZE_MAP = {
  xs: { box: 'w-6 h-6', text: 'text-[10px]', iconSize: 'w-3.5 h-3.5' },
  sm: { box: 'w-8 h-8', text: 'text-xs', iconSize: 'w-4.5 h-4.5' },
  md: { box: 'w-9 h-9', text: 'text-xs', iconSize: 'w-5 h-5' },
  lg: { box: 'w-12 h-12', text: 'text-sm font-bold', iconSize: 'w-6 h-6' },
  xl: { box: 'w-20 h-20', text: 'text-xl font-bold', iconSize: 'w-10 h-10' },
};

/**
 * 极简用户头像组件 (Minimalist SVG / Image Avatar)
 * 当未设置头像或加载失败时，绝不回退至旧缓存照片，而是渲染优雅现代的极简矢量 SVG
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  avatar,
  name = '自律开拓者',
  size = 'md',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const sizeConfig = SIZE_MAP[size] || SIZE_MAP.md;
  const cleanAvatar = (avatar || '').trim();
  const hasCustomAvatar = cleanAvatar.length > 0 && !imgError;

  // 首字提取（汉字或英文字母）
  const initialChar = (name.trim()[0] || '律').toUpperCase();
  const bgGradient = getPaletteByName(name);

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 rounded-full overflow-hidden select-none ${sizeConfig.box} ${className}`}
    >
      {hasCustomAvatar ? (
        <img
          src={cleanAvatar}
          alt={name}
          className="w-full h-full object-cover rounded-full"
          onError={() => setImgError(true)}
        />
      ) : (
        /* 极简矢量 SVG 默认头像 (几何轮廓 + 首字微标) */
        <div
          className={`w-full h-full flex items-center justify-center bg-gradient-to-tr ${bgGradient} text-white shadow-xs rounded-full relative overflow-hidden`}
          title={`${name} (默认极简头像)`}
        >
          {/* 背景微妙几何波纹 SVG */}
          <svg
            className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle cx="50" cy="50" r="45" stroke="currentColor" strokeWidth="3" strokeDasharray="6 6" />
            <path
              d="M20 70C30 55 70 55 80 70"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>

          {/* 首字符居中展示 */}
          <span className={`relative z-10 font-bold tracking-tight text-white/95 leading-none ${sizeConfig.text}`}>
            {initialChar}
          </span>
        </div>
      )}
    </div>
  );
};
