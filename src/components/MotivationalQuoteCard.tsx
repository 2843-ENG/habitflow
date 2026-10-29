import React, { useState } from 'react';
import { Sparkles, RefreshCw, Quote, Check, Copy } from 'lucide-react';
import { getRandomQuote, MotivationalQuote } from '../data/motivationalQuotes';

export const MotivationalQuoteCard: React.FC = () => {
  const [currentQuote, setCurrentQuote] = useState<MotivationalQuote>(() => getRandomQuote());
  const [isRotating, setIsRotating] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleNextQuote = () => {
    setIsRotating(true);
    const next = getRandomQuote(currentQuote.id);
    setCurrentQuote(next);
    setTimeout(() => setIsRotating(false), 500);
  };

  const handleCopy = () => {
    const textToCopy = `“${currentQuote.quote}” —— ${currentQuote.author}${currentQuote.source ? ` ${currentQuote.source}` : ''}`;
    navigator.clipboard.writeText(textToCopy).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      // Fallback
    });
  };

  return (
    <div className="bg-gradient-to-br from-white via-amber-50/20 to-white dark:from-slate-900 dark:via-amber-950/10 dark:to-slate-900 rounded-2xl border border-amber-200/80 dark:border-amber-900/40 p-5 shadow-xs relative overflow-hidden group">
      {/* Background Decorative Accent */}
      <div className="absolute -right-3 -bottom-3 text-amber-500/5 dark:text-amber-400/5 pointer-events-none select-none">
        <Quote className="w-24 h-24 rotate-180" />
      </div>

      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
            {currentQuote.category}
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-amber-100/70 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50 whitespace-nowrap shrink-0">
            每日寄语
          </span>
        </div>

        {/* Action buttons: Refresh & Copy */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={copied ? '已复制寄语' : '复制寄语'}
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500 stroke-[2.5]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={handleNextQuote}
            className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 px-2 py-1 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-all cursor-pointer"
            title="换一句励志语录"
          >
            <RefreshCw
              className={`w-3 h-3 transition-transform duration-500 ${
                isRotating ? 'rotate-180 text-amber-600' : ''
              }`}
            />
            <span className="text-[11px]">换一换</span>
          </button>
        </div>
      </div>

      {/* Quote Body */}
      <div className="relative">
        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
          “{currentQuote.quote}”
        </p>

        {/* Author & Source */}
        <div className="flex items-center justify-end gap-1.5 mt-2.5 text-[11px] text-slate-400 dark:text-slate-500">
          <span className="font-medium text-slate-600 dark:text-slate-400">
            —— {currentQuote.author}
          </span>
          {currentQuote.source && (
            <span className="text-slate-400 dark:text-slate-500">
              {currentQuote.source}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
