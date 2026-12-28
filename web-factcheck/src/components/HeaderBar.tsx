import { ShieldCheck } from 'lucide-react';
import type { Verdict } from '../types/factcheck';

interface HeaderBarProps {
  activeVerdict: Verdict | null;
  onOpenCompliance: () => void;
  onResetHome: () => void;
}

export function HeaderBar({
  activeVerdict,
  onOpenCompliance,
  onResetHome,
}: HeaderBarProps) {
  const isRumor = activeVerdict === 'rumor';
  const isScience = activeVerdict === 'science';

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md theme-surface-transition ${
        isRumor
          ? 'border-[#F8CACA] bg-[#FDF8F6]/95'
          : isScience
            ? 'border-[#C5DCF2] bg-[#F7FAFD]/95'
            : 'border-[#E6E3DC] bg-[#F9F8F6]/92'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4 sm:h-15 sm:px-6">
        {/* Left: Official HMC Logo + Brand */}
        <button
          type="button"
          onClick={onResetHome}
          className="group flex min-w-0 items-center gap-2.5 text-left focus:outline-none"
          aria-label="返回首页"
        >
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white p-0.5 ring-1 ring-[#E6E3DC] transition-transform group-hover:scale-105">
            <img
              src="./assets/hmc-logo.png"
              alt="杭州医学院官方校徽"
              className="h-8 w-8 object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-base font-black tracking-tight text-[#063B70] sm:text-lg">
                “护”眼识谣
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold sm:text-[11px] theme-surface-transition ${
                  isRumor
                    ? 'bg-[#FDF2F2] text-[#C81E1E] ring-1 ring-[#F8CACA]'
                    : isScience
                      ? 'bg-[#EEF5FB] text-[#0B5AA2] ring-1 ring-[#C5DCF2]'
                      : 'bg-white text-[#525B6B] ring-1 ring-[#E6E3DC]'
                }`}
              >
                {isRumor ? '高危别信' : isScience ? '科学可信' : '医学院循证'}
              </span>
            </div>
          </div>
        </button>

        {/* Right: Single Minimal Compliance & Info Button (no vanity badges, no scary dev jargon) */}
        <button
          type="button"
          onClick={onOpenCompliance}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E6E3DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#525B6B] transition hover:border-[#0B5AA2]/40 hover:text-[#063B70]"
          aria-label="关于与循证依据"
        >
          <ShieldCheck className="h-3.5 w-3.5 text-[#0B5AA2]" />
          <span>关于 & 依据</span>
        </button>
      </div>
    </header>
  );
}
