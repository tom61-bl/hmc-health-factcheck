export type Verdict = 'rumor' | 'science' | 'uncertain';

export type ClaimStatus = 'false' | 'true' | 'misleading' | 'unverified';

export type RiskLevel = 1 | 2 | 3 | 4 | 5;

export type WeChatStyleKey = 'affectionate' | 'nursing' | 'metaphor';

export type PipelineStepId = 'atomic' | 'rag' | 'agent1' | 'agent2';

export type PipelineStepStatus = 'idle' | 'running' | 'done';

export type CardPosterMode = 'elder' | 'youth';

export type MascotMood =
  | 'welcome'
  | 'checking'
  | 'thinking'
  | 'rumor'
  | 'science'
  | 'affectionate'
  | 'nursing'
  | 'metaphor'
  | 'celebrate';

export interface AtomicClaim {
  id: string;
  text: string;
  status: ClaimStatus;
  explanation: string;
  citationIds: number[];
}

export interface AuthoritySource {
  id: number;
  title: string;
  organization: string;
  year: string;
  tag: string;
  keyMetric?: string;
  snippet: string;
  url?: string;
}

export interface WeChatReplyVariant {
  key: WeChatStyleKey;
  label: string;
  shortLabel: string;
  toneDesc: string;
  message: string;
}

export interface BluntContrastData {
  bluntMessage: string;
  bluntConsequence: string;
  parentWarmReply: string;
  socialShareHook: string;
}

export interface FactCheckResult {
  query: string;
  verdict: Verdict;
  verdictBadge: string;
  verdictHeadline: string;
  riskOrTrustLevel: RiskLevel;
  riskLabel: string;
  category: string;
  atomicClaims: AtomicClaim[];
  medicalAnalysis: string;
  nursingTip: string;
  sources: AuthoritySource[];
  wechatReplies: Record<WeChatStyleKey, WeChatReplyVariant>;
  contrast: BluntContrastData;
  cardSummaryPoints: string[];
  engineMode: 'demo' | 'live-api';
  matchType?: 'exact' | 'topic-matched' | 'uncertain' | 'live-api';
  matchNote?: string;
  matchedCaseId?: string;
  checkedAt: string;
}

export interface PresetCase {
  id: string;
  shortTitle: string;
  query: string;
  expectedVerdict: 'rumor' | 'science';
  category: string;
  keywords: string[];
  result: Omit<FactCheckResult, 'query' | 'engineMode' | 'matchedCaseId' | 'checkedAt'>;
}

export interface PipelineStep {
  id: PipelineStepId;
  stepNumber: number;
  title: string;
  subtitle: string;
  agentTag: string;
  status: PipelineStepStatus;
  log: string;
}

export type FreeApiPresetId = 'zhipu' | 'siliconflow' | 'deepseek' | 'custom';

export interface ApiConfig {
  mode: 'demo' | 'live';
  providerPreset: FreeApiPresetId;
  baseUrl: string;
  apiKey: string;
  model: string;
  enableWebSearch: boolean;
}
