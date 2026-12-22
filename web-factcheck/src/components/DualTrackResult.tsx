import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  HelpCircle,
  ImageDown,
  MessageCircleHeart,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Stethoscope,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { CardPosterMode, ClaimStatus, FactCheckResult, WeChatStyleKey } from '../types/factcheck';
import { MascotAvatar } from './MascotCoach';

interface DualTrackResultProps {
  result: FactCheckResult;
  onOpenCardModal: (initialMode?: CardPosterMode) => void;
  onOpenApiModal: () => void;
  onCopySuccess: () => void;
}

function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  if (status === 'false') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-bold text-[#D92D20] ring-1 ring-[#FECACA]">
        <XCircle className="h-3.5 w-3.5" />
        伪科学
      </span>
    );
  }
  if (status === 'misleading') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FEF2F2] px-2.5 py-0.5 text-xs font-bold text-[#B91C1C] ring-1 ring-[#FECACA]">
        <AlertTriangle className="h-3.5 w-3.5" />
        严重误导
      </span>
    );
  }
  if (status === 'true') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EEF6FC] px-2.5 py-0.5 text-xs font-bold text-[#0B5AA2] ring-1 ring-[#BFDBFE]">
        <CheckCircle2 className="h-3.5 w-3.5" />
        科学属实
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-bold text-[#B45309] ring-1 ring-[#FDE68A]">
      <HelpCircle className="h-3.5 w-3.5" />
      待核实
    </span>
  );
}

export function DualTrackResult({
  result,
  onOpenCardModal,
  onOpenApiModal,
  onCopySuccess,
}: DualTrackResultProps) {
  const [selectedStyle, setSelectedStyle] = useState<WeChatStyleKey>('affectionate');
  const [chatCompareMode, setChatCompareMode] = useState<'eq' | 'blunt'>('eq');
  const [mobileTab, setMobileTab] = useState<'mouthpiece' | 'evidence'>('mouthpiece');
  const [copied, setCopied] = useState(false);
  const [highlightedSourceId, setHighlightedSourceId] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [result.query]);

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const spokenText = `${result.verdictBadge}。${result.verdictHeadline}。长辈请记住这三句话：第一，${result.cardSummaryPoints[0] ?? ''}；第二，${result.cardSummaryPoints[1] ?? ''}；第三，${result.cardSummaryPoints[2] ?? ''}。杭州医学院护理青年温馨提醒，科普仅供参考，具体诊疗请遵医嘱。`;
    const utter = new SpeechSynthesisUtterance(spokenText);
    utter.lang = 'zh-CN';
    utter.rate = 0.88; // Elderly-friendly clear pace
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const isRumor = result.verdict === 'rumor';
  const isScience = result.verdict === 'science';
  const activeReply = result.wechatReplies[selectedStyle];

  const handleCopyWeChat = async () => {
    try {
      await navigator.clipboard.writeText(activeReply.message);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = activeReply.message;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    onCopySuccess();
    setTimeout(() => setCopied(false), 2400);
  };

  const handleCitationClick = (sourceId: number) => {
    setMobileTab('evidence');
    setHighlightedSourceId(sourceId);
    setTimeout(() => {
      const el = document.getElementById(`authority-source-${sourceId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 60);
    setTimeout(() => {
      setHighlightedSourceId((prev) => (prev === sourceId ? null : prev));
    }, 2400);
  };

  const renderAnalysisWithCitations = (text: string) => {
    const parts = text.split(/(\[\d+\])/g);
    return parts.map((part, idx) => {
      const match = part.match(/^\[(\d+)\]$/);
      if (match) {
        const sourceId = Number(match[1]);
        return (
          <button
            key={idx}
            type="button"
            onClick={() => handleCitationClick(sourceId)}
            className="mx-0.5 inline-flex h-5 min-w-5 -translate-y-0.5 items-center justify-center rounded-md bg-[#EEF6FC] px-1.5 text-[11px] font-bold text-[#0B5AA2] ring-1 ring-[#BFDBFE] transition hover:bg-[#0B5AA2] hover:text-white"
            title={`查看权威出处 [${sourceId}]`}
          >
            {sourceId}
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const styleOptions: WeChatStyleKey[] = ['affectionate', 'nursing', 'metaphor'];

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32 }}
      className="mx-auto mt-5 max-w-6xl space-y-4 sm:mt-6 sm:space-y-5"
      data-verdict={result.verdict}
    >
      {/* 1. Top Conclusion-First Red / Blue Dynamic Hero Banner */}
      <div
        className={`relative overflow-hidden rounded-2xl p-4 text-white shadow-md sm:p-6 theme-surface-transition ${
          isRumor
            ? 'bg-gradient-to-r from-[#991B1B] via-[#D92D20] to-[#DC2626]'
            : isScience
              ? 'bg-gradient-to-r from-[#063B70] via-[#0B5AA2] to-[#0284C7]'
              : 'bg-gradient-to-r from-[#78350F] via-[#B45309] to-[#D97706]'
        }`}
      >
        <div className="pointer-events-none absolute -top-12 -right-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
        <div className="relative flex flex-col justify-between gap-3.5 md:flex-row md:items-center">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="shrink-0 rounded-2xl bg-white/95 p-1 shadow-md">
              <MascotAvatar
                mood={isRumor ? 'rumor' : isScience ? 'science' : 'thinking'}
                size={60}
                framed={false}
              />
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold tracking-wide backdrop-blur-xs">
                  {isRumor ? (
                    <ShieldAlert className="h-4 w-4" />
                  ) : isScience ? (
                    <ShieldCheck className="h-4 w-4" />
                  ) : (
                    <HelpCircle className="h-4 w-4" />
                  )}
                  <span>{result.verdictBadge}</span>
                </span>
                <span className="rounded-full bg-black/15 px-2.5 py-1 text-[11px] font-semibold sm:text-xs">
                  {result.riskLabel}
                </span>
                <span className="rounded-full bg-black/15 px-2.5 py-1 text-[11px] font-medium sm:text-xs">
                  {result.category}
                </span>
              </div>

              <h2 className="text-base font-black leading-snug sm:text-2xl">
                {result.verdictHeadline}
              </h2>
              {result.verdict === 'uncertain' && (
                <button
                  type="button"
                  onClick={onOpenApiModal}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-[#92400E] shadow-sm transition hover:bg-[#FFFBEB]"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>🔑 10 秒免费接入智谱联网，查任意冷门题</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleToggleSpeech}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/40 bg-black/20 px-3 py-2 text-xs font-extrabold text-white backdrop-blur-xs transition hover:bg-black/30 sm:flex-none sm:px-3.5 sm:text-sm"
              aria-label="适老化语音播报"
            >
              {isSpeaking ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>停止播报</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4" />
                  <span>语音念给爸妈听</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenCardModal('elder')}
              className="hidden min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-extrabold shadow-sm transition hover:scale-[1.02] active:scale-[0.99] lg:inline-flex"
              style={{ color: isRumor ? '#D92D20' : isScience ? '#063B70' : '#92400E' }}
            >
              <ImageDown className="h-4 w-4" />
              <span>{isRumor ? '长辈大字卡' : '长辈科普卡'}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCardModal('youth')}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/40 bg-white/15 px-3 py-2 text-xs font-extrabold text-white backdrop-blur-xs transition hover:bg-white/25 sm:px-4 sm:text-sm"
            >
              <Flame className="h-4 w-4" />
              <span>晒护谣战报</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile-Only Sticky Segmented Switcher (Mouthpiece First for Phones!) */}
      <div className="sticky top-[57px] z-20 rounded-xl border border-[#E2E8F0] bg-white/95 p-1 shadow-xs backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setMobileTab('mouthpiece')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-extrabold transition ${
              mobileTab === 'mouthpiece'
                ? 'bg-[#0B5AA2] text-white shadow-xs'
                : 'text-[#475569]'
            }`}
          >
            <MessageCircleHeart className="h-4 w-4" />
            <span>高情商亲情嘴替</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('evidence')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-extrabold transition ${
              mobileTab === 'evidence'
                ? 'bg-[#0B5AA2] text-white shadow-xs'
                : 'text-[#475569]'
            }`}
          >
            <BookOpenCheck className="h-4 w-4" />
            <span>循证报告（{result.atomicClaims.length} 论断）</span>
          </button>
        </div>
      </div>

      {/* 2. Dual-Track Workspace: Desktop Side-by-Side / Mobile Tabbed */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN (Desktop) / Tab 2 (Mobile): Agent 1 — 求真·循证核查报告 */}
        <div
          className={`space-y-4 sm:space-y-5 lg:col-span-7 lg:block ${
            mobileTab === 'evidence' ? 'block' : 'hidden'
          }`}
        >
          {/* Atomic Claims Decomposition Card */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-4">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                    isRumor ? 'bg-[#FEF2F2] text-[#D92D20]' : 'bg-[#EEF6FC] text-[#0B5AA2]'
                  }`}
                >
                  <BookOpenCheck className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A] sm:text-base">
                    求真 · 循证要点拆解
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    {result.matchNote ?? `Agent 1 拆解 ${result.atomicClaims.length} 条核验要点`}
                  </p>
                </div>
              </div>
              <span className="hidden rounded-md bg-[#F1F5F9] px-2 py-1 text-[11px] font-semibold text-[#475569] sm:inline-block">
                OpenFactVerification 范式
              </span>
            </div>

            <div className="space-y-3">
              {result.atomicClaims.map((claim, idx) => {
                const claimIsFalse = claim.status === 'false' || claim.status === 'misleading';
                const claimIsTrue = claim.status === 'true';

                return (
                  <div
                    key={claim.id}
                    className={`rounded-xl border p-3.5 transition ${
                      claimIsFalse
                        ? 'border-[#FECACA] bg-[#FEF2F2]/60'
                        : claimIsTrue
                          ? 'border-[#BFDBFE] bg-[#EEF6FC]/60'
                          : 'border-[#FDE68A] bg-[#FFFBEB]/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="flex-1 text-sm font-bold text-[#0F172A]">
                        <span className="mr-1.5 text-xs font-extrabold text-[#64748B]">
                          论断 {idx + 1}
                        </span>
                        <span>{claim.text}</span>
                      </p>
                      <ClaimStatusBadge status={claim.status} />
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                      {claim.explanation}
                    </p>
                    {claim.citationIds.length > 0 && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <span className="text-[11px] text-[#64748B]">依据来源：</span>
                        {claim.citationIds.map((cid) => (
                          <button
                            key={cid}
                            type="button"
                            onClick={() => handleCitationClick(cid)}
                            className="rounded bg-white px-1.5 py-0.5 text-[11px] font-bold text-[#0B5AA2] ring-1 ring-[#BFDBFE] transition hover:bg-[#0B5AA2] hover:text-white"
                          >
                            [{cid}]
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Medical Analysis + Nursing Tip + Perplexity-style Citations */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
            <h3 className="mb-2.5 flex items-center gap-2 text-sm font-extrabold text-[#0F172A] sm:text-base">
              <Stethoscope className="h-4 w-4 text-[#0B5AA2]" />
              <span>医学原理解析与循证出处</span>
            </h3>

            <p className="text-sm leading-7 text-[#1E293B]">
              {renderAnalysisWithCitations(result.medicalAnalysis)}
            </p>

            {/* HMC Nursing Tip Callout with Nursing Mascot */}
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#BFDBFE] bg-[#EEF6FC] p-3">
              <MascotAvatar mood="nursing" size={52} />
              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex items-center gap-1 text-[11px] font-extrabold text-[#0B5AA2]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>杭医护理青年贴士</span>
                </div>
                <p className="text-xs leading-6 font-medium text-[#063B70]">
                  {result.nursingTip}
                </p>
              </div>
            </div>

            {/* Perplexity-style Authority Source Cards */}
            <div className="mt-4">
              <div className="mb-2 text-xs font-bold tracking-wide text-[#64748B]">
                权威医学指南与科普出处（点击上方编号可高亮定位）
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {result.sources.map((src) => {
                  const isHighlighted = highlightedSourceId === src.id;
                  return (
                    <div
                      id={`authority-source-${src.id}`}
                      key={src.id}
                      className={`rounded-xl border p-3 transition-all ${
                        isHighlighted
                          ? 'border-[#0B5AA2] bg-[#EEF6FC] ring-2 ring-[#0B5AA2]/25'
                          : 'border-[#E2E8F0] bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-extrabold text-[#063B70]">
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#0B5AA2] text-[11px] font-bold text-white">
                            {src.id}
                          </span>
                          <span className="truncate">{src.organization}</span>
                        </span>
                        <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#475569] ring-1 ring-[#E2E8F0]">
                          {src.year} · {src.tag}
                        </span>
                      </div>
                      <h4 className="mt-1.5 text-xs font-bold text-[#0F172A]">
                        《{src.title}》
                      </h4>
                      {src.keyMetric && (
                        <div className="mt-1.5 inline-flex items-center rounded-md bg-[#EEF6FC] px-2 py-0.5 text-[11px] font-extrabold text-[#0B5AA2] ring-1 ring-[#BFDBFE]">
                          📊 数据依据：{src.keyMetric}
                        </div>
                      )}
                      <p className="mt-1.5 text-[11px] leading-relaxed text-[#475569]">
                        {src.snippet}
                      </p>
                      {src.url && (
                        <div className="mt-2 border-t border-[#E2E8F0]/80 pt-1.5">
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0B5AA2] hover:text-[#063B70] hover:underline"
                          >
                            <span>查看权威原始出处</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (Desktop) / Tab 1 (Mobile): Agent 2 — 博爱·高情商亲情嘴替 */}
        <div
          className={`flex-col gap-4 lg:col-span-5 lg:flex ${
            mobileTab === 'mouthpiece' ? 'flex' : 'hidden'
          }`}
        >
          <div className="flex flex-1 flex-col rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <MascotAvatar
                  mood={copied ? 'celebrate' : chatCompareMode === 'blunt' ? 'rumor' : selectedStyle}
                  size={52}
                />
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A] sm:text-base">
                    博爱 · 家族群高情商嘴替
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    {copied
                      ? '太棒啦！快去微信家族群粘贴发给爸妈吧 🏆'
                      : '对比“硬刚翻车”与“温柔拿捏”，不吵架也能护健康'}
                  </p>
                </div>
              </div>
            </div>

            {/* Viral Contrast Mode Switcher: High-EQ vs Blunt Fail Trap */}
            <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-xl bg-[#F1F5F9] p-1">
              <button
                type="button"
                onClick={() => setChatCompareMode('eq')}
                className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-extrabold transition ${
                  chatCompareMode === 'eq'
                    ? 'bg-white text-[#063B70] shadow-xs ring-1 ring-[#BFDBFE]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                ✨ 高情商嘴替版
              </button>
              <button
                type="button"
                onClick={() => setChatCompareMode('blunt')}
                className={`min-h-[36px] rounded-lg px-2 py-1.5 text-xs font-extrabold transition ${
                  chatCompareMode === 'blunt'
                    ? 'bg-[#FEF2F2] text-[#D92D20] shadow-xs ring-1 ring-[#FECACA]'
                    : 'text-[#475569] hover:text-[#D92D20]'
                }`}
              >
                💥 硬刚翻车雷区
              </button>
            </div>

            {/* 3 Style Switcher Tabs (visible in High-EQ mode) */}
            {chatCompareMode === 'eq' && (
              <>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#F8FAFC] p-1 ring-1 ring-[#E2E8F0]">
                  {styleOptions.map((key) => {
                    const variant = result.wechatReplies[key];
                    const isSelected = selectedStyle === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSelectedStyle(key);
                          setCopied(false);
                        }}
                        className={`min-h-[34px] rounded-lg px-1.5 py-1.5 text-xs font-bold transition ${
                          isSelected
                            ? 'bg-[#0B5AA2] text-white shadow-2xs'
                            : 'text-[#475569] hover:bg-white hover:text-[#0F172A]'
                        }`}
                      >
                        {variant.shortLabel}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-[#64748B]">
                  当前语气：
                  <span className="font-semibold text-[#334155]">{activeReply.toneDesc}</span>
                </p>
              </>
            )}

            {/* Realistic WeChat Family Group Chat Frame */}
            <div className="mt-3 flex-1 overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#EDEDED] shadow-inner">
              <div className="flex items-center justify-between border-b border-[#DCDCDC] bg-[#F7F7F7] px-3.5 py-2.5 text-xs font-bold text-[#1E293B]">
                <span>相亲相爱一家人 (12)</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    chatCompareMode === 'blunt'
                      ? 'bg-[#FEF2F2] text-[#D92D20]'
                      : 'bg-[#EEF6FC] text-[#0B5AA2]'
                  }`}
                >
                  {chatCompareMode === 'blunt' ? '反面教材预览' : '推荐发送预览'}
                </span>
              </div>

              <div className="space-y-3 p-3.5">
                {/* Elder's message (Left) */}
                <div className="flex items-start gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#F59E0B]/20 text-xs font-extrabold text-[#B45309]">
                    爸妈
                  </div>
                  <div className="max-w-[82%]">
                    <div className="mb-1 text-[10px] text-[#64748B]">老爸/老妈 转发了一条健康贴</div>
                    <div className="rounded-xl rounded-tl-xs bg-white px-3 py-2 text-xs leading-relaxed text-[#1E293B] shadow-2xs">
                      “{result.query}”
                    </div>
                  </div>
                </div>

                {chatCompareMode === 'blunt' ? (
                  <>
                    {/* Blunt fail reply */}
                    <div className="flex items-start justify-end gap-2">
                      <div className="max-w-[85%]">
                        <div className="mb-1 text-right text-[10px] font-bold text-[#D92D20]">
                          我 · 直接硬刚（千万别学）
                        </div>
                        <div className="rounded-xl rounded-tr-xs border border-[#FECACA] bg-[#FEE2E2] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#7F1D1D] shadow-2xs">
                          {result.contrast.bluntMessage}
                        </div>
                      </div>
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#FEE2E2] text-xs font-bold text-[#D92D20]">
                        雷区
                      </div>
                    </div>

                    {/* Consequence system alert */}
                    <div className="rounded-xl border border-[#FECACA] bg-white/90 px-3 py-2.5 text-center text-xs font-bold text-[#991B1B]">
                      💥 翻车结局：{result.contrast.bluntConsequence}
                    </div>

                    <button
                      type="button"
                      onClick={() => setChatCompareMode('eq')}
                      className="w-full rounded-xl bg-[#0B5AA2] py-2 text-xs font-extrabold text-white transition hover:bg-[#063B70]"
                    >
                      👉 马上切回【高情商嘴替】温柔救场
                    </button>
                  </>
                ) : (
                  <>
                    {/* Student's High-EQ Reply (WeChat Green) */}
                    <div className="flex items-start justify-end gap-2">
                      <div className="max-w-[85%]">
                        <div className="mb-1 text-right text-[10px] text-[#64748B]">
                          我 · {activeReply.shortLabel}
                        </div>
                        <div className="rounded-xl rounded-tr-xs bg-[#95EC69] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#111827] shadow-2xs">
                          {activeReply.message}
                        </div>
                      </div>
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white p-0.5 ring-1 ring-[#CBD5E1]">
                        <img
                          src="./assets/hmc-logo.png"
                          alt="杭医学生头像"
                          className="h-full w-full object-contain"
                        />
                      </div>
                    </div>

                    {/* Parent Warm Reply Preview (Viral satisfaction!) */}
                    <div className="flex items-start gap-2">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#F59E0B]/20 text-xs font-extrabold text-[#B45309]">
                        老妈
                      </div>
                      <div className="max-w-[82%]">
                        <div className="mb-1 text-[10px] font-semibold text-[#15803D]">
                          预期群聊效果 · 爸妈秒回
                        </div>
                        <div className="rounded-xl rounded-tl-xs border border-[#BBF7D0] bg-white px-3 py-2 text-xs leading-relaxed font-medium text-[#1E293B] shadow-2xs">
                          {result.contrast.parentWarmReply}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Desktop Action Buttons (hidden on < lg because Mobile Sticky Bottom Bar handles Copy + Export cleanly without duplication!) */}
            <div className="mt-4 hidden space-y-2.5 lg:block">
              <button
                type="button"
                onClick={handleCopyWeChat}
                className={`flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold text-white shadow-xs transition active:scale-[0.99] ${
                  copied
                    ? 'bg-[#16A34A] hover:bg-[#15803D]'
                    : 'bg-[#0B5AA2] hover:bg-[#063B70]'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    <span>已复制！直接去微信家族群粘贴</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    <span>一键复制发家族群（{activeReply.shortLabel}）</span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onOpenCardModal('elder')}
                  className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                    isRumor
                      ? 'border-[#FECACA] bg-[#FEF2F2] text-[#D92D20] hover:bg-[#FEE2E2]'
                      : 'border-[#BFDBFE] bg-[#EEF6FC] text-[#063B70] hover:bg-[#DBEAFE]'
                  }`}
                >
                  <ImageDown className="h-4 w-4 shrink-0" />
                  <span>长辈大字卡 PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCardModal('youth')}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-extrabold text-[#0F172A] transition hover:border-[#0B5AA2] hover:bg-[#EEF6FC] hover:text-[#063B70]"
                >
                  <Flame className="h-4 w-4 shrink-0 text-[#D92D20]" />
                  <span>青年护谣战报</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Fixed Thumb-Reach Action Bar (< lg) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white/95 px-3.5 py-2.5 shadow-[0_-4px_20px_rgba(15,23,42,0.08)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <button
            type="button"
            onClick={handleCopyWeChat}
            className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold text-white transition active:scale-[0.98] ${
              copied ? 'bg-[#16A34A]' : 'bg-[#0B5AA2]'
            }`}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? '已复制话术' : '一键复制嘴替'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenCardModal('elder')}
            className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition active:scale-[0.98] ${
              isRumor
                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#D92D20]'
                : 'border-[#BFDBFE] bg-[#EEF6FC] text-[#063B70]'
            }`}
          >
            <ImageDown className="h-4 w-4" />
            <span>导出海报 PNG</span>
          </button>
        </div>
      </div>
    </motion.section>
  );
}
