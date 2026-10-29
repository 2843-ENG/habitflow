import React from 'react';
import { CheckCircle2, Heart, Cloud, Sparkles, ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-white border-t border-slate-200/80 py-10 px-4 sm:px-8 mt-16 text-xs text-slate-500">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* Col 1: Brand & Philosophy */}
          <div>
            <div className="flex items-center gap-2 text-slate-900">
              <div className="w-7 h-7 rounded-lg bg-emerald-600 flex items-center justify-center text-white">
                <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
              </div>
              <span className="text-base font-bold tracking-tight">HabitFlow 习惯追踪</span>
            </div>
            <p className="text-xs text-slate-500 mt-2 max-w-sm leading-relaxed">
              现代、优雅的习惯养成与数据分析系统。通过打卡反馈、连击成长与积分激励，陪伴你建立长效持久的好习惯。
            </p>
          </div>

          {/* Col 2: Core Features */}
          <div>
            <h4 className="text-xs font-bold text-slate-900 tracking-wide uppercase">核心设计原则</h4>
            <ul className="text-xs text-slate-500 space-y-1.5 mt-2.5">
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>微小起步：拆解阻力，让习惯每天轻松完成</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>正向反馈：打卡即获积分，连续达成倍率突破</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>自律犒赏：用汗水积分兑现生活中的真实美好</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>数据洞察：年轮热力图与趋势分析，记录每一步成长</span>
              </li>
            </ul>
          </div>

          {/* Col 3: Cloud & Deployment */}
          <div>
            <h4 className="text-xs font-bold text-slate-900 tracking-wide uppercase">云原生与数据自主</h4>
            <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
              本地零延迟优先，提供全量 JSON 备份与 D1 SQL 迁移脚本，一键无缝部署至 Cloudflare Pages & D1 分布式数据库。
            </p>
            <div className="mt-3 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 text-[11px] font-medium border border-sky-200/60">
                <Cloud className="w-3 h-3" />
                Cloudflare D1 Ready
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-medium border border-emerald-200/60">
                <ShieldCheck className="w-3 h-3" />
                数据完全私有
              </span>
            </div>
          </div>

        </div>

        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-400 text-[11px]">
          <div>HabitFlow · 习惯养成与数据追踪 © {new Date().getFullYear()}</div>
          <div>专注当下 · 步履不停 · 持续精进</div>
        </div>
      </div>
    </footer>
  );
};
