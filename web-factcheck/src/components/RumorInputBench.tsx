import { useState } from 'react';
import { ArrowRight, Flame, History, Loader2, MessageSquareQuote, RefreshCw, Sparkles, Target, X } from 'lucide-react';
import { EXTENDED_FACTCHECK_CASES } from '../data/extendedKnowledgeBase';
import { PRESET_CASES } from '../data/rumorKnowledgeBase';
import type { PresetCase, Verdict } from '../types/factcheck';
import { MascotCoach } from './MascotCoach';

interface RumorInputBenchProps {
  query: string;
  isRunning: boolean;
  activeVerdict: Verdict | null;
  recentQueries: string[];
  onQueryChange: (val: string) => void;
  onSubmit: (customQuery?: string) => void;
  onOpenQuiz: () => void;
}

export function RumorInputBench({
  query,
  isRunning,
  activeVerdict,
  recentQueries,
  onQueryChange,
  onSubmit,
  onOpenQuiz,
}: RumorInputBenchProps) {
  const isRumor = activeVerdict === 'rumor';
  const isScience = activeVerdict === 'science';

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || isRunning) return;
    onSubmit(query.trim());
  };

  const handlePresetClick = (preset: PresetCase) => {
    if (isRunning) return;
    onQueryChange(preset.query);
    onSubmit(preset.query);
  };

  const [presetPage, setPresetPage] = useState(0);
  const allRumors = [...PRESET_CASES, ...EXTENDED_FACTCHECK_CASES].filter(
    (p) => p.expectedVerdict === 'rumor',
  );
  const allSciences = [...PRESET_CASES, ...EXTENDED_FACTCHECK_CASES].filter(
    (p) => p.expectedVerdict === 'science',
  );
  const totalPages = Math.ceil(allRumors.length / 6);
  const rumorPresets = allRumors.slice(presetPage * 6, presetPage * 6 + 6);
  const sciencePresets = allSciences.slice(
    (presetPage * 2) % allSciences.length,
    ((presetPage * 2) % allSciences.length) + 2,
  );

  const mascotMood = isRunning
    ? 'checking'
    : isRumor
      ? 'rumor'
      : isScience
        ? 'science'
        : 'welcome';

  const mascotMessage = isRunning
    ? '护小青正在翻国家卫健委指南，顺便帮你琢磨怎么说不伤爸妈面子…'
    : isRumor
      ? '警报！这条养生帖很坑人，快滑下去复制【高情商嘴替】温柔拦住爸妈！'
      : isScience
        ? '太棒啦！这次爸妈转的是真科普，快发句高情商夸夸给他们点个赞👍'
        : '爸妈又往《相亲相爱一家人》转养生神文了？丢给我，3 秒生成不吵架的【亲情嘴替】+ 大字辟谣卡！';

  return (
    <section className="mx-auto max-w-4xl">
      {/* Relatable Youth Hero */}
      <div className="mb-4 text-center sm:mb-5">
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EEF6FC] px-3 py-1 text-[11px] font-bold text-[#063B70] sm:text-xs">
          <Sparkles className="h-3.5 w-3.5 text-[#0B5AA2]" />
          <span>第九届全国大学生网络文化节 · 专治家族群养生谣言</span>
        </div>
        <h1 className="text-[22px] font-black leading-tight tracking-tight text-[#0F172A] sm:text-3xl">
          不吵架劝住爸妈的
          <span
            className={
              isRumor
                ? 'ml-1 text-[#D92D20] theme-surface-transition'
                : 'ml-1 text-[#0B5AA2] theme-surface-transition'
            }
          >
            高情商亲情嘴替
          </span>
        </h1>
        <p className="mx-auto mt-1.5 max-w-2xl text-xs leading-relaxed text-[#475569] sm:text-sm">
          杭州医学院护理循证指南兜底，既拆穿伪科学，更帮你把“硬邦邦的辟谣”翻译成爸妈爱听的话和大字图。
        </p>
      </div>

      {/* Mascot Coach Speech Bubble + 10s Quiz Quick Entry */}
      <div className="mb-3.5 space-y-2">
        <MascotCoach mood={mascotMood} message={mascotMessage} />
        <button
          type="button"
          onClick={onOpenQuiz}
          className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-gradient-to-r from-[#FFFBEB] to-white px-3.5 py-2 text-left text-xs font-extrabold text-[#92400E] shadow-2xs transition hover:border-[#F59E0B] active:scale-[0.99]"
        >
          <span className="flex items-center gap-1.5">
            <Target className="h-4 w-4 shrink-0 text-[#D97706]" />
            <span>🎯 10 秒挑战：测测你的「家族群防谣段位」（3 题快问快答）</span>
          </span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#D97706]" />
        </button>
      </div>

      {/* Family Group Emergency Input Bench (16px font prevents iOS Safari auto-zoom) */}
      <form onSubmit={handleFormSubmit} className="relative">
        <div
          className={`rounded-2xl border bg-white p-2.5 shadow-sm transition-all sm:p-3 ${
            isRumor
              ? 'border-[#FECACA] focus-within:border-[#D92D20] focus-within:ring-4 focus-within:ring-[#D92D20]/10'
              : 'border-[#CBD5E1] focus-within:border-[#0B5AA2] focus-within:ring-4 focus-within:ring-[#0B5AA2]/10'
          }`}
        >
          <div className="flex items-start gap-2">
            <MessageSquareQuote className="mt-1 h-5 w-5 shrink-0 text-[#0B5AA2]" />
            <textarea
              rows={2}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  if (query.trim() && !isRunning) {
                    onSubmit(query.trim());
                  }
                }
              }}
              placeholder="粘贴爸妈刚转进群里的健康说法，例如：喝醋能软化血管，每天早晚喝两勺陈醋…"
              className="w-full resize-none bg-transparent text-base leading-relaxed text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
            />
            {query && !isRunning && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                className="mt-0.5 rounded-lg p-1.5 text-[#94A3B8] transition hover:bg-[#F1F5F9] hover:text-[#475569]"
                aria-label="清空输入"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-2.5 flex flex-col gap-2.5 border-t border-[#F1F5F9] pt-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center justify-center gap-4 text-xs text-[#64748B] sm:justify-start">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#D92D20]" />
                谣言切警示红
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#0B5AA2]" />
                科学亮杭医蓝
              </span>
            </div>

            <button
              type="submit"
              disabled={!query.trim() || isRunning}
              className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold text-white shadow-xs transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto ${
                isRumor
                  ? 'bg-[#D92D20] hover:bg-[#B91C1C]'
                  : 'bg-[#0B5AA2] hover:bg-[#063B70]'
              }`}
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>正在生成亲情嘴替…</span>
                </>
              ) : (
                <>
                  <span>一键识谣 + 生成嘴替</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Recent History Pills (App-like quick replay) */}
      {recentQueries.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#64748B]">
            <History className="h-3 w-3" />
            <span>最近查过：</span>
          </span>
          {recentQueries.map((item) => (
            <button
              key={item}
              type="button"
              disabled={isRunning}
              onClick={() => {
                onQueryChange(item);
                onSubmit(item);
              }}
              className="max-w-[180px] truncate rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#475569] transition hover:border-[#BFDBFE] hover:bg-[#EEF6FC] hover:text-[#063B70]"
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {/* 8 One-Click Preset Capsules: Mobile-friendly wrap & touch targets */}
      <div className="mt-3.5 space-y-2.5">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 text-xs font-bold text-[#991B1B]">
              <Flame className="h-3.5 w-3.5 text-[#D92D20]" />
              <span>家族群高频坑爹谣言（库内共 {allRumors.length + allSciences.length} 大专题，点一下测红态）：</span>
            </div>
            <button
              type="button"
              disabled={isRunning}
              onClick={() => setPresetPage((prev) => (prev + 1) % totalPages)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E2E8F0] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0B5AA2] transition hover:border-[#BFDBFE] hover:bg-[#EEF6FC]"
            >
              <RefreshCw className="h-3 w-3" />
              <span>换一批热谣</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {rumorPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isRunning}
                onClick={() => handlePresetClick(preset)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-[0.98] disabled:opacity-50 ${
                  query === preset.query
                    ? 'border-[#D92D20] bg-[#FEF2F2] text-[#991B1B] shadow-2xs'
                    : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#FECACA] hover:bg-[#FEF2F2]/70 hover:text-[#991B1B]'
                }`}
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#D92D20]" />
                <span>{preset.shortTitle}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center gap-1 text-xs font-bold text-[#063B70]">
            <Sparkles className="h-3.5 w-3.5 text-[#0B5AA2]" />
            <span>值得夸夸爸妈的真科普（点一下测蓝态）：</span>
          </div>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {sciencePresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isRunning}
                onClick={() => handlePresetClick(preset)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition active:scale-[0.98] disabled:opacity-50 ${
                  query === preset.query
                    ? 'border-[#0B5AA2] bg-[#EEF6FC] text-[#063B70] shadow-2xs'
                    : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#BFDBFE] hover:bg-[#EEF6FC]/80 hover:text-[#063B70]'
                }`}
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#0B5AA2]" />
                <span>{preset.shortTitle}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
