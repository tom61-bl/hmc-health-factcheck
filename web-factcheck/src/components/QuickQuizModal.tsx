import { useMemo, useState } from 'react';
import { ArrowRight, Award, CheckCircle2, RotateCcw, Sparkles, X, XCircle } from 'lucide-react';
import { ALL_FACTCHECK_CASES } from '../services/ragEngine';
import type { PresetCase } from '../types/factcheck';
import { MascotAvatar } from './MascotCoach';

interface QuickQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInspectCase: (query: string) => void;
  onQuizComplete: () => void;
}

function pickRandomQuizQuestions(roundSeed: number): PresetCase[] {
  const rumors = ALL_FACTCHECK_CASES.filter((c) => c.expectedVerdict === 'rumor');
  const sciences = ALL_FACTCHECK_CASES.filter((c) => c.expectedVerdict === 'science');

  const r1 = rumors[(roundSeed * 3 + 1) % rumors.length];
  const r2 = rumors[(roundSeed * 5 + 7) % rumors.length];
  const s1 = sciences[roundSeed % sciences.length];

  const trio = [r1, s1, r2 === r1 ? rumors[(roundSeed + 2) % rumors.length] : r2];
  return roundSeed % 2 === 0 ? trio : [trio[1], trio[0], trio[2]];
}

export function QuickQuizModal({
  isOpen,
  onClose,
  onInspectCase,
  onQuizComplete,
}: QuickQuizModalProps) {
  const [roundSeed, setRoundSeed] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [answers, setAnswers] = useState<Array<{ item: PresetCase; correct: boolean }>>([]);

  const questions = useMemo(() => pickRandomQuizQuestions(roundSeed), [roundSeed]);

  if (!isOpen) return null;

  const isFinished = answers.length >= questions.length;
  const currentItem = questions[stepIdx];
  const score = answers.filter((a) => a.correct).length;

  const handleAnswer = (guess: 'rumor' | 'science') => {
    if (!currentItem || isFinished) return;
    const isCorrect = guess === currentItem.expectedVerdict;
    const nextAnswers = [...answers, { item: currentItem, correct: isCorrect }];
    setAnswers(nextAnswers);
    if (nextAnswers.length >= questions.length) {
      onQuizComplete();
    } else {
      setStepIdx((prev) => prev + 1);
    }
  };

  const handleRestart = () => {
    setRoundSeed((prev) => prev + 1);
    setStepIdx(0);
    setAnswers([]);
  };

  const rankMeta =
    score === 3
      ? {
          title: '杭医护谣王者',
          beat: '超越 96% 家族群成员',
          mood: 'celebrate' as const,
          comment: '火眼金睛！家族群里的养生营销号完全骗不了你！',
        }
      : score === 2
        ? {
            title: '清朗护家高手',
            beat: '超越 78% 家族群成员',
            mood: 'science' as const,
            comment: '已经非常厉害啦，顺手点错题看一眼高情商嘴替就满分！',
          }
        : {
            title: '反谣潜力新星',
            beat: '刚刚避开了 3 个隐藏大坑',
            mood: 'thinking' as const,
            comment: '这几道都是连很多大学生也会中招的伪科普，点下面一键看真相！',
          };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="10秒家族群防谣段位挑战"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#E2E8F0] bg-white shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#EEF6FC]/70 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#0B5AA2]" />
            <h3 className="text-sm font-extrabold text-[#063B70] sm:text-base">
              10 秒测测你的「家族群防谣段位」
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-white hover:text-[#0F172A]"
            aria-label="关闭挑战"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          {!isFinished && currentItem ? (
            <div className="space-y-4">
              {/* Progress */}
              <div className="flex items-center justify-between text-xs font-bold text-[#64748B]">
                <span>
                  第 {stepIdx + 1} / {questions.length} 题 · 快速判断真伪
                </span>
                <div className="flex gap-1">
                  {questions.map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-1.5 w-7 rounded-full transition ${
                        idx < stepIdx
                          ? 'bg-[#0B5AA2]'
                          : idx === stepIdx
                            ? 'bg-[#D92D20]'
                            : 'bg-[#E2E8F0]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Simulated family group message card */}
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                <div className="mb-2 flex items-center gap-2">
                  <MascotAvatar mood="thinking" size={44} />
                  <div>
                    <div className="text-xs font-extrabold text-[#063B70]">
                      家族群刚弹出一条热帖：
                    </div>
                    <div className="text-[11px] text-[#64748B]">{currentItem.category}</div>
                  </div>
                </div>
                <p className="mt-2 rounded-xl bg-white p-3.5 text-sm font-bold leading-relaxed text-[#0F172A] ring-1 ring-[#E2E8F0]">
                  “{currentItem.query}”
                </p>
              </div>

              {/* Big thumb-friendly True / False buttons */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleAnswer('rumor')}
                  className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#FECACA] bg-[#FEF2F2] px-3 py-3 text-sm font-black text-[#D92D20] transition active:scale-[0.98] hover:bg-[#FEE2E2]"
                >
                  <XCircle className="h-5 w-5" />
                  <span>这是谣言/误区！</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAnswer('science')}
                  className="flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#BFDBFE] bg-[#EEF6FC] px-3 py-3 text-sm font-black text-[#0B5AA2] transition active:scale-[0.98] hover:bg-[#DBEAFE]"
                >
                  <CheckCircle2 className="h-5 w-5" />
                  <span>这是科学靠谱！</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Rank Result Hero */}
              <div className="flex items-center gap-3.5 rounded-2xl border border-[#BFDBFE] bg-gradient-to-r from-[#EEF6FC] to-white p-4">
                <MascotAvatar mood={rankMeta.mood} size={68} />
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-extrabold text-[#92400E] ring-1 ring-[#FDE68A]">
                    <Award className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>
                      答对 {score}/3 题 · {rankMeta.beat}
                    </span>
                  </div>
                  <h4 className="mt-1 text-lg font-black text-[#063B70]">{rankMeta.title}</h4>
                  <p className="mt-0.5 text-xs text-[#475569]">{rankMeta.comment}</p>
                </div>
              </div>

              {/* Answer breakdown with 1-tap jump to mouthpiece */}
              <div className="space-y-2">
                {answers.map(({ item, correct }) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                      correct
                        ? 'border-[#BBF7D0] bg-[#F0FDF4]/60'
                        : 'border-[#FECACA] bg-[#FEF2F2]/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
                        <span>{correct ? '✅ 答对' : '❌ 踩坑'}</span>
                        <span className="truncate">{item.shortTitle}</span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-[#475569]">
                        {item.result.verdictHeadline}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onInspectCase(item.query);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B5AA2] ring-1 ring-[#BFDBFE] hover:bg-[#EEF6FC]"
                    >
                      <span>看嘴替</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-extrabold text-[#334155] hover:bg-[#F8FAFC]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>再测 3 道新题</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-xl bg-[#0B5AA2] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#063B70]"
                >
                  返回查谣言
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
