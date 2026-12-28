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

  const runningSteps = steps.filter((s) => s.status === 'running');
  const isParallelAgents = runningSteps.length >= 2;
  const activeStep = runningSteps[0] ?? steps[steps.length - 1];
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
                ? isParallelAgents
                  ? '双 Agent 并行协作：Agent 1 循证核查 ∥ Agent 2 亲情嘴替生成…'
                  : activeStep?.log || '正在循证核查并生成亲情嘴替…'
                : `双 Agent 循证完成 · 拆解 ${atomicPreview.length} 要点 · 依据 ${retrievedSources.length} 份来源${
                    elapsedMs !== null && elapsedMs >= 100
                      ? ` · ${(elapsedMs / 1000).toFixed(1)}s`
                      : ' · 瞬时命中'
                  }`}
            </p>
          </div>
        </div>

        {isRunning ? (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              isParallelAgents
                ? 'bg-gradient-to-r from-[#EEF5FB] to-[#FDF2F2] text-[#063B70] ring-1 ring-[#C5DCF2]'
                : 'bg-[#EEF5FB] text-[#0B5AA2]'
            }`}
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0B5AA2] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#0B5AA2]" />
            </span>
            <span>{isParallelAgents ? '双 Agent 并行' : '流水线启动'}</span>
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

      {/* Collapsible 4-Step Waterfall + Parallel Multi-Agent Glow Strip */}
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
                const isAgent2 = step.id === 'agent2';

                return (
                  <motion.div
                    key={step.id}
                    animate={
                      isStepRunning
                        ? { scale: [1, 1.02, 1] }
                        : { scale: 1 }
                    }
                    transition={
                      isStepRunning
                        ? { duration: 1.3, repeat: Infinity, ease: 'easeInOut' }
                        : { duration: 0.2 }
                    }
                    className={`relative overflow-hidden rounded-xl border p-2 transition-all sm:p-2.5 ${
                      isStepRunning
                        ? isAgent2
                          ? 'border-[#C81E1E]/60 bg-[#FDF2F2] ring-2 ring-[#C81E1E]/15 shadow-xs'
                          : 'border-[#0B5AA2] bg-[#EEF5FB] ring-2 ring-[#0B5AA2]/15 shadow-xs'
                        : isStepDone
                          ? 'border-[#C5DCF2]/70 bg-[#F9F8F6]'
                          : 'border-[#F0EDE6] bg-white opacity-55'
                    }`}
                  >
                    {/* Flowing Shimmer Beam on Active Cards */}
                    {isStepRunning && (
                      <motion.div
                        initial={{ x: '-100%' }}
                        animate={{ x: '200%' }}
                        transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }}
                        className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 w-1/2 ${
                          isAgent2
                            ? 'bg-gradient-to-r from-transparent via-[#C81E1E] to-transparent'
                            : 'bg-gradient-to-r from-transparent via-[#0B5AA2] to-transparent'
                        }`}
                      />
                    )}

                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[10px] font-extrabold ${
                          isStepRunning
                            ? isAgent2
                              ? 'text-[#C81E1E]'
                              : 'text-[#0B5AA2]'
                            : 'text-[#525B6B]'
                        }`}
                      >
                        0{step.stepNumber}
                      </span>
                      {isStepRunning ? (
                        <Loader2
                          className={`h-3.5 w-3.5 animate-spin ${
                            isAgent2 ? 'text-[#C81E1E]' : 'text-[#0B5AA2]'
                          }`}
                        />
                      ) : isStepDone ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0B5AA2]" />
                      ) : (
                        <Icon className="h-3.5 w-3.5 text-[#9CA3AF]" />
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[11px] font-bold text-[#14181F] sm:text-xs">
                      <span className="truncate sm:hidden">{SHORT_STEP_NAMES[step.id]}</span>
                      <span className="hidden truncate sm:inline">{step.title}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[10px] leading-snug text-[#525B6B] sm:line-clamp-2 sm:text-[11px]">
                      {step.log}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
