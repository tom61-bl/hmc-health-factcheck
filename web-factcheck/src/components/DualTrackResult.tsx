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
  Link2,
  MessageCircleHeart,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Stethoscope,
  ThumbsDown,
  ThumbsUp,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { CardPosterMode, ClaimStatus, FactCheckResult, WeChatStyleKey } from '../types/factcheck';
import { isFallbackSearchUrl } from '../services/crossVerifySources';
import { prefetchDirectArticles } from '../services/agentOrchestrator';
import { MascotAvatar } from './MascotCoach';

interface DualTrackResultProps {
  result: FactCheckResult;
  onOpenCardModal: (initialMode?: CardPosterMode) => void;
  onOpenApiModal: () => void;
  onRetry?: (q: string) => void;
}

const RECIPIENT_OPTIONS = ['爸妈', '妈', '爸', '家族群', '长辈'] as const;
type RecipientOption = (typeof RECIPIENT_OPTIONS)[number];
const RECIPIENT_STORAGE_KEY = 'hmc_factcheck_recipient_v1';

const STYLE_DISPLAY_LABELS: Record<WeChatStyleKey, string> = {
  affectionate: '软一点哄着说',
  nursing: '搬出央视卫健委',
  metaphor: '打比方更好懂',
};

const HIGH_RISK_MED_CASE_IDS = new Set([
  'grapefruit-bp-meds',
  'cephalosporin-alcohol',
  'celery-stop-meds',
  'stroke-bloodletting',
]);

const HIGH_RISK_MED_REGEX =
  /降压药|降糖药|胰岛素|头孢|阿莫西林|阿司匹林|三七|华法林|他汀|抗凝|抗血小板|停药|放血|配伍|出血风险|布洛芬|西柚|柚子/;

export function isHighRiskMedicationResult(result: Pick<FactCheckResult, 'verdict' | 'matchedCaseId' | 'query' | 'verdictHeadline'>): boolean {
  if (result.verdict === 'science') return false;
  return (
    HIGH_RISK_MED_CASE_IDS.has(result.matchedCaseId ?? '') ||
    HIGH_RISK_MED_REGEX.test(`${result.query} ${result.verdictHeadline}`)
  );
}

export function applyRecipientSalutation(message: string, recipient: RecipientOption): string {
  const target = recipient === '家族群' ? '家人们' : recipient === '长辈' ? '叔叔阿姨' : recipient;
  const prefixRe = /^(爸妈|家人们|妈|爸|叔叔阿姨|阿姨\/爸妈|叔婶|大伯阿姨|爸\/叔|家里长辈)/;
  if (prefixRe.test(message.trim())) {
    return message.trim().replace(prefixRe, target);
  }
  return `${target}，${message.trim()}`;
}

function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
  if (status === 'false') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FDF2F2] px-2.5 py-0.5 text-xs font-bold text-[#C81E1E] ring-1 ring-[#F8CACA]">
        <XCircle className="h-3.5 w-3.5" />
        误区/伪科学
      </span>
    );
  }
  if (status === 'misleading') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FDF2F2] px-2.5 py-0.5 text-xs font-bold text-[#991B1B] ring-1 ring-[#F8CACA]">
        <AlertTriangle className="h-3.5 w-3.5" />
        容易误导
      </span>
    );
  }
  if (status === 'true') {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EEF5FB] px-2.5 py-0.5 text-xs font-bold text-[#0B5AA2] ring-1 ring-[#C5DCF2]">
        <CheckCircle2 className="h-3.5 w-3.5" />
        科学属实
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-xs font-bold text-[#B45309] ring-1 ring-[#FDE68A]">
      <HelpCircle className="h-3.5 w-3.5" />
      暂未收录
    </span>
  );
}

export function DualTrackResult({
  result,
  onOpenCardModal,
  onOpenApiModal,
  onRetry,
}: DualTrackResultProps) {
  const [selectedStyle, setSelectedStyle] = useState<WeChatStyleKey>('affectionate');
  const [recipient, setRecipient] = useState<RecipientOption>(() => {
    try {
      const saved = localStorage.getItem(RECIPIENT_STORAGE_KEY);
      if (saved && (RECIPIENT_OPTIONS as readonly string[]).includes(saved)) {
        return saved as RecipientOption;
      }
    } catch {
      // Ignore storage errors
    }
    return '爸妈';
  });
  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState('');
  const [chatCompareMode, setChatCompareMode] = useState<'eq' | 'blunt'>('eq');
  const [mobileTab, setMobileTab] = useState<'mouthpiece' | 'evidence'>('mouthpiece');
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedSourceKey, setCopiedSourceKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const [highlightedSourceId, setHighlightedSourceId] = useState<number | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [hydratedSources, setHydratedSources] = useState(result.sources);

  useEffect(() => {
    setHydratedSources(result.sources);
    const needsDirectHydration = result.sources.some((s) => isFallbackSearchUrl(s.url));
    if (!needsDirectHydration) return;

    let cancelled = false;
    prefetchDirectArticles(result.query)
      .then((articles) => {
        if (cancelled || articles.length === 0) return;
        const verifiedDirect = result.sources.filter((s) => !isFallbackSearchUrl(s.url));
        const seen = new Set(verifiedDirect.map((s) => s.url));
        const merged = [...verifiedDirect];
        for (const art of articles) {
          if (art.url && !seen.has(art.url)) {
            seen.add(art.url);
            merged.push(art);
          }
          if (merged.length >= 3) break;
        }
        // Keep remaining fallback slots if fewer than 3 direct articles passed strict relevance filter
        for (const fallback of result.sources) {
          if (merged.length >= 3) break;
          if (fallback.url && !seen.has(fallback.url)) {
            seen.add(fallback.url);
            merged.push(fallback);
          }
        }
        if (merged.length > 0) {
          setHydratedSources(merged.map((s, i) => ({ ...s, id: i + 1 })));
        }
      })
      .catch(() => {
        // Keep existing sources quietly on network error
      });

    return () => {
      cancelled = true;
    };
  }, [result.query, result.sources]);

  const isRumor = result.verdict === 'rumor';
  const isScience = result.verdict === 'science';
  const isHighRiskMed = isHighRiskMedicationResult(result);
  const activeReply = result.wechatReplies[selectedStyle];
  const computedMessage = applyRecipientSalutation(activeReply.message, recipient);
  const finalWeChatMessage = isEditing ? editedText : computedMessage;

  useEffect(() => {
    setIsEditing(false);
    setEditedText(computedMessage);
    setFeedback(null);
  }, [result.query, selectedStyle, recipient, computedMessage]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [result.query]);

  const copyTextSafely = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
  };

  const handleCopyWeChat = async () => {
    await copyTextSafely(finalWeChatMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleCopyShareLink = async () => {
    const shareUrl = window.location.href;
    await copyTextSafely(shareUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleCopySourceProof = async (key: string, text: string) => {
    await copyTextSafely(text);
    setCopiedSourceKey(key);
    setTimeout(() => setCopiedSourceKey((prev) => (prev === key ? null : prev)), 2200);
  };

  const handleFeedback = (vote: 'up' | 'down') => {
    setFeedback(vote);
    try {
      const key = 'hmc_factcheck_feedback_log';
      const existing = JSON.parse(localStorage.getItem(key) || '[]') as Array<unknown>;
      existing.push({
        topic: result.matchedCaseId || result.query.slice(0, 30),
        style: selectedStyle,
        vote,
        at: new Date().toISOString(),
      });
      localStorage.setItem(key, JSON.stringify(existing.slice(-50)));
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectRecipient = (opt: RecipientOption) => {
    setRecipient(opt);
    try {
      localStorage.setItem(RECIPIENT_STORAGE_KEY, opt);
    } catch {
      // Ignore storage errors
    }
  };

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const spokenText = `${result.verdictBadge}。${result.verdictHeadline}。记住这三句话：第一，${result.cardSummaryPoints[0] ?? ''}；第二，${result.cardSummaryPoints[1] ?? ''}；第三，${result.cardSummaryPoints[2] ?? ''}。科普仅供参考，具体诊疗请遵医嘱。`;
    const utter = new SpeechSynthesisUtterance(spokenText);
    utter.lang = 'zh-CN';
    utter.rate = 0.88;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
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
    }, 2200);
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
            className="mx-0.5 inline-flex h-5 min-w-5 -translate-y-0.5 items-center justify-center rounded-md bg-[#EEF5FB] px-1.5 text-[11px] font-bold text-[#0B5AA2] ring-1 ring-[#C5DCF2] transition hover:bg-[#0B5AA2] hover:text-white"
            title={`查看出处 [${sourceId}]`}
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
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="mx-auto mt-4 max-w-5xl space-y-4"
      data-verdict={result.verdict}
    >
      {/* 1. Unified Editorial Verdict Header Card (clean, zero clutter, single-row 3-col utility bar!) */}
      <div
        className={`relative overflow-hidden rounded-2xl border bg-white p-3.5 shadow-xs sm:p-5 ${
          isRumor
            ? 'border-[#F8CACA]'
            : isScience
              ? 'border-[#C5DCF2]'
              : 'border-[#FDE68A]'
        }`}
      >
        <div
          className={`absolute inset-y-0 left-0 w-1.5 ${
            isRumor ? 'bg-[#C81E1E]' : isScience ? 'bg-[#0B5AA2]' : 'bg-[#B45309]'
          }`}
        />

        <div className="space-y-2 pl-2">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                    isRumor
                      ? 'bg-[#FDF2F2] text-[#C81E1E] ring-1 ring-[#F8CACA]'
                      : isScience
                        ? 'bg-[#EEF5FB] text-[#0B5AA2] ring-1 ring-[#C5DCF2]'
                        : 'bg-[#FFFBEB] text-[#B45309] ring-1 ring-[#FDE68A]'
                  }`}
                >
                  {isRumor ? (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  ) : isScience ? (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  ) : (
                    <HelpCircle className="h-3.5 w-3.5" />
                  )}
                  <span>{result.verdictBadge}</span>
                </span>
              </div>

              {isHighRiskMed && (
                <div className="inline-flex items-center gap-1 rounded-lg bg-[#FDF2F2] px-2 py-0.5 text-[11px] font-extrabold text-[#C81E1E] ring-1 ring-[#F8CACA]">
                  <span>📞 涉及用药安全，建议直接打电话提醒</span>
                </div>
              )}

              <h2 className="text-[15px] font-black leading-snug text-[#14181F] text-balance sm:text-xl">
                {result.verdictHeadline}
              </h2>
            </div>

            <div className="shrink-0">
              <MascotAvatar
                mood={isRumor ? 'rumor' : isScience ? 'science' : 'thinking'}
                size={56}
                framed={false}
              />
            </div>
          </div>

          {result.matchType === 'uncertain' && (
            <div className="flex flex-wrap items-center gap-2">
              {onRetry && (
                <button
                  type="button"
                  onClick={() => onRetry(result.query)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B5AA2] px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#063B70] active:scale-[0.97]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>重新联网核查</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenApiModal}
                className="inline-flex items-center gap-1 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-2.5 py-1.5 text-xs font-bold text-[#92400E] hover:bg-[#FEF3C7]"
              >
                <span>查看运行说明</span>
              </button>
            </div>
          )}

          {/* Crisp Single-Row 3-Column Utility Bar (zero ugly 2+1 wrapping!) */}
          <div className="grid grid-cols-3 gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={handleToggleSpeech}
              className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border px-1.5 text-[11px] font-bold transition active:scale-[0.97] sm:text-xs ${
                isSpeaking
                  ? 'border-[#F8CACA] bg-[#FDF2F2] text-[#C81E1E]'
                  : 'border-[#E6E3DC] bg-[#F9F8F6] text-[#14181F] hover:border-[#0B5AA2]/40 hover:bg-[#EEF5FB]'
              }`}
              aria-label="适老化语音播报"
            >
              {isSpeaking ? (
                <>
                  <span className="inline-flex h-3 items-end gap-0.5" aria-hidden="true">
                    <span className="h-2 w-0.5 animate-pulse rounded-full bg-[#C81E1E]" />
                    <span className="h-3 w-0.5 animate-bounce rounded-full bg-[#C81E1E]" />
                    <span className="h-1.5 w-0.5 animate-pulse rounded-full bg-[#C81E1E]" />
                  </span>
                  <Square className="h-2.5 w-2.5 fill-current text-[#C81E1E]" />
                  <span>停止</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#0B5AA2]" />
                  <span className="truncate">念给爸妈听</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[#E6E3DC] bg-[#F9F8F6] px-1.5 text-[11px] font-bold text-[#14181F] transition hover:border-[#0B5AA2]/40 hover:bg-[#EEF5FB] active:scale-[0.97] sm:text-xs"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                  <span className="truncate text-[#15803D]">已复制</span>
                </>
              ) : (
                <>
                  <Link2 className="h-3.5 w-3.5 shrink-0 text-[#0B5AA2]" />
                  <span className="truncate">转发这条</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenCardModal('youth')}
              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[#E6E3DC] bg-[#F9F8F6] px-1.5 text-[11px] font-bold text-[#14181F] transition hover:border-[#C81E1E]/40 hover:bg-[#FDF2F2] active:scale-[0.97] sm:text-xs"
            >
              <Flame className="h-3.5 w-3.5 shrink-0 text-[#C81E1E]" />
              <span className="truncate">硬刚vs温柔图</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Segmented Switcher (Mouthpiece First!) */}
      <div className="sticky top-[57px] z-20 rounded-xl border border-[#E6E3DC] bg-white/95 p-1 shadow-2xs backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => setMobileTab('mouthpiece')}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-extrabold transition ${
              mobileTab === 'mouthpiece'
                ? 'bg-[#0B5AA2] text-white'
                : 'text-[#525B6B]'
            }`}
          >
            <MessageCircleHeart className="h-4 w-4" />
            <span>怎么回（不吵架）</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('evidence')}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-extrabold transition ${
              mobileTab === 'evidence'
                ? 'bg-[#0B5AA2] text-white'
                : 'text-[#525B6B]'
            }`}
          >
            <BookOpenCheck className="h-4 w-4" />
            <span>凭什么信（{hydratedSources.length} 篇）</span>
          </button>
        </div>
      </div>

      {/* 2. Dual-Track Workspace: Mouthpiece is Protagonist on Mobile (and Left-Weighted on Desktop!) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* PROTAGONIST TRACK: WeChat Mouthpiece (Order 1 on Desktop & Mobile!) */}
        <div
          className={`flex-col gap-4 lg:col-span-6 lg:flex ${
            mobileTab === 'mouthpiece' ? 'flex' : 'hidden'
          }`}
        >
          <div className="flex flex-1 flex-col rounded-2xl border border-[#E6E3DC] bg-white p-3.5 shadow-2xs sm:p-5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MascotAvatar
                  mood={copied ? 'celebrate' : chatCompareMode === 'blunt' ? 'rumor' : selectedStyle}
                  size={40}
                />
                <div>
                  <h3 className="text-sm font-extrabold text-[#14181F] sm:text-base">
                    发给家人的不吵架嘴替
                  </h3>
                  <p className="text-[11px] text-[#525B6B]">
                    {copied
                      ? '已复制！去《相亲相爱一家人》长按粘贴吧 👇'
                      : '挑一句顺口的，轻点绿气泡即可复制发群'}
                  </p>
                </div>
              </div>
            </div>

            {chatCompareMode === 'eq' && (
              <div className="space-y-2">
                {/* 3 Tone Switcher */}
                <div className="grid grid-cols-3 gap-1.5">
                  {styleOptions.map((key) => {
                    const isSelected = selectedStyle === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSelectedStyle(key);
                          setCopied(false);
                        }}
                        className={`min-h-[34px] rounded-lg border px-1.5 py-1 text-xs font-bold transition active:scale-[0.97] ${
                          isSelected
                            ? 'border-[#0B5AA2] bg-[#0B5AA2] text-white'
                            : 'border-[#E6E3DC] bg-[#F9F8F6] text-[#525B6B] hover:bg-white'
                        }`}
                      >
                        {STYLE_DISPLAY_LABELS[key]}
                      </button>
                    );
                  })}
                </div>

                {/* 1-Tap Recipient Switcher (with localStorage memory!) */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[11px] font-semibold text-[#525B6B]">称呼：</span>
                    {RECIPIENT_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleSelectRecipient(opt)}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition active:scale-[0.97] ${
                          recipient === opt
                            ? 'bg-[#EEF5FB] text-[#0B5AA2] ring-1 ring-[#C5DCF2]'
                            : 'bg-[#F9F8F6] text-[#525B6B] hover:text-[#14181F]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isEditing) setEditedText(computedMessage);
                      setIsEditing((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold text-[#0B5AA2] hover:bg-[#EEF5FB] active:scale-[0.97]"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{isEditing ? '完成微调' : '微调话术'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Realistic WeChat Preview Frame (with embedded flip toggle in top-right!) */}
            <div className="mt-2.5 flex-1 overflow-hidden rounded-2xl border border-[#DDDAD2] bg-[#EDEDED]">
              <div className="flex items-center justify-between border-b border-[#DCDCDC] bg-[#F7F7F7] px-3.5 py-2 text-xs font-bold text-[#14181F]">
                <span>相亲相爱一家人 (12)</span>
                <button
                  type="button"
                  onClick={() =>
                    setChatCompareMode((prev) => (prev === 'eq' ? 'blunt' : 'eq'))
                  }
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold transition active:scale-[0.97] ${
                    chatCompareMode === 'blunt'
                      ? 'bg-[#EEF5FB] text-[#0B5AA2] ring-1 ring-[#C5DCF2]'
                      : 'bg-[#FDF2F2] text-[#C81E1E] ring-1 ring-[#F8CACA]'
                  }`}
                >
                  {chatCompareMode === 'blunt' ? '✨ 切回温柔版 ⇄' : '💥 看硬刚雷区 ⇄'}
                </button>
              </div>

              <div className="space-y-3 p-3.5">
                {/* Elder's message */}
                <div className="flex items-start gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#FDE68A]/70 text-xs font-extrabold text-[#92400E]">
                    {recipient === '家族群' ? '长辈' : recipient.slice(0, 2)}
                  </div>
                  <div className="max-w-[82%]">
                    <div className="mb-1 text-[10px] text-[#6B7280]">转发了一条健康说法</div>
                    <div className="rounded-xl rounded-tl-xs bg-white px-3 py-2 text-xs leading-relaxed text-[#14181F]">
                      “{result.query}”
                    </div>
                  </div>
                </div>

                {chatCompareMode === 'blunt' ? (
                  <>
                    <div className="flex items-start justify-end gap-2">
                      <div className="max-w-[85%]">
                        <div className="mb-1 text-right text-[10px] font-bold text-[#C81E1E]">
                          直接硬刚（容易吵架）
                        </div>
                        <div className="rounded-xl rounded-tr-xs border border-[#F8CACA] bg-[#FEE2E2] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#7F1D1D]">
                          {result.contrast.bluntMessage}
                        </div>
                      </div>
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#FEE2E2] text-xs font-bold text-[#C81E1E]">
                        雷区
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#F8CACA] bg-white/95 px-3 py-2 text-center text-xs font-bold text-[#991B1B]">
                      💥 常见后果：{result.contrast.bluntConsequence}
                    </div>

                    <button
                      type="button"
                      onClick={() => setChatCompareMode('eq')}
                      className="w-full rounded-xl bg-[#0B5AA2] py-2 text-xs font-extrabold text-white"
                    >
                      切回温柔拿捏版
                    </button>
                  </>
                ) : (
                  <div className="flex items-start justify-end gap-2">
                    <div className="w-full max-w-[88%]">
                      <div className="mb-1 text-right text-[10px] text-[#6B7280]">
                        我 · {STYLE_DISPLAY_LABELS[selectedStyle]}
                      </div>
                      {isEditing ? (
                        <textarea
                          rows={5}
                          value={editedText}
                          onChange={(e) => setEditedText(e.target.value)}
                          className="w-full rounded-xl rounded-tr-xs border-2 border-[#0B5AA2] bg-[#95EC69] p-3 text-sm leading-relaxed text-[#111827] focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleCopyWeChat()}
                          title="轻点气泡一键复制"
                          className="group w-full cursor-pointer rounded-xl rounded-tr-xs bg-[#95EC69] px-3.5 py-2.5 text-left text-[13.5px] leading-relaxed text-[#111827] transition hover:brightness-[0.98] active:scale-[0.98]"
                        >
                          <p>{finalWeChatMessage}</p>
                          <span className="mt-1 flex items-center justify-end gap-1 text-[10px] font-semibold text-[#166534]/75">
                            {copied ? (
                              <>
                                <Check className="h-2.5 w-2.5" />
                                <span>已复制</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-2.5 w-2.5" />
                                <span>轻点复制</span>
                              </>
                            )}
                          </span>
                        </button>
                      )}
                    </div>
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#EEF5FB] p-0.5 ring-1 ring-[#C5DCF2]">
                      <img
                        src={`./assets/mascot/${selectedStyle}.png`}
                        alt="护小青头像"
                        className="h-full w-full object-contain"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Proof & Authority Article Attachment Strip (for skeptical parents! >=3 cross-verified links) */}
            {chatCompareMode === 'eq' && hydratedSources.length > 0 && (
              <div className="mt-3 rounded-xl border border-[#C5DCF2]/80 bg-[#EEF5FB]/60 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#063B70]">
                    <BookOpenCheck className="h-3.5 w-3.5 text-[#0B5AA2]" />
                    <span>爸妈不信？直接甩这 {hydratedSources.length} 篇原文</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const proofLines = hydratedSources
                        .slice(0, 3)
                        .map(
                          (s, i) =>
                            `${i + 1}. 【${s.organization}】《${s.title}》${s.url ? ` ${s.url}` : ''}`,
                        )
                        .join('\n');
                      void handleCopySourceProof(
                        'combo',
                        `${finalWeChatMessage}\n\n📎 权威原文参考：\n${proofLines}`,
                      );
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#0B5AA2] ring-1 ring-[#C5DCF2] transition hover:bg-[#0B5AA2] hover:text-white"
                  >
                    {copiedSourceKey === 'combo' ? (
                      <>
                        <Check className="h-3 w-3 text-[#15803D]" />
                        <span className="text-[#15803D]">已复制合集</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>连话术带链接全复制</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-2">
                  {hydratedSources.slice(0, 3).map((src) => {
                    const copyId = `src-${src.id}`;
                    return (
                      <div
                        key={src.id}
                        className="rounded-lg border border-[#C5DCF2]/70 bg-white px-2.5 py-2"
                      >
                        {/* Row 1: Full-width readable article title (zero 6-char truncation!) */}
                        <div className="flex items-center gap-1.5 text-xs font-bold text-[#14181F]">
                          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#0B5AA2] text-[10px] font-bold text-white">
                            {src.id}
                          </span>
                          <span className="truncate">《{src.title}》</span>
                        </div>

                        {/* Row 2: Org + Year on left, Direct Link + Copy on right */}
                        <div className="mt-1.5 flex items-center justify-between gap-2 pl-5">
                          <span className="min-w-0 truncate text-[10px] font-medium text-[#525B6B]">
                            {src.organization} · {src.year}
                          </span>

                          {src.url && (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <a
                                href={src.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md bg-[#EEF5FB] px-2 py-0.5 text-[10px] font-bold text-[#0B5AA2] transition hover:bg-[#0B5AA2] hover:text-white active:scale-[0.97]"
                              >
                                <span>
                                  {src.tag === '直达推文' || src.url.includes('mp.weixin.qq.com')
                                    ? '直达推文'
                                    : isFallbackSearchUrl(src.url)
                                      ? '权威检索'
                                      : '直达原文'}
                                </span>
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopySourceProof(
                                    copyId,
                                    `【${src.organization}】《${src.title}》：${src.url}`,
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[#E6E3DC] bg-[#F9F8F6] px-2 py-0.5 text-[10px] font-bold text-[#374151] transition hover:border-[#0B5AA2]/40 hover:text-[#0B5AA2] active:scale-[0.97]"
                              >
                                {copiedSourceKey === copyId ? (
                                  <>
                                    <Check className="h-2.5 w-2.5 text-[#15803D]" />
                                    <span className="text-[#15803D]">已复制</span>
                                  </>
                                ) : (
                                  <>
                                    <Link2 className="h-2.5 w-2.5" />
                                    <span>复制链接</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Honest Real-World Micro-Feedback Loop (replaces fake scripted parent reply!) */}
            {chatCompareMode === 'eq' && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E3DC] bg-[#F9F8F6] px-3 py-2">
                <span className="text-[11px] font-semibold text-[#525B6B]">
                  {feedback === 'up'
                    ? '感谢反馈！很高兴帮你稳妥护住了家人 ❤️'
                    : feedback === 'down'
                      ? '收到！可点上方「微调话术」或切换风格改成顺口的话'
                      : '这句发给家人够自然吗？'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleFeedback('up')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      feedback === 'up'
                        ? 'bg-[#EEF5FB] text-[#0B5AA2] ring-1 ring-[#C5DCF2]'
                        : 'bg-white text-[#525B6B] ring-1 ring-[#E6E3DC] hover:text-[#0B5AA2]'
                    }`}
                  >
                    <ThumbsUp className="h-3 w-3" />
                    <span>管用</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFeedback('down')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      feedback === 'down'
                        ? 'bg-[#FDF2F2] text-[#C81E1E] ring-1 ring-[#F8CACA]'
                        : 'bg-white text-[#525B6B] ring-1 ring-[#E6E3DC] hover:text-[#C81E1E]'
                    }`}
                  >
                    <ThumbsDown className="h-3 w-3" />
                    <span>太官方</span>
                  </button>
                </div>
              </div>
            )}

            {/* Desktop Primary CTA (hidden on mobile because sticky bar handles it with zero duplication) */}
            <div className="mt-3.5 hidden grid-cols-2 gap-2 lg:grid">
              <button
                type="button"
                onClick={handleCopyWeChat}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white transition ${
                  copied ? 'bg-[#15803D]' : 'bg-[#0B5AA2] hover:bg-[#063B70]'
                }`}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? '已复制话术' : '一键复制发微信'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenCardModal('elder')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-extrabold transition ${
                  isRumor
                    ? 'border-[#F8CACA] bg-[#FDF2F2] text-[#C81E1E] hover:bg-[#FEE2E2]'
                    : 'border-[#C5DCF2] bg-[#EEF5FB] text-[#063B70] hover:bg-[#DBEAFE]'
                }`}
              >
                <ImageDown className="h-4 w-4" />
                <span>生成长辈大字图</span>
              </button>
            </div>
          </div>
        </div>

        {/* SUPPORTING EVIDENCE TRACK: Medical Facts & Authoritative Sources */}
        <div
          className={`space-y-4 lg:col-span-6 lg:block ${
            mobileTab === 'evidence' ? 'block' : 'hidden'
          }`}
        >
          {/* Atomic Claims Card */}
          <div className="rounded-2xl border border-[#E6E3DC] bg-white p-4 shadow-2xs sm:p-5">
            <div className="mb-3 flex items-center gap-2">
              <BookOpenCheck className="h-4 w-4 text-[#0B5AA2]" />
              <div>
                <h3 className="text-sm font-extrabold text-[#14181F] sm:text-base">
                  医学要点拆解
                </h3>
                <p className="text-xs text-[#525B6B]">
                  {result.matchNote ?? `拆解 ${result.atomicClaims.length} 条关键核验点`}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {result.atomicClaims.map((claim, idx) => {
                const claimIsFalse = claim.status === 'false' || claim.status === 'misleading';
                const claimIsTrue = claim.status === 'true';

                return (
                  <div
                    key={claim.id}
                    className={`rounded-xl border p-3 ${
                      claimIsFalse
                        ? 'border-[#F8CACA] bg-[#FDF2F2]/55'
                        : claimIsTrue
                          ? 'border-[#C5DCF2] bg-[#EEF5FB]/55'
                          : 'border-[#FDE68A] bg-[#FFFBEB]/55'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="flex-1 text-sm font-bold text-[#14181F]">
                        <span className="mr-1.5 text-xs font-extrabold text-[#525B6B]">
                          0{idx + 1}
                        </span>
                        <span>{claim.text}</span>
                      </p>
                      <ClaimStatusBadge status={claim.status} />
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#374151]">
                      {claim.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Medical Analysis + Cross-Verified Sources (>= 3) */}
          <div className="rounded-2xl border border-[#E6E3DC] bg-white p-4 shadow-2xs sm:p-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#14181F] sm:text-base">
                <Stethoscope className="h-4 w-4 text-[#0B5AA2]" />
                <span>原理依据与权威出处</span>
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF5FB] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0B5AA2] ring-1 ring-[#C5DCF2]">
                <ShieldCheck className="h-3 w-3" />
                <span>{hydratedSources.length} 源交叉验证</span>
              </span>
            </div>

            <p className="text-sm leading-7 text-[#1F2937]">
              {renderAnalysisWithCitations(result.medicalAnalysis)}
            </p>

            {/* Nursing Tip */}
            <div className="mt-3.5 flex items-center gap-3 rounded-xl border border-[#C5DCF2] bg-[#EEF5FB] p-3">
              <MascotAvatar mood="nursing" size={46} />
              <p className="min-w-0 flex-1 text-xs leading-6 font-medium text-[#063B70]">
                {result.nursingTip}
              </p>
            </div>

            {/* Authority Source Cards */}
            <div className="mt-4 space-y-2.5">
              {hydratedSources.map((src) => {
                const isHighlighted = highlightedSourceId === src.id;
                return (
                  <div
                    id={`authority-source-${src.id}`}
                    key={src.id}
                    className={`rounded-xl border p-3 transition-all ${
                      isHighlighted
                        ? 'border-[#0B5AA2] bg-[#EEF5FB] ring-2 ring-[#0B5AA2]/20'
                        : 'border-[#E6E3DC] bg-[#F9F8F6]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1.5 text-xs font-extrabold text-[#063B70]">
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#0B5AA2] text-[11px] font-bold text-white">
                          {src.id}
                        </span>
                        <span className="truncate">{src.organization}</span>
                      </span>
                      <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#525B6B] ring-1 ring-[#E6E3DC]">
                        {src.year} · {src.tag}
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-xs font-bold text-[#14181F]">《{src.title}》</h4>
                    {src.keyMetric && (
                      <div className="mt-1.5 inline-flex items-center rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#0B5AA2] ring-1 ring-[#C5DCF2]">
                        数据依据：{src.keyMetric}
                      </div>
                    )}
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#525B6B]">
                      {src.snippet}
                    </p>
                    {src.url && (
                      <div className="mt-2 border-t border-[#E6E3DC] pt-1.5">
                        <a
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0B5AA2] hover:underline"
                        >
                          <span>
                            {src.tag === '直达推文' || src.url.includes('mp.weixin.qq.com')
                              ? '直达该篇微信推文正文'
                              : isFallbackSearchUrl(src.url)
                                ? '前往权威平台交叉检索核验'
                                : '直达该篇权威原文正文'}
                          </span>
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

      {/* Top Action Guidance Toast on Copy (never obscures WeChat bubble or bottom bar!) */}
      {(copied || copiedSourceKey === 'combo') && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center px-4">
          <div className="rounded-full bg-[#14181F]/92 px-4 py-2 text-xs font-bold text-white shadow-lg backdrop-blur-md">
            已复制！去《相亲相爱一家人》长按粘贴吧 👇
          </div>
        </div>
      )}

      {/* Mobile Fixed Thumb-Reach Action Bar with iPhone Safe-Area Support (< lg) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E6E3DC] bg-white/95 px-3.5 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(20,24,31,0.06)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-2">
          <button
            type="button"
            onClick={handleCopyWeChat}
            className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold text-white transition active:scale-[0.97] ${
              copied ? 'bg-[#15803D]' : 'bg-[#0B5AA2]'
            }`}
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? '已复制话术' : '一键复制发微信'}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenCardModal('elder')}
            className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold transition active:scale-[0.97] ${
              isRumor
                ? 'border-[#F8CACA] bg-[#FDF2F2] text-[#C81E1E]'
                : 'border-[#C5DCF2] bg-[#EEF5FB] text-[#063B70]'
            }`}
          >
            <ImageDown className="h-4 w-4" />
            <span>生成长辈大字图</span>
          </button>
        </div>
      </div>
    </motion.section>
  );
}
