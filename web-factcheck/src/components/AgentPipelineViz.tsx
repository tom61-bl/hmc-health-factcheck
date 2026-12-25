import { useState } from 'react';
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
  const [isExpanded, setIsExpanded] = useState(false);

  const activeStep = steps.find((s) => s.status === 'running') ?? steps[steps.length - 1];
  const pipelineMascotMood: MascotMood = !isRunning
    ? 'celebrate'
    : activeStep?.id === 'agent1' || activeStep?.id === 'agent2'
      ? 'thinking'
      : 'checking';

  const showDetails = isRunning || isExpanded;

  return (
    <section className="mx-auto mt-3 max-w-5xl rounded-2xl border border-[#E6E3DC] bg-white px-3.5 py-2.5 shadow-2xs sm:px-4">
      {/* Quiet Editorial Provenance Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          {isRunning ? (
            <MascotAvatar mood={pipelineMascotMood} size={34} />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0B5AA2]" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#14181F]">
              {isRunning
                ? activeStep?.log || '正在循证核查并生成亲情嘴替…'
                : `双 Agent 循证完成 · 拆解 ${atomicPreview.length} 要点 · 依据 ${retrievedSources.length} 份来源${
                    elapsedMs !== null && elapsedMs >= 100
                      ? ` · ${(elapsedMs / 1000).toFixed(1)}s`
                      : ' · 瞬时命中'
                  }`}
            </p>
          </div>
        </div>

        {isRunning ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EEF5FB] px-2.5 py-0.5 text-[11px] font-bold text-[#0B5AA2]">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>核查中</span>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#E6E3DC] bg-[#F9F8F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#525B6B] transition hover:text-[#063B70]"
          >
            <span>{isExpanded ? '收起路径' : '查看路径'}</span>
            {isExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Collapsible 4-Step Editorial Strip */}
      <AnimatePresence initial={false}>
        {showDetails && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-2.5 grid grid-cols-4 gap-1.5 border-t border-[#F0EDE6] pt-2.5 sm:gap-2.5">
              {steps.map((step) => {
                const Icon = STEP_ICONS[step.id];
                const isStepRunning = step.status === 'running';
                const isStepDone = step.status === 'done';

                return (
                  <div
                    key={step.id}
                    className={`rounded-xl border p-2 transition-colors sm:p-2.5 ${
                      isStepRunning
                        ? 'border-[#0B5AA2] bg-[#EEF5FB]'
                        : isStepDone
                          ? 'border-[#E6E3DC] bg-[#F9F8F6]'
                          : 'border-[#F0EDE6] bg-white opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-bold text-[#525B6B]">
                        0{step.stepNumber}
                      </span>
                      {isStepRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0B5AA2]" />
                      ) : isStepDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0B5AA2]" />
                      ) : (
                        <Icon className="h-3.5 w-3.5 text-[#9CA3AF]" />
                      )}
                    </div>
                    <div className="mt-1 text-[11px] font-bold text-[#14181F] sm:text-xs">
                      <span className="sm:hidden">{SHORT_STEP_NAMES[step.id]}</span>
                      <span className="hidden sm:inline">{step.title}</span>
                    </div>
                    <p className="mt-0.5 hidden line-clamp-2 text-[11px] leading-snug text-[#525B6B] sm:block">
                      {step.log}
                    </p>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
