import { useState } from 'react';
import { ArrowRight, BookOpenCheck, History, ImageDown, Loader2, MessageCircleHeart, MessageSquareQuote, RefreshCw, ShieldAlert, Sparkles, X } from 'lucide-react';
import { EXTENDED_FACTCHECK_CASES } from '../data/extendedKnowledgeBase';
import { PRESET_CASES } from '../data/rumorKnowledgeBase';
import type { PresetCase, Verdict } from '../types/factcheck';
import { MascotCoach } from './MascotCoach';

interface RumorInputBenchProps {
  query: string;
  isRunning: boolean;
  isCompact?: boolean;
  activeVerdict: Verdict | null;
  recentQueries: string[];
  onQueryChange: (val: string) => void;
  onSubmit: (customQuery?: string) => void;
}

const SHORT_CHIP_LABELS: Record<string, string> = {
  'vinegar-vessels': '喝醋软化血管',
  'celery-stop-meds': '芹菜汁停降压药',
  'starve-cancer': '饿死癌细胞',
  'diabetes-porridge': '白粥红薯升糖',
  'overnight-water': '隔夜水致癌',
  'stroke-bloodletting': '脑梗扎指放血',
  'hypertension-monitor-salt': '低盐规律测压',
  'elderly-protein-exercise': '老人补蛋白防摔',
  'msg-chicken-essence': '鸡精味精致癌',
  'microwave-cancer': '微波炉辐射',
  'fishbone-vinegar-rice': '鱼刺吞馒头',
  'bone-soup-calcium': '骨头汤补钙',
  'cold-antibiotics': '感冒吃头孢',
  'egg-cholesterol': '鸡蛋胆固醇',
  'soy-milk-breast-cancer': '豆浆乳腺癌',
  'phone-bedside-radiation': '手机放床头',
  'alkaline-body-soda': '苏打水碱性体质',
  'alcohol-blush-tea': '喝酒脸红浓茶',
  'teeth-cleaning-gaps': '洗牙牙缝变大',
  'lard-vs-veggie-oil': '猪油比植物油好',
  'spinach-iron': '菠菜红枣补铁',
  'fever-sweat-alcohol': '发烧捂汗退烧',
  'leftover-veggies': '隔夜菜致癌',
  'black-sesame-hair': '黑芝麻黑发',
  'empty-stomach-milk': '空腹喝牛奶',
  'walking-knees': '暴走两万步',
  'flu-vaccine-elderly': '老人打流感疫苗',
  'daily-water-1500ml': '每日饮水1500ml',
  'grapefruit-bp-meds': '高血压吃柚子禁忌',
  'cephalosporin-alcohol': '吃头孢喝酒禁忌',
};

export function RumorInputBench({
  query,
  isRunning,
  isCompact = false,
  activeVerdict,
  recentQueries,
  onQueryChange,
  onSubmit,
}: RumorInputBenchProps) {
  const [batchIndex, setBatchIndex] = useState(0);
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

  // Interleave red rumors & blue science into compact 5-item single-row batches,
  // prioritizing flagship nursing clinical safety cases (grapefruit + BP meds, cephalosporin + alcohol) first
  const PRIORITY_RUMOR_IDS = ['grapefruit-bp-meds', 'vinegar-vessels', 'cephalosporin-alcohol', 'celery-stop-meds'];
  const rawRumors = [...PRESET_CASES, ...EXTENDED_FACTCHECK_CASES].filter(
    (p) => p.expectedVerdict === 'rumor',
  );
  const allRumors = [
    ...PRIORITY_RUMOR_IDS.map((id) => rawRumors.find((r) => r.id === id)).filter(
      (r): r is PresetCase => Boolean(r),
    ),
    ...rawRumors.filter((r) => !PRIORITY_RUMOR_IDS.includes(r.id)),
  ];
  const allSciences = [...PRESET_CASES, ...EXTENDED_FACTCHECK_CASES].filter(
    (p) => p.expectedVerdict === 'science',
  );
  const totalBatches = Math.ceil(allRumors.length / 4);
  const batchRumors = allRumors.slice(batchIndex * 4, batchIndex * 4 + 4);
  const batchScience = allSciences[batchIndex % allSciences.length];
  const singleRowPresets: PresetCase[] = [
    ...batchRumors.slice(0, 2),
    ...(batchScience ? [batchScience] : []),
    ...batchRumors.slice(2, 4),
  ];

  const mascotMood = isRunning
    ? 'checking'
    : isRumor
      ? 'rumor'
      : isScience
        ? 'science'
        : 'welcome';

  const mascotMessage = isRunning
    ? '护小青正在翻权威资料核对，顺便帮你写不吵架的话术…'
    : isRumor
      ? '警报！这条养生帖很坑人，快滑下去复制【高情商嘴替】温柔拦住爸妈！'
      : isScience
        ? '太棒啦！这次爸妈转的是真科普，快发句高情商夸夸给他们点个赞👍'
        : '把群里那句话贴下面，顺便点个「高血压吃柚子」先试试手感👇';

  // Native-app compact single-row search bar once a query has started (reclaims ~210px vertical space!)
  if (isCompact) {
    return (
      <section className="mx-auto max-w-5xl">
        <form onSubmit={handleFormSubmit} className="relative">
          <div
            className={`flex items-center gap-2 rounded-2xl border bg-white px-3 py-1.5 shadow-2xs transition-all ${
              isRumor
                ? 'border-[#FECACA] focus-within:border-[#D92D20] focus-within:ring-2 focus-within:ring-[#D92D20]/10'
                : 'border-[#E6E3DC] focus-within:border-[#0B5AA2] focus-within:ring-2 focus-within:ring-[#0B5AA2]/10'
            }`}
          >
            <MessageSquareQuote className="h-4 w-4 shrink-0 text-[#0B5AA2]" />
            <input
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="换一句继续查，例如：喝醋软化血管…"
              className="min-w-0 flex-1 bg-transparent py-1 text-sm text-[#14181F] placeholder:text-[#94A3B8] focus:outline-none"
            />
            {query && !isRunning && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                className="rounded-md p-1 text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#475569]"
                aria-label="清空输入"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="submit"
              disabled={!query.trim() || isRunning}
              className={`inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-xl px-3 text-xs font-extrabold text-white transition active:scale-[0.97] disabled:opacity-50 ${
                isRumor
                  ? 'bg-[#D92D20] hover:bg-[#B91C1C]'
                  : 'bg-[#0B5AA2] hover:bg-[#063B70]'
              }`}
            >
              {isRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <>
                  <span>再查</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-4xl">
      {/* Compact, Airy Mobile Hero — Mouthpiece First, HMC Evidence as Trust Endorsement */}
      <div className="mb-3 text-center sm:mb-4">
        <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#BFDBFE] bg-[#EEF6FC] px-3 py-0.5 text-[11px] font-bold text-[#063B70] sm:text-xs">
          <Sparkles className="h-3 w-3 text-[#0B5AA2]" />
          <span>杭州医学院循证 · 专治家族群养生坑</span>
        </div>
        <h1 className="text-[22px] font-black leading-[1.28] tracking-tight text-[#0F172A] text-balance sm:text-3xl">
          爸妈又转养生帖？
          <br className="sm:hidden" />
          <span className="sm:ml-1">1 秒生成</span>
          <span
            className={
              isRumor
                ? 'text-[#D92D20] theme-surface-transition'
                : 'text-[#0B5AA2] theme-surface-transition'
            }
          >
            不吵架的亲情嘴替
          </span>
        </h1>
        <p className="mt-1.5 text-[11px] font-medium text-[#525B6B] sm:text-xs">
          查完直接发：微信嘴替 · 长辈大字图 · 慢速念给爸妈听
        </p>
      </div>

      {/* Mascot Coach Speech Bubble */}
      <div className="mb-3">
        <MascotCoach mood={mascotMood} message={mascotMessage} compact />
      </div>

      {/* Family Group Input Bench (16px font prevents iOS Safari auto-zoom) */}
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
              placeholder="贴进爸妈转的话，比如：吃柚子影响降压药吗？"
              className="w-full resize-none bg-transparent text-base leading-snug text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
            />
            {query && !isRunning && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                className="mt-0.5 rounded-lg p-1 text-[#94A3B8] transition hover:bg-[#F1F5F9] hover:text-[#475569]"
                aria-label="清空输入"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-2 flex items-center justify-end gap-2 border-t border-[#F1F5F9] pt-2">
            <button
              type="submit"
              disabled={!query.trim() || isRunning}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-white shadow-xs transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:text-sm ${
                isRumor
                  ? 'bg-[#D92D20] hover:bg-[#B91C1C]'
                  : 'bg-[#0B5AA2] hover:bg-[#063B70]'
              }`}
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>查证 & 写话术…</span>
                </>
              ) : (
                <>
                  <span>嘴替帮我回</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Single-Row Horizontal Swipeable Quick-Try Rail (~42px total height!) */}
      <div className="mt-2.5 flex items-center gap-1.5">
        <div className="no-scrollbar flex flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
          <span className="shrink-0 text-[11px] font-bold text-[#64748B]">试试：</span>
          {singleRowPresets.map((preset) => {
            const isRed = preset.expectedVerdict === 'rumor';
            const isSelected = query === preset.query;
            const label = SHORT_CHIP_LABELS[preset.id] ?? preset.shortTitle.slice(0, 8);
            return (
              <button
                key={preset.id}
                type="button"
                disabled={isRunning}
                onClick={() => handlePresetClick(preset)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap transition active:scale-[0.97] disabled:opacity-50 ${
                  isSelected
                    ? isRed
                      ? 'border-[#D92D20] bg-[#FEF2F2] text-[#991B1B]'
                      : 'border-[#0B5AA2] bg-[#EEF6FC] text-[#063B70]'
                    : 'border-[#E2E8F0] bg-white text-[#334155] hover:border-[#BFDBFE] hover:bg-[#F8FAFC]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    isRed ? 'bg-[#D92D20]' : 'bg-[#0B5AA2]'
                  }`}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={isRunning}
          onClick={() => setBatchIndex((prev) => (prev + 1) % totalBatches)}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#EEF6FC] px-2.5 text-[11px] font-bold text-[#0B5AA2] transition hover:bg-[#DBEAFE] active:scale-[0.97]"
          aria-label="换一批热门话题"
        >
          <RefreshCw className="h-3 w-3" />
          <span>换一批</span>
        </button>
      </div>

      {/* Compact 1-Line Recent History Rail (only if user has searched) */}
      {recentQueries.length > 0 && (
        <div className="no-scrollbar mt-1.5 flex items-center gap-1.5 overflow-x-auto">
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-[#94A3B8]">
            <History className="h-3 w-3" />
            <span>最近：</span>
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
              className="max-w-[140px] shrink-0 truncate rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-medium text-[#475569] transition hover:bg-[#EEF6FC] hover:text-[#063B70]"
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {/* First-Screen Value Preview (fills bottom mobile viewport with zero clutter + 1-tap flagship demo) */}
      <div className="mt-4 space-y-2.5">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-[#E6E3DC] bg-white p-2.5 text-center shadow-2xs">
            <div className="mx-auto mb-1 flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF5FB] text-[#0B5AA2]">
              <MessageCircleHeart className="h-4 w-4" />
            </div>
            <div className="text-[11px] font-extrabold text-[#14181F]">3 风格嘴替</div>
            <div className="mt-0.5 text-[10px] text-[#64748B]">轻点气泡即复制</div>
          </div>
          <div className="rounded-xl border border-[#E6E3DC] bg-white p-2.5 text-center shadow-2xs">
            <div className="mx-auto mb-1 flex h-7 w-7 items-center justify-center rounded-lg bg-[#FDF2F2] text-[#C81E1E]">
              <ImageDown className="h-4 w-4" />
            </div>
            <div className="text-[11px] font-extrabold text-[#14181F]">长辈大字图</div>
            <div className="mt-0.5 text-[10px] text-[#64748B]">无术语一眼看懂</div>
          </div>
          <div className="rounded-xl border border-[#E6E3DC] bg-white p-2.5 text-center shadow-2xs">
            <div className="mx-auto mb-1 flex h-7 w-7 items-center justify-center rounded-lg bg-[#F0FDF4] text-[#15803D]">
              <BookOpenCheck className="h-4 w-4" />
            </div>
            <div className="text-[11px] font-extrabold text-[#14181F]">3 篇真原文</div>
            <div className="mt-0.5 text-[10px] text-[#64748B]">卫健委/央视/丁香</div>
          </div>
        </div>

        <button
          type="button"
          disabled={isRunning}
          onClick={() => {
            const flagship = allRumors[0];
            if (flagship) handlePresetClick(flagship);
          }}
          className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-[#F8CACA]/90 bg-gradient-to-r from-[#FDF2F2] via-white to-[#EEF5FB]/60 p-3 text-left shadow-2xs transition hover:border-[#D92D20]/50 active:scale-[0.99]"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#D92D20] px-2 py-0.5 text-[10px] font-extrabold text-white">
                <ShieldAlert className="h-3 w-3" />
                护理临床高危示范
              </span>
              <span className="text-[10px] font-semibold text-[#64748B]">0.1s 瞬出</span>
            </div>
            <p className="mt-1 truncate text-xs font-extrabold text-[#14181F]">
              “吃降压药期间吃西柚”怎么劝才不吵架？
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[#525B6B]">
              看高危电话提醒 · 温柔微信气泡 · 3 篇权威原文 · 大字海报
            </p>
          </div>
          <span className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-xl bg-white px-2.5 text-[11px] font-extrabold text-[#C81E1E] ring-1 ring-[#F8CACA] transition group-hover:bg-[#C81E1E] group-hover:text-white">
            <span>试一试</span>
            <ArrowRight className="h-3 w-3" />
          </span>
        </button>
      </div>
    </section>
  );
}
