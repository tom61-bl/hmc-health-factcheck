import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  FileSearch,
  HeartHandshake,
  Loader2,
  Zap,
} from 'lucide-react';
import type { AuthoritySource, MascotMood, PipelineStep } from '../types/factcheck';
import { MascotAvatar } from './MascotCoach';

interface AgentPipelineVizProps {
  steps: PipelineStep[];
  isRunning: boolean;
  elapsedMs: number | null;
  retrievedSources: AuthoritySource[];
  atomicPreview: string[];
}

const STEP_ICONS = {
  atomic: FileSearch,
  rag: BookOpen,
  agent1: Cpu,
  agent2: HeartHandshake,
};

const SHORT_STEP_NAMES = {
  atomic: '拆解',
  rag: '检索',
  agent1: '求真',
  agent2: '嘴替',
};

export function AgentPipelineViz({
  steps,
  isRunning,
  elapsedMs,
  retrievedSources,
  atomicPreview,
}: AgentPipelineVizProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [liveMs, setLiveMs] = useState(0);

  // Live millisecond stopwatch while Agents are collaborating
  useEffect(() => {
    if (!isRunning) return;
    const start = performance.now();
    setLiveMs(0);
    const id = window.setInterval(() => {
      setLiveMs(Math.round(performance.now() - start));
    }, 55);
    return () => window.clearInterval(id);
  }, [isRunning]);

  // Auto-expand while running, smoothly collapse once finished so mobile users immediately see verdict + mouthpiece
  useEffect(() => {
    if (isRunning) {
      setIsExpanded(true);
    } else {
      const timer = setTimeout(() => setIsExpanded(false), 320);
      return () => clearTimeout(timer);
    }
  }, [isRunning]);

  const activeStep = steps.find((s) => s.status === 'running') ?? steps[steps.length - 1];
  const doneCount = steps.filter((s) => s.status === 'done').length;
  const runningBonus = steps.some((s) => s.status === 'running') ? 0.55 : 0;
  const progressPercent = Math.min(100, Math.round(((doneCount + runningBonus) / steps.length) * 100));

  const pipelineMascotMood: MascotMood = !isRunning
    ? 'celebrate'
    : activeStep?.id === 'agent1' || activeStep?.id === 'agent2'
      ? 'thinking'
      : 'checking';

  const displaySeconds = isRunning
    ? (liveMs / 1000).toFixed(2)
    : ((elapsedMs ?? liveMs) / 1000).toFixed(2);

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className={`mx-auto mt-3.5 max-w-6xl overflow-hidden rounded-2xl border bg-white shadow-xs transition-colors sm:mt-4 ${
        isRunning ? 'border-[#0B5AA2]/45 ring-2 ring-[#0B5AA2]/10' : 'border-[#E2E8F0]'
      }`}
    >
      {/* Animated Cyber-Medical Light-Beam Progress Track */}
      <div className="relative h-1 w-full overflow-hidden bg-[#EEF6FC]">
        <motion.div
          className="relative h-full bg-gradient-to-r from-[#063B70] via-[#0B5AA2] to-[#38BDF8]"
          initial={{ width: '0%' }}
          animate={{ width: `${progressPercent}%` }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          {isRunning && (
            <span className="animate-scan-shimmer absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/80 to-transparent" />
          )}
        </motion.div>
      </div>

      <div className="p-3 sm:p-4">
        {/* Compact Top Bar with Live Millisecond Telemetry */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="relative flex shrink-0 items-center justify-center">
              {isRunning && (
                <span className="animate-eagle-pulse absolute -inset-0.5 rounded-2xl border-2 border-[#0B5AA2]/45 bg-[#EEF6FC]" />
              )}
              <MascotAvatar mood={pipelineMascotMood} size={38} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-xs font-extrabold text-[#0F172A] sm:text-sm">
                  {isRunning
                    ? `双 Agent 协作 · ${activeStep?.title ?? '循证分析中'}`
                    : `双 Agent 循证完成（${atomicPreview.length} 论断 · ${retrievedSources.length} 出处）`}
                </h2>
              </div>
              <p className="truncate font-mono text-[11px] text-[#475569]">
                {isRunning ? `▸ ${activeStep?.log ?? ''}` : `✓ ${activeStep?.log ?? ''}`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                isRunning
                  ? 'bg-[#EEF6FC] text-[#0B5AA2] ring-1 ring-[#BFDBFE]'
                  : 'bg-[#F0FDF4] text-[#15803D] ring-1 ring-[#BBF7D0]'
              }`}
            >
              {isRunning ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Zap className="h-3 w-3 text-[#16A34A]" />
              )}
              <span>{displaySeconds}s</span>
            </span>

            {!isRunning && (
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="inline-flex items-center gap-0.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-bold text-[#475569] transition hover:bg-[#EEF6FC] hover:text-[#063B70]"
              >
                <span>{isExpanded ? '收起' : '过程'}</span>
                {isExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Sleek 4-Node Process Strip */}
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden"
            >
              {/* Ultra-compact 4-column node bar on BOTH mobile & desktop! */}
              <div className="mt-3 grid grid-cols-4 gap-1.5 sm:gap-2.5">
                {steps.map((step) => {
                  const Icon = STEP_ICONS[step.id];
                  const isStepRunning = step.status === 'running';
                  const isStepDone = step.status === 'done';

                  return (
                    <motion.div
                      key={step.id}
                      animate={{
                        scale: isStepRunning ? 1.02 : 1,
                      }}
                      transition={{ duration: 0.18 }}
                      className={`relative rounded-xl border p-2 transition-all sm:p-3 ${
                        isStepRunning
                          ? 'border-[#0B5AA2] bg-[#EEF6FC] shadow-xs ring-2 ring-[#0B5AA2]/15'
                          : isStepDone
                            ? 'border-[#BFDBFE] bg-[#F8FAFC]'
                            : 'border-[#E2E8F0] bg-white opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`inline-flex items-center rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                            isStepRunning
                              ? 'bg-[#0B5AA2] text-white'
                              : isStepDone
                                ? 'bg-[#063B70] text-white'
                                : 'bg-[#E2E8F0] text-[#475569]'
                          }`}
                        >
                          S{step.stepNumber}
                        </span>
                        {isStepRunning ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0B5AA2]" />
                        ) : isStepDone ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#0B5AA2]" />
                        ) : (
                          <Icon className="h-3.5 w-3.5 text-[#94A3B8]" />
                        )}
                      </div>

                      <div className="mt-1.5 text-[11px] font-extrabold text-[#0F172A] sm:text-xs">
                        <span className="sm:hidden">{SHORT_STEP_NAMES[step.id]}</span>
                        <span className="hidden sm:inline">{step.title}</span>
                      </div>
                      <p className="mt-0.5 hidden line-clamp-2 text-[11px] leading-snug text-[#475569] sm:block">
                        {step.log}
                      </p>
                    </motion.div>
                  );
                })}
              </div>

              {/* Sliding RAG Authority Chips */}
              {retrievedSources.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#F1F5F9] pt-2.5">
                  <span className="text-[11px] font-bold text-[#063B70]">RAG 命中：</span>
                  {retrievedSources.map((src) => (
                    <span
                      key={src.id}
                      className="inline-flex items-center gap-1 rounded-md border border-[#BFDBFE] bg-[#EEF6FC]/70 px-2 py-0.5 text-[11px] font-semibold text-[#063B70]"
                    >
                      <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#0B5AA2] text-[9px] font-bold text-white">
                        {src.id}
                      </span>
                      <span>{src.organization}</span>
                    </span>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.section>
  );
}
