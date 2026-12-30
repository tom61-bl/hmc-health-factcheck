import { useEffect, useState } from 'react';
import { Check, Copy, Download, Flame, ImageDown, Loader2, X } from 'lucide-react';
import { renderFactCheckCardDataUrl } from '../services/cardGenerator';
import type { CardPosterMode, FactCheckResult } from '../types/factcheck';

interface FactCheckCardModalProps {
  isOpen: boolean;
  initialMode: CardPosterMode;
  result: FactCheckResult | null;
  onClose: () => void;
}

export function FactCheckCardModal({
  isOpen,
  initialMode,
  result,
  onClose,
}: FactCheckCardModalProps) {
  const [posterMode, setPosterMode] = useState<CardPosterMode>(initialMode);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [copiedSocial, setCopiedSocial] = useState(false);

  useEffect(() => {
    setPosterMode(initialMode);
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen || !result) return;
    let cancelled = false;
    setIsGenerating(true);
    setHasError(false);
    setDownloaded(false);

    renderFactCheckCardDataUrl(result, posterMode)
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url);
          setIsGenerating(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHasError(true);
          setIsGenerating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, result, posterMode]);

  if (!isOpen || !result) return null;

  const isRumor = result.verdict === 'rumor';
  const fileName =
    posterMode === 'youth'
      ? `暖言辟谣-硬刚vs温柔-${result.matchedCaseId ?? 'custom'}.png`
      : isRumor
        ? `暖言辟谣-长辈大字图-${result.matchedCaseId ?? 'custom'}.png`
        : `暖言辟谣-长辈科普图-${result.matchedCaseId ?? 'custom'}.png`;

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 2500);
  };

  const handleCopySocialCaption = async () => {
    const caption = `${result.contrast.socialShareHook}\n\n用《暖言辟谣》直接生成不吵架的亲情嘴替和长辈大字图，扫码直达同款解释 👇\n${window.location.href}\n\n#大学生网络文化节# @校园好网民 #暖言辟谣# #杭医青年#`;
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14181F]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="适老化清朗辟谣卡预览"
    >
      <div className="relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#E6E3DC] bg-white shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6E3DC] px-4 py-3.5 sm:px-5">
          <div>
            <h3 className="text-sm font-extrabold text-[#14181F] sm:text-base">
              {posterMode === 'youth'
                ? '硬刚 vs 嘴替对比战报'
                : isRumor
                  ? '长辈大字《清朗辟谣卡》'
                  : '长辈大字《清朗科普卡》'}
            </h3>
            <p className="text-[11px] text-[#525B6B] sm:text-xs">
              手机高清竖图 · 扫码就能看同款解释
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#525B6B] transition hover:bg-[#F9F8F6] hover:text-[#14181F]"
            aria-label="关闭弹窗"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 2-Track Switcher */}
        <div className="border-b border-[#E6E3DC] bg-[#F9F8F6] px-4 py-2.5 sm:px-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white p-1 ring-1 ring-[#E6E3DC]">
            <button
              type="button"
              onClick={() => setPosterMode('elder')}
              className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-extrabold transition ${
                posterMode === 'elder'
                  ? isRumor
                    ? 'bg-[#C81E1E] text-white'
                    : 'bg-[#0B5AA2] text-white'
                  : 'text-[#525B6B]'
              }`}
            >
              <ImageDown className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                👴 <span className="hidden sm:inline">发家族群 · </span>长辈大字图
              </span>
            </button>
            <button
              type="button"
              onClick={() => setPosterMode('youth')}
              className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-extrabold transition ${
                posterMode === 'youth'
                  ? 'bg-[#063B70] text-white'
                  : 'text-[#525B6B]'
              }`}
            >
              <Flame className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                🔥 <span className="hidden sm:inline">晒朋友圈 · </span>硬刚vs温柔
              </span>
            </button>
          </div>
        </div>

        {/* Preview */}
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto bg-[#F9F8F6] p-3.5 sm:p-5">
          {isGenerating || (!dataUrl && !hasError) ? (
            <div className="flex h-72 flex-col items-center justify-center gap-3 text-xs text-[#525B6B] sm:text-sm">
              <Loader2 className="h-8 w-8 animate-spin text-[#0B5AA2]" />
              <span>正在排版报刊级高清竖图…</span>
            </div>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt="生成的适老化清朗辟谣卡预览"
              className="max-h-[52vh] w-auto rounded-xl border border-[#DDDAD2] shadow-lg sm:max-h-[56vh]"
            />
          ) : (
            <p className="text-sm text-[#C81E1E]">卡片生成失败，请重试。</p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col gap-2 border-t border-[#E6E3DC] bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <button
            type="button"
            onClick={handleCopySocialCaption}
            className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              copiedSocial
                ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                : 'border-[#C5DCF2] bg-[#EEF5FB] text-[#063B70] hover:bg-[#DBEAFE]'
            }`}
          >
            {copiedSocial ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>
              {copiedSocial ? '已复制配文，去发朋友圈吧' : '复制配文发朋友圈'}
            </span>
          </button>

          <button
            type="button"
            disabled={!dataUrl || isGenerating}
            onClick={handleDownload}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-extrabold text-white transition disabled:opacity-50 sm:text-sm ${
              downloaded
                ? 'bg-[#15803D]'
                : posterMode === 'youth'
                  ? 'bg-[#063B70] hover:bg-[#0B5AA2]'
                  : isRumor
                    ? 'bg-[#C81E1E] hover:bg-[#991B1B]'
                    : 'bg-[#0B5AA2] hover:bg-[#063B70]'
            }`}
          >
            {downloaded ? (
              <>
                <Check className="h-4 w-4" />
                <span>已保存高清竖图</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>{posterMode === 'youth' ? '保存对比竖图' : '保存长辈大字图'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
