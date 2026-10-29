/**
 * FormKit —— 全站表单弹窗统一视觉规范
 * 参考设计：白底圆角卡片 + 轻描边输入框 + 紫色主按钮
 * 供 新建/编辑 习惯、挑战、提醒、卡牌 四个弹窗共用
 */

import React from 'react';
import { X, LucideIcon } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* 容器                                                                */
/* ------------------------------------------------------------------ */

export const overlayClass =
  'fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/25 dark:bg-slate-950/60 backdrop-blur-[2px] animate-in fade-in duration-150';

export const panelClass =
  'relative w-full bg-white dark:bg-[#0f172a] rounded-[22px] border border-slate-200/80 dark:border-slate-800 shadow-[0_24px_70px_-18px_rgba(15,23,42,0.35)] flex flex-col max-h-[90vh] overflow-hidden text-slate-900 dark:text-slate-100 animate-in zoom-in-95 duration-150';

export const formClass = 'flex flex-col flex-1 min-h-0';

export const bodyClass =
  'px-6 py-5 space-y-4 overflow-y-auto no-scrollbar flex-1 min-h-0 text-[13px]';

export const footerClass =
  'px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 shrink-0';

/* ------------------------------------------------------------------ */
/* 字段                                                                */
/* ------------------------------------------------------------------ */

export const labelClass =
  'block text-[12.5px] font-semibold text-slate-600 dark:text-slate-300';

export const inputBaseClass =
  'h-[38px] px-3 rounded-[10px] border border-slate-200 dark:border-slate-700 bg-[#fbfbfd] dark:bg-slate-800/60 text-[13px] font-medium text-slate-800 dark:text-slate-100 placeholder:text-slate-400 placeholder:font-normal outline-none transition-all focus:border-[#5c67f2] focus:bg-white dark:focus:bg-slate-800 focus:ring-[3px] focus:ring-[#5c67f2]/10';

export const inputClass = `w-full ${inputBaseClass}`;

export const monoInputClass = `${inputClass} font-mono tabular-nums`;

export const textareaClass =
  'w-full px-3 py-2.5 rounded-[10px] border border-slate-200 dark:border-slate-700 bg-[#fbfbfd] dark:bg-slate-800/60 text-[13px] leading-relaxed text-slate-800 dark:text-slate-100 placeholder:text-slate-400 placeholder:font-normal outline-none transition-all focus:border-[#5c67f2] focus:bg-white dark:focus:bg-slate-800 focus:ring-[3px] focus:ring-[#5c67f2]/10 resize-none';

/** 分组浅底容器（用于开关行、子配置区、提示块） */
export const sectionBoxClass =
  'rounded-[12px] border border-slate-200 dark:border-slate-800 bg-[#fbfbfd] dark:bg-slate-800/40 px-3.5 py-3';

export const hintTextClass = 'text-[11px] leading-relaxed text-slate-400 dark:text-slate-500';

/* ------------------------------------------------------------------ */
/* 按钮                                                                */
/* ------------------------------------------------------------------ */

export const primaryBtnClass =
  'inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-[10px] bg-[#5c67f2] hover:bg-[#4c56e0] text-white text-[13px] font-semibold shadow-sm shadow-[#5c67f2]/25 transition-colors cursor-pointer';

export const ghostBtnClass =
  'inline-flex items-center justify-center h-9 px-4 rounded-[10px] text-[13px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer';

export const softBtnClass =
  'inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-[8px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[12px] font-semibold text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors cursor-pointer';

export const linkBtnClass =
  'inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#5c67f2] dark:text-[#8b93ff] hover:underline cursor-pointer';

/** 小型徽标（如「常规」「已设置」） */
export const badgeClass =
  'inline-flex items-center h-[19px] px-1.5 rounded-[5px] text-[10px] font-bold leading-none';

/* ------------------------------------------------------------------ */
/* 组件                                                                */
/* ------------------------------------------------------------------ */

interface ModalShellProps {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  onClose: () => void;
  /** 弹窗最大宽度，默认 680px */
  maxWidth?: string;
  /** 头部图标底色/前景色 */
  iconClassName?: string;
  children: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  icon: Icon,
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-[680px]',
  iconClassName = 'bg-[#eef0ff] dark:bg-[#1e2440] text-[#5c67f2] dark:text-[#8b93ff]',
  children,
}) => (
  <div className={overlayClass}>
    <div className={`${panelClass} ${maxWidth}`}>
      <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${iconClassName}`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-[16px] leading-6 font-bold text-slate-900 dark:text-slate-50 truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="mt-0.5 text-[12px] leading-4 text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="-mr-1 -mt-1 p-1.5 rounded-[10px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

interface FieldProps {
  label: React.ReactNode;
  required?: boolean;
  /** 标签右侧的操作/状态（如「+ 新建分类」、徽标） */
  action?: React.ReactNode;
  /** 字段下方补充说明 */
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export const Field: React.FC<FieldProps> = ({
  label,
  required,
  action,
  hint,
  className = '',
  children,
}) => (
  <div className={className}>
    <div className="flex items-center justify-between gap-2 mb-2 min-h-[18px]">
      <label className={labelClass}>
        {label}
        {required && <span className="text-rose-500 ml-0.5">*</span>}
      </label>
      {action}
    </div>
    {children}
    {hint && <p className={`mt-1.5 ${hintTextClass}`}>{hint}</p>}
  </div>
);

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, onChange }) => (
  <label className="relative inline-flex items-center cursor-pointer shrink-0">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="sr-only peer"
    />
    <div className="w-9 h-5 rounded-full bg-slate-200 dark:bg-slate-700 transition-colors peer-checked:bg-[#5c67f2] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:w-4 after:h-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:after:translate-x-4" />
  </label>
);
