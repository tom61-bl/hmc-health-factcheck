import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, CheckCircle2, Cpu, FileSearch, HeartHandshake, Loader2 } from 'lucide-react';
import type { AuthoritySource, MascotMood, PipelineStep } from '../types/factcheck';
import { MascotAvatar } from './MascotCoach';

interface AgentPipelineVizProps {
  steps: PipelineStep[];
  isRunning: boolean;
  retrievedSources: AuthoritySource[];
  atomicPreview: string[];
}

const STEP_ICONS = {
  atomic: FileSearch,
  rag: BookOpen,
  agent1: Cpu,
  agent2: HeartHandshake,
};

export function AgentPipelineViz({
  steps,
  isRunning,
  retrievedSources,
  atomicPreview,
}: AgentPipelineVizProps) {
  const activeStep = steps.find((s) => s.status === 'running') ?? steps[steps.length - 1];
  const pipelineMascotMood: MascotMood = !isRunning
    ? 'celebrate'
    : activeStep?.id === 'agent1' || activeStep?.id === 'agent2'
      ? 'thinking'
      : 'checking';

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="mx-auto mt-5 max-w-6xl rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs sm:mt-6 sm:p-5"
    >
      {/* Header with Live Mascot Mood + Eagle-Eye Scanning */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="relative flex shrink-0 items-center justify-center">
            {isRunning && (
              <span className="animate-eagle-pulse absolute -inset-0.5 rounded-2xl border-2 border-[#0B5AA2]/40 bg-[#EEF6FC]" />
            )}
            <MascotAvatar mood={pipelineMascotMood} size={46} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-[#0F172A] sm:text-base">
              双智能体实时循证协作流水线
            </h2>
            <p className="truncate text-xs text-[#475569]">{activeStep?.log ?? '准备就绪'}</p>
          </div>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold sm:px-3 sm:text-xs ${
            isRunning
              ? 'bg-[#EEF6FC] text-[#0B5AA2] ring-1 ring-[#BFDBFE]'
              : 'bg-[#F0FDF4] text-[#15803D] ring-1 ring-[#BBF7D0]'
          }`}
        >
          {isRunning ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>鹰眼扫描中</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>4 步核查完成</span>
            </>
          )}
        </span>
      </div>

      {/* Responsive Grid: compact 2x2 on mobile, 4-in-a-row on desktop */}
      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {steps.map((step) => {
          const Icon = STEP_ICONS[step.id];
          const isStepRunning = step.status === 'running';
          const isStepDone = step.status === 'done';

          return (
            <div
              key={step.id}
              className={`relative rounded-xl border p-2.5 transition-all sm:p-3.5 ${
                isStepRunning
                  ? 'border-[#0B5AA2] bg-[#EEF6FC]/80 shadow-xs ring-2 ring-[#0B5AA2]/15'
                  : isStepDone
                    ? 'border-[#BFDBFE] bg-[#F8FAFC]'
                    : 'border-[#E2E8F0] bg-white opacity-70'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold sm:px-2 sm:text-[11px] ${
                    isStepRunning
                      ? 'bg-[#0B5AA2] text-white'
                      : isStepDone
                        ? 'bg-[#063B70] text-white'
                        : 'bg-[#E2E8F0] text-[#475569]'
                  }`}
                >
                  S{step.stepNumber} · {step.agentTag}
                </span>
                {isStepRunning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0B5AA2]" />
                ) : isStepDone ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#0B5AA2]" />
                ) : (
                  <Icon className="h-3.5 w-3.5 text-[#94A3B8]" />
                )}
              </div>

              <div className="mt-1.5 flex items-center gap-1.5 sm:mt-2.5">
                <Icon
                  className={`hidden h-4 w-4 shrink-0 sm:block ${
                    isStepRunning || isStepDone ? 'text-[#0B5AA2]' : 'text-[#94A3B8]'
                  }`}
                />
                <h3 className="text-xs font-extrabold text-[#0F172A] sm:text-sm">{step.title}</h3>
              </div>
              <p className="mt-1 hidden line-clamp-2 text-xs leading-relaxed text-[#475569] sm:block">
                {step.log}
              </p>
            </div>
          );
        })}
      </div>

      {/* Live Sliding Preview of RAG Authority Cards */}
      <AnimatePresence>
        {(atomicPreview.length > 0 || retrievedSources.length > 0) && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 grid grid-cols-1 gap-2.5 border-t border-[#F1F5F9] pt-3 md:grid-cols-2"
          >
            {atomicPreview.length > 0 && (
              <div className="rounded-xl bg-[#F8FAFC] p-2.5 sm:p-3">
                <div className="mb-1.5 text-[11px] font-bold text-[#64748B]">
                  已拆解原子论断（{atomicPreview.length} 条）
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {atomicPreview.map((claim, i) => (
                    <span
                      key={i}
                      className="rounded-lg border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] text-[#334155] sm:px-2.5 sm:py-1 sm:text-xs"
                    >
                      #{i + 1} {claim}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {retrievedSources.length > 0 && (
              <div className="rounded-xl bg-[#EEF6FC]/60 p-2.5 sm:p-3">
                <div className="mb-1.5 text-[11px] font-bold text-[#063B70]">
                  RAG 命中权威指南（{retrievedSources.length} 份）
                </div>
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  {retrievedSources.map((src) => (
                    <motion.div
                      key={src.id}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex max-w-full items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-2 py-1 text-[11px] shadow-2xs sm:px-2.5 sm:text-xs"
                    >
                      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0B5AA2] text-[10px] font-bold text-white">
                        {src.id}
                      </span>
                      <span className="truncate font-semibold text-[#063B70]">{src.organization}</span>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
