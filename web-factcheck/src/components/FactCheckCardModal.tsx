import { useEffect, useState } from 'react';
import { Check, Copy, Download, Flame, ImageDown, Loader2, X } from 'lucide-react';
import { renderFactCheckCardDataUrl } from '../services/cardGenerator';
import type { CardPosterMode, FactCheckResult } from '../types/factcheck';

interface FactCheckCardModalProps {
  isOpen: boolean;
  initialMode: CardPosterMode;
  result: FactCheckResult | null;
  guardedCount: number;
  onClose: () => void;
  onExportSuccess: () => void;
}

export function FactCheckCardModal({
  isOpen,
  initialMode,
  result,
  guardedCount,
  onClose,
  onExportSuccess,
}: FactCheckCardModalProps) {
  const [posterMode, setPosterMode] = useState<CardPosterMode>(initialMode);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [copiedSocial, setCopiedSocial] = useState(false);

  useEffect(() => {
    setPosterMode(initialMode);
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen || !result) return;
    let cancelled = false;
    setIsGenerating(true);
    setDownloaded(false);

    renderFactCheckCardDataUrl(result, posterMode, guardedCount)
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setIsGenerating(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsGenerating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, result, posterMode, guardedCount]);

  if (!isOpen || !result) return null;

  const isRumor = result.verdict === 'rumor';
  const fileName =
    posterMode === 'youth'
      ? `护眼识谣-青年护谣战报-${result.matchedCaseId ?? 'custom'}.png`
      : isRumor
        ? `护眼识谣-清朗辟谣卡-${result.matchedCaseId ?? 'custom'}.png`
        : `护眼识谣-清朗科普卡-${result.matchedCaseId ?? 'custom'}.png`;

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloaded(true);
    onExportSuccess();
    setTimeout(() => setDownloaded(false), 2500);
  };

  const handleCopySocialCaption = async () => {
    const caption = `${result.contrast.socialShareHook}\n\n用我们杭州医学院护理专业做的《“护”眼识谣》亲情嘴替，国家卫健委指南兜底 + 不吵架拿捏家族群养生帖！已累计守护家人健康 ×${Math.max(1, guardedCount)} 次 🌿\n\n#大学生网络文化节# #争做校园好网民# #杭州医学院# #护眼识谣#`;
    try {
      await navigator.clipboard.writeText(caption);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = caption;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedSocial(true);
    setTimeout(() => setCopiedSocial(false), 2400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="适老化清朗辟谣卡预览"
    >
      <div className="relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#E2E8F0] bg-white shadow-2xl sm:rounded-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3.5 sm:px-5">
          <div>
            <h3 className="text-sm font-extrabold text-[#0F172A] sm:text-base">
              {posterMode === 'youth'
                ? '青年晒图版《今日护谣战报》'
                : isRumor
                  ? '长辈大字版《清朗辟谣卡》'
                  : '长辈大字版《清朗科普卡》'}
            </h3>
            <p className="text-[11px] text-[#64748B] sm:text-xs">
              1080×1440 高清 PNG · 嵌入杭州医学院官方校徽
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] transition hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            aria-label="关闭弹窗"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 2-Track Poster Mode Switcher */}
        <div className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2.5 sm:px-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white p-1 ring-1 ring-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setPosterMode('elder')}
              className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-extrabold transition ${
                posterMode === 'elder'
                  ? isRumor
                    ? 'bg-[#D92D20] text-white shadow-2xs'
                    : 'bg-[#0B5AA2] text-white shadow-2xs'
                  : 'text-[#475569]'
              }`}
            >
              <ImageDown className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                👴 <span className="hidden sm:inline">发家族群 · </span>长辈大字卡
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPosterMode('youth')}
              className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-extrabold transition ${
                posterMode === 'youth'
                  ? 'bg-[#063B70] text-white shadow-2xs'
                  : 'text-[#475569]'
              }`}
            >
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                🔥 <span className="hidden sm:inline">晒朋友圈 · </span>青年护谣战报
              </span>
            </button>
          </div>
        </div>

        {/* Preview Body */}
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto bg-[#F8FAFC] p-3.5 sm:p-5">
          {isGenerating ? (
            <div className="flex h-72 flex-col items-center justify-center gap-3 text-xs text-[#475569] sm:text-sm">
              <Loader2 className="h-8 w-8 animate-spin text-[#0B5AA2]" />
              <span>正在渲染 1080×1440 高清卡片并嵌入杭医校徽…</span>
            </div>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt="生成的适老化清朗辟谣卡预览"
              className="max-h-[52vh] w-auto rounded-xl border border-[#CBD5E1] shadow-lg sm:max-h-[56vh]"
            />
          ) : (
            <p className="text-sm text-[#D92D20]">卡片生成失败，请重试。</p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col gap-2 border-t border-[#E2E8F0] bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <button
            type="button"
            onClick={handleCopySocialCaption}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              copiedSocial
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : 'border-[#BFDBFE] bg-[#EEF6FC] text-[#063B70] hover:bg-[#DBEAFE]'
            }`}
          >
            {copiedSocial ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>
              {copiedSocial
                ? '已复制！含 #大学生网络文化节# 话题'
                : '复制小红书/朋友圈打卡文案'}
            </span>
          </button>

          <button
            type="button"
            disabled={!dataUrl || isGenerating}
            onClick={handleDownload}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold text-white shadow-xs transition disabled:opacity-50 sm:text-sm ${
              downloaded
                ? 'bg-[#16A34A] hover:bg-[#15803D]'
                : posterMode === 'youth'
                  ? 'bg-[#063B70] hover:bg-[#0B5AA2]'
                  : isRumor
                    ? 'bg-[#D92D20] hover:bg-[#B91C1C]'
                    : 'bg-[#0B5AA2] hover:bg-[#063B70]'
            }`}
          >
            {downloaded ? (
              <>
                <Check className="h-4 w-4" />
                <span>已开始下载 PNG</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>一键下载 PNG 高清大图</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
