import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AgentPipelineViz } from './components/AgentPipelineViz';
import { DualTrackResult } from './components/DualTrackResult';
import { HeaderBar } from './components/HeaderBar';
import { RumorInputBench } from './components/RumorInputBench';
import {
  createInitialPipelineSteps,
  runDualAgentPipeline,
} from './services/agentOrchestrator';
import { ALL_FACTCHECK_CASES } from './services/ragEngine';
import type {
  ApiConfig,
  AuthoritySource,
  CardPosterMode,
  FactCheckResult,
  PipelineStep,
} from './types/factcheck';

const FactCheckCardModal = lazy(() =>
  import('./components/FactCheckCardModal').then((m) => ({ default: m.FactCheckCardModal })),
);
const ComplianceModal = lazy(() =>
  import('./components/ComplianceModal').then((m) => ({ default: m.ComplianceModal })),
);

// Security guardrail: NEVER inline client-side API keys into public static bundles.
// All live queries route securely through our same-origin Cloudflare Pages `_worker.js` proxy (/api/factcheck).
const DEFAULT_API_CONFIG: ApiConfig = {
  mode: 'demo',
  providerPreset: 'deepseek',
  baseUrl: 'https://api.deepseek.com/v1',
  apiKey: '',
  model: 'deepseek-chat',
  enableWebSearch: false,
};

const API_CONFIG_STORAGE_KEY = 'hmc_factcheck_api_config_v2';
const RECENT_QUERIES_STORAGE_KEY = 'hmc_factcheck_recent_queries';

export default function App() {
  const resultSectionRef = useRef<HTMLDivElement | null>(null);
  const deepLinkBootedRef = useRef(false);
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
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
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

  const activeVerdict = result?.verdict ?? null;

  const syncUrlParams = (res: FactCheckResult) => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('topic');
      url.searchParams.delete('q');
      if (res.matchedCaseId) {
        url.searchParams.set('topic', res.matchedCaseId);
      } else {
        url.searchParams.set('q', res.query.slice(0, 80));
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history API errors
    }
  };

  const handleRunFactCheck = async (targetQuery?: string, skipScroll = false) => {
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
    setElapsedMs(null);
    setRetrievedSources([]);
    setAtomicPreview([]);
    setSteps(createInitialPipelineSteps());

    const startAt = performance.now();

    if (!skipScroll) {
      setTimeout(() => {
        resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }

    try {
      const nextResult = await runDualAgentPipeline(cleanQuery, apiConfig, {
        onStepUpdate: (updatedSteps) => setSteps(updatedSteps),
        onSourcesRetrieved: (sources) => setRetrievedSources(sources),
        onAtomicPreview: (claims) => setAtomicPreview(claims),
      });
      setElapsedMs(Math.round(performance.now() - startAt));
      setResult(nextResult);
      syncUrlParams(nextResult);
    } finally {
      setIsRunning(false);
    }
  };

  // Support shareable deep links: ?topic=grapefruit-bp-meds or ?q=...
  useEffect(() => {
    if (deepLinkBootedRef.current) return;
    deepLinkBootedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const topicId = params.get('topic');
    const qParam = params.get('q');

    if (topicId) {
      const found = ALL_FACTCHECK_CASES.find((c) => c.id === topicId);
      if (found) {
        void handleRunFactCheck(found.query, true);
        return;
      }
    }
    if (qParam && qParam.trim()) {
      void handleRunFactCheck(qParam.trim(), true);
    }
  }, []);

  // Pre-warm same-origin Pages Function on initial load (zero cross-domain TLS overhead!)
  useEffect(() => {
    const healthUrl =
      typeof window !== 'undefined' && window.location.hostname.endsWith('.pages.dev')
        ? '/api/health'
        : 'https://hmc-health-factcheck.pages.dev/api/health';
    void fetch(healthUrl, {
      method: 'GET',
      cache: 'no-store',
    }).catch(() => {
      // Silent best-effort warmup
    });
  }, []);

  const handleResetHome = () => {
    if (isRunning) return;
    setQuery('');
    setHasStarted(false);
    setResult(null);
    setRetrievedSources([]);
    setAtomicPreview([]);
    setSteps(createInitialPipelineSteps());
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('topic');
      url.searchParams.delete('q');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore
    }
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
          ? 'bg-gradient-to-b from-[#FDF2F2]/65 via-[#F9F8F6] to-[#F9F8F6]'
          : activeVerdict === 'science'
            ? 'bg-gradient-to-b from-[#EEF5FB]/75 via-[#F9F8F6] to-[#F9F8F6]'
            : 'bg-[#F9F8F6]'
      }`}
    >
      <HeaderBar
        activeVerdict={activeVerdict}
        onOpenCompliance={() => setIsComplianceOpen(true)}
        onResetHome={handleResetHome}
      />

      <main className="flex-1 px-3.5 pt-3.5 pb-8 sm:px-6 sm:pt-6 lg:pb-14">
        <RumorInputBench
          query={query}
          isRunning={isRunning}
          isCompact={hasStarted}
          activeVerdict={activeVerdict}
          recentQueries={recentQueries}
          onQueryChange={setQuery}
          onSubmit={(q) => void handleRunFactCheck(q)}
        />

        <div ref={resultSectionRef} className="scroll-mt-16">
          {hasStarted && (
            <AgentPipelineViz
              steps={steps}
              isRunning={isRunning}
              elapsedMs={elapsedMs}
              retrievedSources={retrievedSources}
              atomicPreview={atomicPreview}
            />
          )}

          {result && (
            <DualTrackResult
              result={result}
              onOpenCardModal={handleOpenCardModal}
              onOpenApiModal={() => setIsComplianceOpen(true)}
              onRetry={(q) => void handleRunFactCheck(q)}
            />
          )}
        </div>
      </main>

      <footer
        className={`border-t border-[#E6E3DC] bg-white/80 pt-4 text-center text-[11px] text-[#525B6B] sm:text-xs ${
          result ? 'pb-24 lg:pb-4' : 'pb-4'
        }`}
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4">
          <span className="font-bold text-[#063B70]">
            杭医青年 · 暖言辟谣
          </span>
          <span className="hidden sm:inline">·</span>
          <span>内置 {ALL_FACTCHECK_CASES.length} 大核验循证专题（科普参考不替代临床诊疗）</span>
        </div>
      </footer>

      <Suspense fallback={null}>
        {isCardModalOpen && (
          <FactCheckCardModal
            isOpen={isCardModalOpen}
            initialMode={cardModalMode}
            result={result}
            onClose={() => setIsCardModalOpen(false)}
          />
        )}

        {isComplianceOpen && (
          <ComplianceModal
            isOpen={isComplianceOpen}
            apiConfig={apiConfig}
            onSaveApiConfig={handleSaveApiConfig}
            onClose={() => setIsComplianceOpen(false)}
          />
        )}
      </Suspense>
    </div>
  );
}
