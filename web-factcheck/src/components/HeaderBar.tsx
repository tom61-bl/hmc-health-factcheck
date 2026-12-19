import { Award, ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react';
import type { ApiConfig, Verdict } from '../types/factcheck';

interface HeaderBarProps {
  activeVerdict: Verdict | null;
  apiConfig: ApiConfig;
  guardedCount: number;
  onOpenCompliance: () => void;
  onResetHome: () => void;
}

function getRankTitle(count: number): string {
  if (count >= 5) return '杭医清朗卫士';
  if (count >= 2) return '家族群守护官';
  return '护谣萌新';
}

export function HeaderBar({
  activeVerdict,
  apiConfig,
  guardedCount,
  onOpenCompliance,
  onResetHome,
}: HeaderBarProps) {
  const isRumor = activeVerdict === 'rumor';
  const isScience = activeVerdict === 'science';
  const rankTitle = getRankTitle(guardedCount);

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md theme-surface-transition ${
        isRumor
          ? 'border-[#FECACA] bg-white/95'
          : isScience
            ? 'border-[#BFDBFE] bg-white/95'
            : 'border-[#E2E8F0] bg-white/92'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3.5 sm:h-16 sm:px-6">
        {/* Left: Official HMC Logo + Brand */}
        <button
          type="button"
          onClick={onResetHome}
          className="group flex min-w-0 items-center gap-2.5 text-left focus:outline-none sm:gap-3"
          aria-label="返回首页"
        >
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white p-0.5 ring-1 ring-[#E2E8F0] shadow-xs transition-transform group-hover:scale-105 sm:h-10 sm:w-10">
            <img
              src="./assets/hmc-logo.png"
              alt="杭州医学院官方校徽"
              className="h-8 w-8 object-contain sm:h-9 sm:w-9"
            />
          </div>
          <div className="hidden h-7 w-px bg-[#CBD5E1] sm:block" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="truncate text-base font-black tracking-tight text-[#063B70] sm:text-xl">
                “护”眼识谣
              </span>
              <span
                className={`hidden rounded-full px-2 py-0.5 text-[11px] font-bold sm:inline-flex theme-surface-transition ${
                  isRumor
                    ? 'bg-[#FEF2F2] text-[#D92D20] ring-1 ring-[#FECACA]'
                    : 'bg-[#EEF6FC] text-[#0B5AA2] ring-1 ring-[#BFDBFE]'
                }`}
              >
                {isRumor ? '警示红 · 谣言拦截' : isScience ? '杭医蓝 · 科学可信' : '00后亲情嘴替'}
              </span>
            </div>
            <p className="hidden text-xs text-[#475569] md:block">
              杭州医学院护理专业 · 双智能体循证识谣与家族群高情商沟通
            </p>
          </div>
        </button>

        {/* Right: Guarded Family Medal + Engine & Compliance */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            className="inline-flex items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-bold text-[#92400E] sm:px-3 sm:text-xs"
            title={`当前称号：${rankTitle}`}
          >
            <Award className="h-3.5 w-3.5 text-[#D97706]" />
            <span className="hidden sm:inline">{rankTitle} ·</span>
            <span>护家 ×{guardedCount}</span>
          </div>

          <button
            type="button"
            onClick={onOpenCompliance}
            className="hidden items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#334155] transition hover:border-[#0B5AA2]/40 hover:bg-[#EEF6FC] hover:text-[#063B70] sm:inline-flex"
          >
            {apiConfig.mode === 'live' && apiConfig.apiKey ? (
              <>
                <Sparkles className="h-3.5 w-3.5 text-[#0B5AA2]" />
                <span>在线 API</span>
              </>
            ) : (
              <>
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#0B5AA2]" />
                <span>内置循证</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCompliance}
            className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EEF6FC] px-2.5 py-1.5 text-[11px] font-bold text-[#063B70] transition hover:bg-[#DBEAFE] sm:px-3 sm:text-xs"
            aria-label="AI 合规与引擎配置"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#0B5AA2]" />
            <span className="hidden sm:inline">AI 合规与提示词</span>
            <span className="sm:hidden">设置</span>
          </button>
        </div>
      </div>
    </header>
  );
}
