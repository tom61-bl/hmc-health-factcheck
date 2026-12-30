import { LIVE_DUAL_ROLE_SYSTEM_PROMPT } from '../data/agentPrompts';
import type {
  ApiConfig,
  AuthoritySource,
  FactCheckResult,
  PipelineStep,
  PipelineStepId,
  Verdict,
} from '../types/factcheck';
import { ensureCrossVerifiedSources, isFallbackSearchUrl } from './crossVerifySources';
import { ALL_FACTCHECK_CASES, retrieveEvidence } from './ragEngine';

const SALUTATION_PREFIX_RE = /^(爸妈|家人们|妈|爸|叔叔阿姨|阿姨\/爸妈|叔婶|大伯阿姨|爸\/叔|家里长辈)/;

/**
 * Strictly normalizes any LLM verdict string into our closed 3-state enum.
 * Prevents unexpected strings like "misleading" from breaking UI theme & safety states.
 */
export function normalizeVerdict(raw: unknown): Verdict {
  const v = String(raw ?? '').trim().toLowerCase();
  if (v === 'rumor' || v === 'misleading' || v === 'false' || v === 'danger') {
    return 'rumor';
  }
  if (v === 'science' || v === 'true' || v === 'valid') {
    return 'science';
  }
  return 'uncertain';
}

/**
 * Guarantees a WeChat reply begins with a standard recipient salutation so
 * the 5-button recipient switcher (爸妈 / 妈 / 爸 / 家族群 / 长辈) always works.
 */
export function ensureWeChatSalutation(message: string): string {
  const trimmed = message.trim();
  if (!trimmed) return '爸妈，这条健康说法咱先稳妥核实一下再决定哦～';
  if (SALUTATION_PREFIX_RE.test(trimmed)) return trimmed;
  return `爸妈，${trimmed}`;
}

/**
 * Normalizes source IDs in a FactCheckResult to sequential [1], [2], [3]...,
 * enforces >= 3 cross-verified authoritative sources with real clickable URLs,
 * and updates all inline [n] citations in medicalAnalysis and atomicClaims.
 */
export function normalizeCitations(result: FactCheckResult): FactCheckResult {
  const crossVerified = ensureCrossVerifiedSources(result.sources, result.query);
  const idMap = new Map<number, number>();
  const normalizedSources = crossVerified.map((src, idx) => {
    const nextId = idx + 1;
    idMap.set(src.id, nextId);
    return { ...src, id: nextId };
  });

  const normalizedClaims = result.atomicClaims.map((claim) => ({
    ...claim,
    citationIds: claim.citationIds
      .map((oldId) => idMap.get(oldId))
      .filter((n): n is number => typeof n === 'number'),
  }));

  const normalizedAnalysis = result.medicalAnalysis.replace(/\[(\d+)\]/g, (_, rawNum) => {
    const mapped = idMap.get(Number(rawNum));
    return mapped ? `[${mapped}]` : '';
  });

  return {
    ...result,
    verdict: normalizeVerdict(result.verdict),
    sources: normalizedSources,
    atomicClaims: normalizedClaims,
    medicalAnalysis: normalizedAnalysis,
  };
}

export interface OrchestratorCallbacks {
  onStepUpdate: (steps: PipelineStep[]) => void;
  onSourcesRetrieved: (sources: AuthoritySource[]) => void;
  onAtomicPreview: (claims: string[]) => void;
}

export function createInitialPipelineSteps(): PipelineStep[] {
  return [
    {
      id: 'atomic',
      stepNumber: 1,
      title: '原子论断拆解',
      subtitle: 'Atomic Claims',
      agentTag: 'Parser',
      status: 'idle',
      log: '等待输入健康说法或点击样例胶囊…',
    },
    {
      id: 'rag',
      stepNumber: 2,
      title: '双因子专题检索',
      subtitle: 'Evidence Retrieval',
      agentTag: 'RAG Engine',
      status: 'idle',
      log: '待检索国家卫健委 / 央视网 / 疾控中心 / 丁香医生循证库…',
    },
    {
      id: 'agent1',
      stepNumber: 3,
      title: 'Role 1 · 求真核查',
      subtitle: '临床循证定性',
      agentTag: 'Role 1',
      status: 'idle',
      log: '待逐条校验原子论断并复核临床用药安全底线…',
    },
    {
      id: 'agent2',
      stepNumber: 4,
      title: 'Role 2 · 博爱嘴替',
      subtitle: '亲情沟通转译',
      agentTag: 'Role 2',
      status: 'idle',
      log: '待合流生成 3 风格高情商微信话术与长辈大字要点…',
    },
  ];
}

function updateStepList(
  steps: PipelineStep[],
  targetId: PipelineStepId,
  patch: Partial<PipelineStep>,
): PipelineStep[] {
  return steps.map((step) => (step.id === targetId ? { ...step, ...patch } : step));
}

function buildNetworkFallbackResult(
  query: string,
  atomicSegments: string[],
  sources: AuthoritySource[],
): FactCheckResult {
  const safeSources: AuthoritySource[] =
    sources.length > 0
      ? sources
      : [
          {
            id: 1,
            title: '中国公民健康素养——基本知识与技能（2024 年版）',
            organization: '国家卫生健康委员会',
            year: '2024',
            tag: '循证底线',
            keyMetric: '宁可诚实存疑，绝不错误自信',
            snippet:
              '涉及冷门偏方、具体药物调整或个体化营养方案时，应以正规医院执业医师及权威医学指南为准；当前网络稍有波动，可点击上方「重新联网核查」再次尝试。',
          },
        ];

  return {
    query,
    verdict: 'uncertain',
    verdictBadge: '网络波动 · 请点重试',
    verdictHeadline: '刚才网络稍有延迟，未能完成实时核查！请点下方按钮一键重新联网。',
    riskOrTrustLevel: 3,
    riskLabel: '待联网核实 ★★★☆☆',
    category: '网络重试提示',
    atomicClaims: atomicSegments.map((seg, idx) => ({
      id: `u${idx + 1}`,
      text: seg,
      status: 'unverified',
      explanation: `本地 ${ALL_FACTCHECK_CASES.length} 大核验专题库暂未收录该冷门表述，且本次云端实时请求超时。为杜绝 AI 幻觉编造，系统诚实降级提示，请点击上方按钮重新联网核查。`,
      citationIds: [safeSources[0].id],
    })),
    medicalAnalysis: `本系统严格遵循“宁可诚实存疑，绝不错误自信”的医疗安全底线：您的提问未命中本地 ${ALL_FACTCHECK_CASES.length} 大高频循证专题库，且本次云端通道因网络波动未能及时返回，系统拒绝强行套用无关结论或编造文献 [1]。请点击上方「重新联网核查」重试，或携带具体用药与检查单咨询正规医院执业医师。`,
    nursingTip:
      '杭医护理贴士：面对尚未查到权威定论的偏方，请牢记“三不原则”——不替代正规药物、不买三无高价神药、不盲目转发家族群。',
    sources: safeSources,
    wechatReplies: {
      affectionate: {
        key: 'affectionate',
        label: '软一点哄着说',
        shortLabel: '软一点哄着说',
        toneDesc: '先肯定关心，稳妥建议先不盲信也不急着试',
        message:
          '爸妈，这条健康说法我刚刚帮你们查了一下，目前国家卫健委和主流权威指南里还没有明确证实哦！咱们身体最金贵，凡是没经过正规医院和权威指南确认的方法，咱先观望不急着照做，下次去医院复查顺便问问主治医生最稳妥～',
      },
      nursing: {
        key: 'nursing',
        label: '搬出央视卫健委',
        shortLabel: '搬出央视卫健委',
        toneDesc: '以普通年轻人视角搬出国家卫健委/三甲医院原则稳妥劝导',
        message:
          '爸妈，国家卫健委和正规医院的科普都反复强调：没有权威指南或临床试验证实的健康说法，一律不能拿来当诊疗依据。您发来的这条目前证据不足，而且每个人的基础病、肝肾功能和用药情况都不同，咱先别轻信尝试，具体情况问问专科医生最稳妥！',
      },
      metaphor: {
        key: 'metaphor',
        label: '打比方更好懂',
        shortLabel: '打比方更好懂',
        toneDesc: '用“买菜看检验章”打比方，好懂又安心',
        message:
          '爸妈，这就跟去菜场买肉要看检疫章一样，网上的养生文章也得看有没有央视、国家卫健委这些“权威盖章”。这条说法目前还没查到权威盖章，咱先放一边不急着用在自己身上，等问清楚正规医生再说，图个踏实放心！',
      },
    },
    cardSummaryPoints: [
      '本次网络请求稍有波动，系统严守底线拒绝编造结论。',
      '涉及用药调整或偏方尝试，请务必先咨询正规医院专科医生。',
      '面对存疑健康信息：不盲试、不停药、不轻信高价神药。',
    ],
    contrast: {
      bluntMessage: '这不知道哪来的野鸡文章，肯定是假的，别信也别转了！',
      bluntConsequence: '一棍子打死容易伤和气，长辈觉得你根本没认真看就敷衍她 🙁',
      parentWarmReply: '说得对，没盖“权威章”的方法咱先不乱试，下次去医院顺便问问医生最稳妥！',
      socialShareHook: '遇到冷门健康偏方也不瞎编，帮爸妈稳妥守住健康底线！',
    },
    engineMode: 'demo',
    matchType: 'uncertain',
    matchNote: `网络波动未能完成在线推理，已按底线规则诚实降级（点击上方按钮可重试）`,
    checkedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
  };
}

export const API_ORIGIN =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.pages.dev')
    ? ''
    : 'https://hmc-health-factcheck.pages.dev';
const PUBLIC_WORKER_PROXY_URL = `${API_ORIGIN}/api/factcheck`;
const LIVE_CACHE_PREFIX = 'hmc_live_v12_';
const ARTICLES_CACHE_PREFIX = 'hmc_art_v12_';

function readSessionLiveCache(query: string): FactCheckResult | null {
  try {
    const raw = sessionStorage.getItem(LIVE_CACHE_PREFIX + query.trim().toLowerCase());
    if (!raw) return null;
    return JSON.parse(raw) as FactCheckResult;
  } catch {
    return null;
  }
}

function writeSessionLiveCache(query: string, res: FactCheckResult): void {
  try {
    sessionStorage.setItem(LIVE_CACHE_PREFIX + query.trim().toLowerCase(), JSON.stringify(res));
  } catch {
    // Ignore quota errors
  }
}

export async function prefetchDirectArticles(query: string): Promise<AuthoritySource[]> {
  const key = ARTICLES_CACHE_PREFIX + query.trim().toLowerCase();
  try {
    const cached = sessionStorage.getItem(key);
    if (cached) {
      const parsed = JSON.parse(cached) as AuthoritySource[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Ignore storage errors
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${API_ORIGIN}/api/articles?q=${encodeURIComponent(query)}&v=12`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as { articles?: AuthoritySource[] };
    const articles = Array.isArray(data.articles) ? data.articles.filter((a) => Boolean(a?.url)) : [];
    if (articles.length > 0) {
      try {
        sessionStorage.setItem(key, JSON.stringify(articles));
      } catch {
        // Ignore quota errors
      }
    }
    return articles;
  } catch {
    return [];
  }
}

function mergeDirectArticles(
  baseSources: AuthoritySource[],
  directArticles: AuthoritySource[],
  query: string,
): AuthoritySource[] {
  const verifiedBase = baseSources.filter((s) => s.url && !isFallbackSearchUrl(s.url));
  const seen = new Set(verifiedBase.map((s) => s.url));
  const merged: AuthoritySource[] = [...verifiedBase];
  for (const art of directArticles) {
    if (art.url && !seen.has(art.url)) {
      seen.add(art.url);
      merged.push(art);
    }
    if (merged.length >= 3) break;
  }
  return ensureCrossVerifiedSources(merged, query).map((s, idx) => ({ ...s, id: idx + 1 }));
}

async function tryLiveApiFactCheck(
  query: string,
  sources: AuthoritySource[],
  apiConfig: ApiConfig,
): Promise<FactCheckResult | null> {
  const cachedLocal = readSessionLiveCache(query);
  if (cachedLocal) return cachedLocal;

  const hasClientKey = Boolean(apiConfig.apiKey.trim() && apiConfig.baseUrl.trim());
  const userPrompt = `核查：${query}`;

  let response: Response;
  if (hasClientKey) {
    const endpoint = apiConfig.baseUrl.replace(/\/+$/, '') + '/chat/completions';
    const payload: Record<string, unknown> = {
      model: apiConfig.model || 'deepseek-chat',
      temperature: 0.15,
      max_tokens: 380,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: LIVE_DUAL_ROLE_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
    };

    if (
      apiConfig.enableWebSearch &&
      apiConfig.baseUrl.toLowerCase().includes('bigmodel.cn')
    ) {
      payload.tools = [
        {
          type: 'web_search',
          web_search: {
            enable: true,
            search_query: `${query} 央视网 OR 国家卫健委 OR 丁香医生 辟谣 科普`,
          },
        },
      ];
    }

    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiConfig.apiKey.trim()}`,
      },
      body: JSON.stringify(payload),
    });
  } else {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 11000);
    try {
      response = await fetch(PUBLIC_WORKER_PROXY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemPrompt: LIVE_DUAL_ROLE_SYSTEM_PROMPT,
          userPrompt,
          cacheQuery: query.trim().toLowerCase(),
          model: apiConfig.model || 'deepseek-chat',
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  if (!response.ok) {
    throw new Error(`API HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawContent = data.choices?.[0]?.message?.content?.trim();
  if (!rawContent) return null;

  const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;

  const p = JSON.parse(jsonMatch[0]) as {
    v?: string;
    b?: string;
    h?: string;
    c?: string[];
    a?: string;
    t?: string;
    p?: string[];
    w?: string[];
    x?: string;
  };

  const verdict = normalizeVerdict(p.v);
  const parsedClaims: FactCheckResult['atomicClaims'] = (p.c ?? []).slice(0, 2).map((line, idx) => {
    const [text, status, expl] = String(line).split('|').map((s) => s.trim());
    const validStatus: FactCheckResult['atomicClaims'][number]['status'] =
      status === 'false' || status === 'true' || status === 'misleading' || status === 'unverified'
        ? status
        : verdict === 'rumor'
          ? 'false'
          : verdict === 'science'
            ? 'true'
            : 'unverified';
    return {
      id: `c${idx + 1}`,
      text: text || query.slice(0, 14),
      status: validStatus,
      explanation: expl || '请结合权威平台科普与执业医师建议综合判断。',
      citationIds: [1, 2],
    };
  });

  const mergedSources = ensureCrossVerifiedSources(sources, query);
  const wArr = Array.isArray(p.w) ? p.w : [];

  const built: FactCheckResult = {
    query,
    verdict,
    verdictBadge:
      p.b ||
      (verdict === 'rumor'
        ? '高危别信'
        : verdict === 'science'
          ? '科学可信'
          : '需分情况看'),
    verdictHeadline: p.h || query,
    riskOrTrustLevel: verdict === 'rumor' ? 4 : verdict === 'science' ? 5 : 3,
    riskLabel:
      verdict === 'rumor'
        ? '误区警示 ★★★★☆'
        : verdict === 'science'
          ? '循证推荐 ★★★★★'
          : '理性看待 ★★★☆☆',
    category: '实时循证核查',
    atomicClaims:
      parsedClaims.length > 0
        ? parsedClaims
        : [
            {
              id: 'c1',
              text: query.slice(0, 16),
              status: 'unverified',
              explanation: '已为您拉取权威平台原文，供交叉核验参考。',
              citationIds: [1],
            },
          ],
    medicalAnalysis: p.a || '请以央视网、国家卫健委及正规医院执业医师意见为准。',
    nursingTip: p.t
      ? p.t.startsWith('杭医')
        ? p.t
        : `杭医护理贴士：${p.t}`
      : '杭医护理贴士：涉及用药调整或症状加重，请及时咨询正规医院执业医师。',
    sources: mergedSources,
    wechatReplies: {
      affectionate: {
        key: 'affectionate',
        label: '软一点哄着说',
        shortLabel: '软一点哄着说',
        toneDesc: '先肯定关心、温和劝阻，不让爸妈觉得被顶撞',
        message: ensureWeChatSalutation(
          wArr[0] || '爸妈，这条我帮你们查过啦，暂时别照着做最稳妥，卫健委和丁香医生都有科普提醒～',
        ),
      },
      nursing: {
        key: 'nursing',
        label: '搬出央视卫健委',
        shortLabel: '搬出央视卫健委',
        toneDesc: '以普通年轻人视角附上央视/卫健委/丁香医生推文背书',
        message: ensureWeChatSalutation(
          wArr[1] || '爸妈，央视网和国家卫健委的科普都提醒过，这种说法不能替代正规诊疗，咱稳妥点～',
        ),
      },
      metaphor: {
        key: 'metaphor',
        label: '打比方更好懂',
        shortLabel: '打比方更好懂',
        toneDesc: '用家常生活打比方，10 秒听懂医学原理',
        message: ensureWeChatSalutation(
          wArr[2] || '爸妈，这就像买东西要看合格证一样，网上的养生帖也得看权威医院怎么说，咱别急着照做！',
        ),
      },
    },
    cardSummaryPoints:
      (p.p ?? []).filter(Boolean).slice(0, 3).length > 0
        ? (p.p ?? []).filter(Boolean).slice(0, 3)
        : [
            p.h || '请结合权威科普与医生意见理性判断。',
            '涉及慢病用药或中西药联用，切勿擅自加减药。',
            '有疑问及时携带药盒或检查单咨询正规医院医生。',
          ],
    contrast: {
      bluntMessage: p.x || '妈别信网上这些偏方了，根本不科学！',
      bluntConsequence: '直接否定容易伤和气，长辈反而觉得你敷衍 ❄️',
      parentWarmReply: '还是咱孩子说话中听又有道理，听你的，不盲目乱试啦👍',
      socialShareHook: '用《暖言辟谣》权威原文 + 高情商嘴替，温柔化解家族群传言！',
    },
    engineMode: 'live-api',
    matchType: 'live-api',
    checkedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
  };

  writeSessionLiveCache(query, built);
  return built;
}

export async function runDualAgentPipeline(
  query: string,
  apiConfig: ApiConfig,
  callbacks: OrchestratorCallbacks,
): Promise<FactCheckResult> {
  let steps = createInitialPipelineSteps();
  const retrieval = retrieveEvidence(query);
  let activeSources = retrieval.retrievedSources;
  const shouldUseLiveApi = !retrieval.matchedCase;

  if (!shouldUseLiveApi) {
    const normalizedLocal = normalizeCitations({
      ...retrieval.matchedCase!.result,
      query,
      engineMode: 'demo',
      matchType: retrieval.matchType,
      matchNote:
        retrieval.matchType === 'exact'
          ? `精确命中内置循证专题《${retrieval.matchedCase!.shortTitle}》`
          : `已为您匹配相关循证专题《${retrieval.matchedCase!.shortTitle}》（以下核查要点来自该专题权威口径）`,
      matchedCaseId: retrieval.matchedCase!.id,
      checkedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    });
    activeSources = normalizedLocal.sources;
    callbacks.onAtomicPreview(retrieval.atomicSegments);
    callbacks.onSourcesRetrieved(activeSources);
    const localVerdict = normalizedLocal.verdict;
    steps = steps.map((s) => {
      if (s.id === 'atomic') {
        return { ...s, status: 'done', log: `已提取 ${retrieval.atomicSegments.length} 条关键论断` };
      }
      if (s.id === 'rag') {
        return { ...s, status: 'done', log: `命中离线 ${ALL_FACTCHECK_CASES.length} 专题库 · ${activeSources.length} 源印证` };
      }
      if (s.id === 'agent1') {
        return {
          ...s,
          status: 'done',
          log: localVerdict === 'rumor' ? '判定为【误区/高危谣言】' : '判定为【科学属实】',
        };
      }
      return { ...s, status: 'done', log: '已生成 3 风格亲情嘴替与长辈大字图' };
    });
    callbacks.onStepUpdate(steps);
    return normalizedLocal;
  }

  // Live path: fire LLM structured dual-role call AND /api/articles relevance search IN PARALLEL at t=0!
  // /api/articles NEVER blocks the critical path — if it finishes before LLM, sources arrive at t=0ms with zero flicker!
  let prefetchedArticles: AuthoritySource[] = [];
  const articlesPromise = prefetchDirectArticles(query)
    .then((arts) => {
      prefetchedArticles = arts;
      return arts;
    })
    .catch(() => []);

  const livePromise = tryLiveApiFactCheck(query, activeSources, apiConfig).catch(() => null);

  callbacks.onAtomicPreview(retrieval.atomicSegments);
  steps = updateStepList(steps, 'atomic', {
    status: 'running',
    log: '正在拆解核心主张与主体实体…',
  });
  callbacks.onStepUpdate(steps);

  const timers: ReturnType<typeof setTimeout>[] = [];
  let parallelInterval: ReturnType<typeof setInterval> | null = null;

  timers.push(
    setTimeout(() => {
      steps = updateStepList(steps, 'atomic', {
        status: 'done',
        log: `已提取 ${retrieval.atomicSegments.length} 条关键论断`,
      });
      steps = updateStepList(steps, 'rag', {
        status: 'running',
        log: `${ALL_FACTCHECK_CASES.length} 专题未直中 → 启动云端合流推理 + 并行原文检索…`,
      });
      callbacks.onStepUpdate(steps);
    }, 200),
  );

  timers.push(
    setTimeout(() => {
      steps = updateStepList(steps, 'rag', {
        status: 'done',
        log: '并行通道已就绪（同源 _worker.js）',
      });
      steps = updateStepList(steps, 'agent1', {
        status: 'running',
        log: '单次合流推理：核查临床循证与用药底线…',
      });
      steps = updateStepList(steps, 'agent2', {
        status: 'running',
        log: '同步生成 3 风格带称呼微信口语…',
      });
      callbacks.onStepUpdate(steps);

      const a1Logs = [
        '单次合流推理：核查临床循证与用药底线…',
        '校验药理机制与高危配伍禁忌…',
      ];
      const a2Logs = [
        '同步生成 3 风格带称呼微信口语…',
        '提炼长辈一眼看懂的 3 条大白话要点…',
      ];
      let tick = 0;
      parallelInterval = setInterval(() => {
        tick = (tick + 1) % a1Logs.length;
        steps = updateStepList(steps, 'agent1', { status: 'running', log: a1Logs[tick] });
        steps = updateStepList(steps, 'agent2', { status: 'running', log: a2Logs[tick] });
        callbacks.onStepUpdate(steps);
      }, 1100);
    }, 480),
  );

  let liveResult: FactCheckResult | null = null;
  try {
    liveResult = await livePromise;
  } finally {
    timers.forEach((t) => clearTimeout(t));
    if (parallelInterval) clearInterval(parallelInterval);
  }

  // Wait up to 250ms max for parallel articles if nearly done (zero perceived delay, instant direct links!)
  if (prefetchedArticles.length === 0) {
    await Promise.race([articlesPromise, new Promise((r) => setTimeout(r, 250))]);
  }

  if (liveResult) {
    const mergedLiveSources =
      prefetchedArticles.length > 0
        ? mergeDirectArticles(liveResult.sources, prefetchedArticles, query)
        : liveResult.sources;
    const normalizedLive = normalizeCitations({
      ...liveResult,
      sources: mergedLiveSources,
      matchType: 'live-api',
      matchNote: `由同源安全代理（${apiConfig.model} 双角色合流推理）针对原句实时生成`,
    });
    activeSources = normalizedLive.sources;
    callbacks.onSourcesRetrieved(activeSources);
    callbacks.onAtomicPreview(normalizedLive.atomicClaims.map((c) => c.text));
    liveResult = normalizedLive;
  } else if (prefetchedArticles.length > 0) {
    activeSources = prefetchedArticles;
    callbacks.onSourcesRetrieved(activeSources);
  }

  const finalVerdict = liveResult ? liveResult.verdict : 'uncertain';
  steps = steps.map((s) => {
    if (s.id === 'atomic') {
      return {
        ...s,
        status: 'done',
        log: `已提取 ${liveResult?.atomicClaims.length || retrieval.atomicSegments.length} 条关键论断`,
      };
    }
    if (s.id === 'rag') {
      return {
        ...s,
        status: 'done',
        log:
          prefetchedArticles.length > 0
            ? `并行命中 ${prefetchedArticles.length} 篇相关性校验原文`
            : `已汇集 ${activeSources.length} 份权威核验入口`,
      };
    }
    if (s.id === 'agent1') {
      return {
        ...s,
        status: 'done',
        log:
          finalVerdict === 'rumor'
            ? '判定为【误区/高危谣言】'
            : finalVerdict === 'science'
              ? '判定为【科学可信】'
              : liveResult
                ? '判定为【需分情况看 · 谨遵医嘱】'
                : '网络波动 · 诚实降级',
      };
    }
    return { ...s, status: 'done', log: '已生成 3 风格亲情嘴替与长辈大字图' };
  });
  callbacks.onStepUpdate(steps);

  if (liveResult) {
    return liveResult;
  }

  return normalizeCitations(
    buildNetworkFallbackResult(query, retrieval.atomicSegments, activeSources),
  );
}
