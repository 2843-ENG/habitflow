import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Trash2, X, LucideIcon } from 'lucide-react';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  icon?: LucideIcon | React.ComponentType<{ className?: string }>;
  iconColor?: string;
  badge?: string;
  description?: string;
  canDelete?: boolean;
}

interface CustomSelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  dropdownClassName?: string;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
  icon?: LucideIcon | React.ComponentType<{ className?: string }>;
  onDeleteOption?: (value: T, label: string) => void;
  deleteTooltip?: string;
  footerAction?: {
    label: string;
    onClick: () => void;
    icon?: LucideIcon | React.ComponentType<{ className?: string }>;
  };
}

export function CustomSelect<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = '请选择',
  className = '',
  buttonClassName = '',
  dropdownClassName = '',
  size = 'sm',
  align = 'left',
  icon: LeadingIcon,
  onDeleteOption,
  deleteTooltip = '删除',
  footerAction,
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [confirmingDeleteValue, setConfirmingDeleteValue] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setConfirmingDeleteValue(null);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleSelect = (val: T) => {
    onChange(val);
    setIsOpen(false);
    setConfirmingDeleteValue(null);
  };

  const SelectedIcon = selectedOption?.icon || LeadingIcon;

  return (
    <div ref={containerRef} className={`relative inline-block w-full ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full flex items-center justify-between gap-2 rounded-[10px] border bg-[#fbfbfd] dark:bg-slate-800/60 text-slate-800 dark:text-slate-100 font-medium transition-all duration-150 cursor-pointer select-none ${
          isOpen
            ? 'border-[#5c67f2] bg-white dark:bg-slate-800 ring-[3px] ring-[#5c67f2]/10'
            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
        } ${
          size === 'sm' ? 'h-[38px] px-3 text-[13px]' : 'h-[42px] px-3.5 text-[13px]'
        } ${buttonClassName}`}
      >
        <div className="flex items-center gap-2 min-w-0 truncate">
          {SelectedIcon && (
            <SelectedIcon
              className={`w-4 h-4 shrink-0 ${
                selectedOption?.iconColor || 'text-[#5c67f2] dark:text-[#818cf8]'
              }`}
            />
          )}
          <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        </div>

        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-180 text-[#5c67f2] dark:text-[#818cf8]' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute top-full mt-1.5 z-50 w-full min-w-full rounded-[12px] border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-[0_16px_40px_-12px_rgba(15,23,42,0.28)] py-1.5 animate-in fade-in zoom-in-95 duration-150 ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${dropdownClassName}`}
        >
          <div className="max-h-60 overflow-y-auto no-scrollbar space-y-0.5 px-1">
            {options.map((opt) => {
              const isSelected = opt.value === value;
              const OptIcon = opt.icon;
              const isConfirming = confirmingDeleteValue === opt.value;

              return (
                <div
                  key={opt.value}
                  onClick={() => handleSelect(opt.value)}
                  className={`group w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-left transition-colors cursor-pointer select-none ${
                    isSelected
                      ? 'bg-[#5c67f2]/10 dark:bg-[#5c67f2]/20 text-[#5c67f2] dark:text-[#818cf8] font-bold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1 truncate">
                    {OptIcon && (
                      <OptIcon
                        className={`w-4 h-4 shrink-0 ${
                          opt.iconColor || (isSelected ? 'text-[#5c67f2] dark:text-[#818cf8]' : 'text-slate-400 dark:text-slate-500')
                        }`}
                      />
                    )}
                    <div className="min-w-0 flex-1 truncate">
                      <div className="truncate">{opt.label}</div>
                      {opt.description && (
                        <div className="text-[10px] font-normal text-slate-400 dark:text-slate-500 truncate">
                          {opt.description}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    {opt.badge && !isConfirming && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-mono">
                        {opt.badge}
                      </span>
                    )}

                    {isSelected && !isConfirming && (
                      <Check className="w-3.5 h-3.5 text-[#5c67f2] dark:text-[#818cf8] stroke-[2.5]" />
                    )}

                    {onDeleteOption && opt.canDelete !== false && (
                      isConfirming ? (
                        <div className="flex items-center gap-1 animate-in fade-in zoom-in-95 duration-100">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteOption(opt.value, opt.label);
                              setConfirmingDeleteValue(null);
                            }}
                            className="px-2 py-0.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-medium text-[10px] shadow-2xs transition-colors cursor-pointer"
                          >
                            确定删除
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingDeleteValue(null)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                            title="取消"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          title={`${deleteTooltip}「${opt.label}」`}
                          onClick={() => setConfirmingDeleteValue(opt.value)}
                          className="opacity-60 hover:opacity-100 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {footerAction && (
            <div className="pt-1 mt-1 border-t border-slate-100 dark:border-slate-800 px-1">
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  footerAction.onClick();
                }}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#5c67f2] dark:hover:text-[#818cf8] hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                {footerAction.icon && (
                  <footerAction.icon className="w-3.5 h-3.5" />
                )}
                <span>{footerAction.label}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
