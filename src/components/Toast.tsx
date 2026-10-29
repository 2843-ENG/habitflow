import React, { useState, useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export function showToast(message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('app-toast-event', {
        detail: { message, type },
      })
    );
  }
}

// Override window.alert safely in browser iframe environment to avoid blocking popups
if (typeof window !== 'undefined') {
  window.alert = (message: any) => {
    showToast(String(message), 'warning');
  };
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const handleToast = (e: Event) => {
      const customEvent = e as CustomEvent<{ message: string; type?: 'info' | 'success' | 'warning' | 'error' }>;
      if (!customEvent.detail?.message) return;

      const newToast: ToastMessage = {
        id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: customEvent.detail.type || 'info',
        message: customEvent.detail.message,
      };

      setToasts((prev) => [...prev, newToast]);

      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
      }, 4500);
    };

    window.addEventListener('app-toast-event', handleToast);
    return () => {
      window.removeEventListener('app-toast-event', handleToast);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4">
      {toasts.map((toast) => {
        let borderClass = 'border-amber-200 dark:border-amber-900/50 bg-amber-50/95 dark:bg-amber-950/90 text-amber-900 dark:text-amber-200';
        let Icon = AlertCircle;

        if (toast.type === 'success') {
          borderClass = 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/95 dark:bg-emerald-950/90 text-emerald-900 dark:text-emerald-200';
          Icon = CheckCircle2;
        } else if (toast.type === 'error') {
          borderClass = 'border-rose-200 dark:border-rose-900/50 bg-rose-50/95 dark:bg-rose-950/90 text-rose-900 dark:text-rose-200';
          Icon = AlertCircle;
        } else if (toast.type === 'info') {
          borderClass = 'border-indigo-200 dark:border-indigo-900/50 bg-indigo-50/95 dark:bg-indigo-950/90 text-indigo-900 dark:text-indigo-200';
          Icon = Info;
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg backdrop-blur-md transition-all duration-300 animate-in fade-in slide-in-from-top-2 ${borderClass}`}
          >
            <Icon className="w-5 h-5 flex-shrink-0 mt-0.5 opacity-90" />
            <div className="flex-1 text-sm font-medium leading-relaxed whitespace-pre-wrap">
              {toast.message}
            </div>
            <button
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-current opacity-60 hover:opacity-100 transition-opacity p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
