import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, KeyRound, Sparkles, ArrowRight, AlertCircle } from 'lucide-react';
import { loginWithPassword, getStoredPassword, fetchAuthInfo } from '../services/authService';
import { ThemeToggle } from './ThemeToggle';
import { ThemeMode } from '../types';

interface LoginPageProps {
  onLoginSuccess: () => void;
  workerUrl?: string;
  apiToken?: string;
  themeMode?: ThemeMode;
  setThemeMode?: (mode: ThemeMode) => void;
  isDark?: boolean;
  systemIsDark?: boolean;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLoginSuccess,
  workerUrl,
  apiToken,
  themeMode = 'system',
  setThemeMode,
  isDark = false,
  systemIsDark = false,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasCustomPassword, setHasCustomPassword] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    async function checkStatus() {
      try {
        const info = await fetchAuthInfo(workerUrl, apiToken);
        if (active) {
          setHasCustomPassword(info.hasCustomPassword);
        }
      } catch {
        if (active) {
          const currentStored = getStoredPassword();
          setHasCustomPassword(currentStored !== 'admin');
        }
      }
    }
    checkStatus();
    return () => {
      active = false;
    };
  }, [workerUrl, apiToken]);

  const isDefaultPassword = !hasCustomPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setErrorMsg('请输入密码');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const res = await loginWithPassword(password, rememberMe, workerUrl, apiToken);
      if (res.success) {
        onLoginSuccess();
      } else {
        setErrorMsg(res.message || '密码不正确');
      }
    } catch (err) {
      setErrorMsg('登录失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 p-4 sm:p-6 font-sans transition-colors duration-200">
      
      {/* Top right theme toggle */}
      {setThemeMode && (
        <div className="absolute top-5 right-5 z-20">
          <ThemeToggle
            themeMode={themeMode}
            isDark={isDark}
            systemIsDark={systemIsDark}
            setThemeMode={setThemeMode}
          />
        </div>
      )}

      {/* Background Decorative Ambient Gradients */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-[#5c67f2]/15 dark:bg-indigo-500/20 rounded-full blur-3xl pointer-events-none animate-pulse" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-[#38bdf8]/15 dark:bg-cyan-500/20 rounded-full blur-3xl pointer-events-none animate-pulse" style={{ animationDelay: '1s' }} />

      {/* Main Glassmorphic Card */}
      <div className="w-full max-w-md relative z-10 bg-white/90 dark:bg-[#151c2c]/90 backdrop-blur-xl border border-slate-200/80 dark:border-slate-800 rounded-3xl shadow-xl dark:shadow-2xl overflow-hidden p-6 sm:p-8 transition-all">
        
        {/* Top Header */}
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-tr from-[#5c67f2] to-[#818cf8] text-white font-extrabold text-xl shadow-lg shadow-indigo-500/25 mb-4 ring-4 ring-indigo-500/20">
            M
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-white tracking-tight">
            Mirha · HabitFlow
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-2 font-normal">
            请输入访问密码解锁自律看板与个人数据
          </p>
        </div>

        {/* Error Alert Message */}
        {errorMsg && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs flex items-start gap-2.5 animate-shake">
            <AlertCircle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold">{errorMsg}</p>
              {isDefaultPassword && (
                <button
                  type="button"
                  onClick={() => {
                    setPassword('admin');
                    setErrorMsg(null);
                  }}
                  className="mt-1 text-[#5c67f2] underline font-medium hover:text-indigo-600 transition-colors cursor-pointer"
                >
                  一键填入默认密码 (admin)
                </button>
              )}
            </div>
          </div>
        )}

        {/* Default Password Tip */}
        {isDefaultPassword && !errorMsg && (
          <div className="mb-5 p-3 rounded-xl bg-[#eeedfd] dark:bg-indigo-950/40 border border-indigo-200/60 dark:border-indigo-900/40 text-[#5c67f2] dark:text-indigo-300 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#5c67f2] shrink-0" />
              <span>初始默认密码为 <strong className="text-slate-900 dark:text-white bg-white dark:bg-slate-900/80 px-1.5 py-0.5 rounded font-mono">admin</strong></span>
            </div>
            <button
              type="button"
              onClick={() => setPassword('admin')}
              className="text-[#5c67f2] underline font-semibold hover:text-indigo-700 cursor-pointer text-xs"
            >
              自动填入
            </button>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              访问密码
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
                <KeyRound className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码..."
                autoFocus
                className="w-full pl-10 pr-11 py-3 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 focus:border-[#5c67f2] focus:ring-2 focus:ring-indigo-500/20 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 text-sm font-medium outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Cookie Remember Me Toggle */}
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 pt-1">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-[#5c67f2] focus:ring-[#5c67f2] bg-white dark:bg-slate-900 cursor-pointer"
              />
              <span>保持 30 天登录状态 (使用 Cookie)</span>
            </label>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-4 bg-[#5c67f2] hover:bg-[#4f5bd5] text-white font-extrabold text-sm rounded-xl shadow-lg shadow-indigo-500/25 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span>解锁进入系统</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
