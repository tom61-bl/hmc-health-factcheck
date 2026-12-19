import { useEffect, useRef, useState } from 'react';
import { AgentPipelineViz } from './components/AgentPipelineViz';
import { ComplianceModal } from './components/ComplianceModal';
import { DualTrackResult } from './components/DualTrackResult';
import { FactCheckCardModal } from './components/FactCheckCardModal';
import { HeaderBar } from './components/HeaderBar';
import { QuickQuizModal } from './components/QuickQuizModal';
import { RumorInputBench } from './components/RumorInputBench';
import {
  createInitialPipelineSteps,
  runDualAgentPipeline,
} from './services/agentOrchestrator';
import type {
  ApiConfig,
  AuthoritySource,
  CardPosterMode,
  FactCheckResult,
  PipelineStep,
} from './types/factcheck';

const DEFAULT_API_CONFIG: ApiConfig = {
  mode: 'demo',
  providerPreset: 'zhipu',
  baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
  apiKey: (import.meta.env.VITE_DEFAULT_API_KEY as string | undefined) ?? '',
  model: 'glm-4-flash',
  enableWebSearch: true,
};

const GUARDED_COUNT_STORAGE_KEY = 'hmc_factcheck_guarded_count';
const API_CONFIG_STORAGE_KEY = 'hmc_factcheck_api_config_v2';
const RECENT_QUERIES_STORAGE_KEY = 'hmc_factcheck_recent_queries';

export default function App() {
  const resultSectionRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [steps, setSteps] = useState<PipelineStep[]>(createInitialPipelineSteps());
  const [retrievedSources, setRetrievedSources] = useState<AuthoritySource[]>([]);
  const [atomicPreview, setAtomicPreview] = useState<string[]>([]);
  const [result, setResult] = useState<FactCheckResult | null>(null);
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [cardModalMode, setCardModalMode] = useState<CardPosterMode>('elder');
  const [isComplianceOpen, setIsComplianceOpen] = useState(false);
  const [isQuizOpen, setIsQuizOpen] = useState(false);
  const [recentQueries, setRecentQueries] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_QUERIES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          return parsed.filter((x): x is string => typeof x === 'string').slice(0, 5);
        }
      }
    } catch {
      // Ignore invalid JSON
    }
    return [];
  });
  const [apiConfig, setApiConfig] = useState<ApiConfig>(() => {
    try {
      const raw = localStorage.getItem(API_CONFIG_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_API_CONFIG, ...(JSON.parse(raw) as Partial<ApiConfig>) };
      }
    } catch {
      // Ignore invalid JSON
    }
    return DEFAULT_API_CONFIG;
  });
  const [guardedCount, setGuardedCount] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(GUARDED_COUNT_STORAGE_KEY));
      return Number.isFinite(saved) && saved >= 0 ? saved : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(GUARDED_COUNT_STORAGE_KEY, String(guardedCount));
    } catch {
      // Ignore storage quota errors
    }
  }, [guardedCount]);

  const activeVerdict = result?.verdict ?? null;

  const incrementGuardedCount = () => {
    setGuardedCount((prev) => prev + 1);
  };

  const handleRunFactCheck = async (targetQuery?: string) => {
    const cleanQuery = (targetQuery ?? query).trim();
    if (!cleanQuery || isRunning) return;

    setQuery(cleanQuery);
    setRecentQueries((prev) => {
      const next = [cleanQuery, ...prev.filter((q) => q !== cleanQuery)].slice(0, 5);
      try {
        localStorage.setItem(RECENT_QUERIES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    setIsRunning(true);
    setHasStarted(true);
    setResult(null);
    setRetrievedSources([]);
    setAtomicPreview([]);
    setSteps(createInitialPipelineSteps());

    // Smooth auto-scroll on mobile so users immediately watch pipeline & verdict
    setTimeout(() => {
      resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);

    try {
      const nextResult = await runDualAgentPipeline(cleanQuery, apiConfig, {
        onStepUpdate: (updatedSteps) => setSteps(updatedSteps),
        onSourcesRetrieved: (sources) => setRetrievedSources(sources),
        onAtomicPreview: (claims) => setAtomicPreview(claims),
      });
      setResult(nextResult);
      incrementGuardedCount();
    } finally {
      setIsRunning(false);
    }
  };

  const handleResetHome = () => {
    if (isRunning) return;
    setQuery('');
    setHasStarted(false);
    setResult(null);
    setRetrievedSources([]);
    setAtomicPreview([]);
    setSteps(createInitialPipelineSteps());
  };

  const handleSaveApiConfig = (nextCfg: ApiConfig) => {
    setApiConfig(nextCfg);
    try {
      localStorage.setItem(API_CONFIG_STORAGE_KEY, JSON.stringify(nextCfg));
    } catch {
      // Ignore storage errors
    }
  };

  const handleOpenCardModal = (mode: CardPosterMode = 'elder') => {
    setCardModalMode(mode);
    setIsCardModalOpen(true);
  };

  return (
    <div
      className={`min-h-screen flex flex-col theme-surface-transition ${
        activeVerdict === 'rumor'
          ? 'bg-gradient-to-b from-[#FEF2F2]/75 via-[#F8FAFC] to-[#F8FAFC]'
          : activeVerdict === 'science'
            ? 'bg-gradient-to-b from-[#EEF6FC]/85 via-[#F8FAFC] to-[#F8FAFC]'
            : 'bg-[#F8FAFC]'
      }`}
    >
      <HeaderBar
        activeVerdict={activeVerdict}
        apiConfig={apiConfig}
        guardedCount={guardedCount}
        onOpenCompliance={() => setIsComplianceOpen(true)}
        onResetHome={handleResetHome}
      />

      <main className="flex-1 px-3.5 pt-5 pb-8 sm:px-6 sm:pt-7 lg:pb-14">
        <RumorInputBench
          query={query}
          isRunning={isRunning}
          activeVerdict={activeVerdict}
          recentQueries={recentQueries}
          onQueryChange={setQuery}
          onSubmit={handleRunFactCheck}
          onOpenQuiz={() => setIsQuizOpen(true)}
        />

        <div ref={resultSectionRef} className="scroll-mt-16">
          {hasStarted && (
            <AgentPipelineViz
              steps={steps}
              isRunning={isRunning}
              retrievedSources={retrievedSources}
              atomicPreview={atomicPreview}
            />
          )}

          {result && (
            <DualTrackResult
              result={result}
              onOpenCardModal={handleOpenCardModal}
              onOpenApiModal={() => setIsComplianceOpen(true)}
              onCopySuccess={incrementGuardedCount}
            />
          )}
        </div>
      </main>

      <footer
        className={`border-t border-[#E2E8F0] bg-white/85 pt-4 text-center text-[11px] text-[#64748B] sm:text-xs ${
          result ? 'pb-24 lg:pb-4' : 'pb-4'
        }`}
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4">
          <span className="font-bold text-[#063B70]">
            杭州医学院护理专业 · 《“护”眼识谣》1925–2026 求真博爱
          </span>
          <span className="hidden sm:inline">·</span>
          <span>已收录 22 大高频家族群健康专题 · 央视网 / 国家卫健委 / 疾控 / 三甲医院 / 丁香医生实证（AI 辅助科普不替代临床诊疗）</span>
        </div>
      </footer>

      <FactCheckCardModal
        isOpen={isCardModalOpen}
        initialMode={cardModalMode}
        result={result}
        guardedCount={guardedCount}
        onClose={() => setIsCardModalOpen(false)}
        onExportSuccess={incrementGuardedCount}
      />

      <ComplianceModal
        isOpen={isComplianceOpen}
        apiConfig={apiConfig}
        onSaveApiConfig={handleSaveApiConfig}
        onClose={() => setIsComplianceOpen(false)}
      />

      <QuickQuizModal
        isOpen={isQuizOpen}
        onClose={() => setIsQuizOpen(false)}
        onInspectCase={handleRunFactCheck}
        onQuizComplete={incrementGuardedCount}
      />
    </div>
  );
}
