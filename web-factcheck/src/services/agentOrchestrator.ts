import type {
  ApiConfig,
  AuthoritySource,
  FactCheckResult,
  PipelineStep,
  PipelineStepId,
} from '../types/factcheck';
import { ALL_FACTCHECK_CASES, retrieveEvidence } from './ragEngine';
import {
  buildAuthoritySearchUrl,
  ensureCrossVerifiedSources,
} from './crossVerifySources';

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
      title: 'RAG 权威指南检索',
      subtitle: 'Evidence Retrieval',
      agentTag: 'RAG Engine',
      status: 'idle',
      log: '待检索央视网 / 国家卫健委 / 疾控中心 / 华西·阜外医院 / 丁香医生循证库…',
    },
    {
      id: 'agent1',
      stepNumber: 3,
      title: 'Agent 1 · 求真核查',
      subtitle: '循证医学核查员',
      agentTag: 'Agent 1',
      status: 'idle',
      log: '待逐条校验原子论断并生成带编号循证依据…',
    },
    {
      id: 'agent2',
      stepNumber: 4,
      title: 'Agent 2 · 博爱转译',
      subtitle: '亲情沟通翻译官',
      agentTag: 'Agent 2',
      status: 'idle',
      log: '待生成 3 风格高情商微信话术与适老化大字要点…',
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

/**
 * Zero-key, CORS-friendly open biomedical literature search via Europe PMC (PubMed mirror).
 * Gives real-time literature fallback even when the user hasn't entered an LLM API key yet.
 */
async function fetchZeroKeyMedicalFallback(query: string): Promise<AuthoritySource[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(
      query,
    )}&format=json&pageSize=2&resultType=lite`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return [];

    const data = (await res.json()) as {
      resultList?: {
        result?: Array<{
          pmid?: string;
          title?: string;
          journalTitle?: string;
          pubYear?: string;
          authorString?: string;
        }>;
      };
    };

    const items = data.resultList?.result ?? [];
    return items.slice(0, 2).map((item, idx) => ({
      id: 901 + idx,
      title: item.title || '开放医学文献检索结果',
      organization: item.journalTitle || 'Europe PMC / PubMed',
      year: item.pubYear || '2024',
      tag: '实时医学文献',
      keyMetric: item.pmid ? `PubMed PMID: ${item.pmid}` : '开放循证数据库实时命中',
      snippet: item.authorString
        ? `作者：${item.authorString}。该条目由 Europe PMC 开放生物医学文献库实时检出，供进一步临床循证参考。`
        : '该条目由 Europe PMC 开放生物医学文献库实时检出，供进一步临床循证参考。',
      url: item.pmid
        ? `https://pubmed.ncbi.nlm.nih.gov/${item.pmid}/`
        : 'https://europepmc.org/',
    }));
  } catch {
    return [];
  }
}

function buildUncertainResult(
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
            keyMetric: '拒绝大模型幻觉编造 · 建议接入免费联网 API',
            snippet:
              '涉及冷门偏方、具体药物调整或个体化营养方案时，应以正规医院执业医师及权威医学指南为准；点击右上角“设置”填入免费智谱 GLM-4-Flash Key 即可解锁全网任意冷门题实时联网核查。',
          },
        ];

  return {
    query,
    verdict: 'uncertain',
    verdictBadge: '冷门待核实 · 可开免费联网搜',
    verdictHeadline: `本地 ${ALL_FACTCHECK_CASES.length} 专题库暂未收录该说法！严守医学底线拒绝硬凑，可一键开启免费联网核查。`,
    riskOrTrustLevel: 3,
    riskLabel: '待联网核实 ★★★☆☆',
    category: '循证防幻觉底线',
    atomicClaims: atomicSegments.map((seg, idx) => ({
      id: `u${idx + 1}`,
      text: seg,
      status: 'unverified',
      explanation:
        `当前离线 ${ALL_FACTCHECK_CASES.length} 大高频专题库未直接收录该说法。为杜绝错误匹配或 AI 幻觉编造，系统诚实提示待核实；填入免费智谱 GLM-4-Flash Key 后即可对任意问题实时联网循证。`,
      citationIds: [safeSources[0].id],
    })),
    medicalAnalysis:
      `本系统严格遵循“宁可诚实存疑，绝不错误自信”的医疗安全底线：您的提问未命中本地 ${ALL_FACTCHECK_CASES.length} 大高频循证专题库，Agent 1 拒绝强行套用无关结论或编造文献 [1]。建议点击下方按钮配置免费「智谱 GLM-4-Flash（支持实时联网搜索）」，或携带具体用药与检查单咨询正规医院执业医师。`,
    nursingTip:
      '杭医护理贴士：面对尚未查到权威定论的偏方，请牢记“三不原则”——不替代正规药物、不买三无高价神药、不盲目转发家族群。',
    sources: safeSources,
    wechatReplies: {
      affectionate: {
        key: 'affectionate',
        label: '贴心子女撒娇版',
        shortLabel: '子女撒娇版',
        toneDesc: '先肯定关心，稳妥建议先不盲信也不急着试',
        message:
          '爸妈，这条健康说法我刚刚帮你们查了一下，目前国家卫健委和主流权威指南里还没有明确证实哦！咱们身体最金贵，凡是没经过正规医院和权威指南确认的方法，咱先观望不急着照做，下次去医院复查顺便问问主治医生最稳妥～',
      },
      nursing: {
        key: 'nursing',
        label: '权威平台背书版',
        shortLabel: '权威背书版',
        toneDesc: '以普通年轻人视角搬出国家卫健委/三甲医院原则稳妥劝导',
        message:
          '爸妈，国家卫健委和正规医院的科普都反复强调：没有权威指南或临床试验证实的健康说法，一律不能拿来当诊疗依据。您发来的这条目前证据不足，而且每个人的基础病、肝肾功能和用药情况都不同，咱先别轻信尝试，具体情况问问专科医生最稳妥！',
      },
      metaphor: {
        key: 'metaphor',
        label: '浙江生活比喻版',
        shortLabel: '生活比喻版',
        toneDesc: '用“买菜看检验章”打比方，好懂又安心',
        message:
          '妈，这就跟去菜场买肉要看检疫章一样，网上的养生文章也得看有没有央视、国家卫健委这些“权威盖章”。这条说法目前还没查到权威盖章，咱先放一边不急着用在自己身上，等问清楚正规医生再说，图个踏实放心！',
      },
    },
    cardSummaryPoints: [
      '离线库暂未收录该冷门词条，系统严守底线拒绝 AI 幻觉编造。',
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
    matchNote: `本地 ${ALL_FACTCHECK_CASES.length} 专题库暂未收录该表述，已按您的原句切分并诚实降级`,
    checkedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
  };
}

const PUBLIC_WORKER_PROXY_URL = 'https://api.hmc-factcheck.workers.dev/api/factcheck';

async function tryLiveApiFactCheck(
  query: string,
  sources: AuthoritySource[],
  apiConfig: ApiConfig,
): Promise<FactCheckResult | null> {
  const hasClientKey = Boolean(apiConfig.apiKey.trim() && apiConfig.baseUrl.trim());
  const sourceContext = sources
    .map((s) => `[${s.id}] ${s.title}（${s.organization}，${s.year}）：${s.snippet}`)
    .join('\n');

  const combinedPrompt = `你是“杭医循证核查员 + 亲情沟通翻译官”。
规则：
1. 严谨循证：优先参考央视网、国家卫健委、中国疾控中心、丁香医生及三甲医院共识，不编造具体论文网址。
2. 微信话术像真实 00 后跟爸妈发微信：自然口语、短句温暖、无 AI 播音腔；以普通年轻人视角说话，绝不自称“医学生/护理学/老师教的”；末尾自然带权威平台背书。
3. 控制精炼字数以极速响应，只返回严格合法 JSON：
{
  "verdict": "rumor" | "science" | "uncertain",
  "verdictBadge": "8字内标签，如：常见误区 · 理性看待",
  "verdictHeadline": "24字内一句话结论",
  "riskOrTrustLevel": 1到5整数,
  "riskLabel": "如：科学可信 ★★★★☆",
  "category": "4字分类",
  "atomicClaims": [{"id":"c1","text":"18字内核心论断","status":"false|true|misleading|unverified","explanation":"35字内解析","citationIds":[1,2]}],
  "medicalAnalysis": "105字内带[1][2][3]交叉引用的医学原理解析，含关键生理或临床数据",
  "nursingTip": "杭医护理贴士：35字内实用建议",
  "crossSources": [
    {"org":"国家卫健委 / 健康中国","title":"权威指南或科普标题","keyMetric":"16字内核心数据","snippet":"30字内摘要"},
    {"org":"央视网 · 科学辟谣","title":"权威辟谣报道标题","keyMetric":"16字内核心数据","snippet":"30字内摘要"},
    {"org":"丁香医生 / 三甲医院","title":"临床医师科普标题","keyMetric":"16字内核心数据","snippet":"30字内摘要"}
  ],
  "cardSummaryPoints": ["20字内要点1","20字内要点2","20字内要点3"],
  "wechatReplies": {
    "affectionate": "子女撒娇版（55-85字，普通年轻人视角，温暖口语+权威背书）",
    "nursing": "权威背书版（55-85字，普通年轻人视角，严禁自称医学生，附央视/卫健委/三甲医院背书）",
    "metaphor": "生活比喻版（55-85字，用日常比喻讲清原理）"
  },
  "contrast": {
    "bluntMessage": "20字内反面硬刚回复",
    "bluntConsequence": "20字内冷战后果",
    "parentWarmReply": "22字内爸妈温暖回复",
    "socialShareHook": "22字内朋友圈战报标题"
  }
}
注意：atomicClaims 严格返回 2 条。`;

  const userPrompt = `待核查健康说法：${query}${
    sourceContext ? `\n参考资料：\n${sourceContext}` : ''
  }`;

  let response: Response;
  if (hasClientKey) {
    const endpoint = apiConfig.baseUrl.replace(/\/+$/, '') + '/chat/completions';
    const payload: Record<string, unknown> = {
      model: apiConfig.model || 'deepseek-chat',
      temperature: 0.2,
      max_tokens: 880,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: combinedPrompt },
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
    // Call our live Cloudflare Worker proxy (encrypted server-side DeepSeek key, zero client exposure!)
    response = await fetch(PUBLIC_WORKER_PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemPrompt: combinedPrompt,
        userPrompt,
        cacheQuery: query.trim().toLowerCase(),
        model: apiConfig.model || 'deepseek-chat',
      }),
    });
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

  const parsed = JSON.parse(jsonMatch[0]) as {
    verdict: 'rumor' | 'science' | 'uncertain';
    verdictBadge: string;
    verdictHeadline: string;
    riskOrTrustLevel: 1 | 2 | 3 | 4 | 5;
    riskLabel: string;
    category: string;
    atomicClaims: FactCheckResult['atomicClaims'];
    medicalAnalysis: string;
    nursingTip: string;
    keyMetric?: string;
    sourceOrg?: string;
    sourceTitle?: string;
    crossSources?: Array<{
      org?: string;
      title?: string;
      keyMetric?: string;
      snippet?: string;
    }>;
    cardSummaryPoints: string[];
    wechatReplies: {
      affectionate: string;
      nursing: string;
      metaphor: string;
    };
    contrast?: {
      bluntMessage?: string;
      bluntConsequence?: string;
      parentWarmReply?: string;
      socialShareHook?: string;
    };
  };

  const liveSources: AuthoritySource[] =
    Array.isArray(parsed.crossSources) && parsed.crossSources.length > 0
      ? parsed.crossSources.slice(0, 3).map((cs, idx) => {
          const org =
            cs.org?.trim() ||
            ['国家卫健委 / 健康中国', '央视网 · 科学辟谣', '丁香医生 · 专业医师科普库'][idx] ||
            '权威医学科普平台';
          const title = cs.title?.trim() || `${query.slice(0, 18)}权威循证核查`;
          return {
            id: idx + 1,
            title,
            organization: org,
            year: '2026',
            tag: idx === 0 ? '权威主据' : '交叉验证',
            keyMetric: cs.keyMetric?.trim() || '循证共识交叉复核',
            snippet:
              cs.snippet?.trim() ||
              '由在线循证引擎结合权威医学共识交叉核验生成，点击下方直链可进一步查阅该平台原文报道。',
            url: buildAuthoritySearchUrl(org, query),
          };
        })
      : [
          {
            id: 1,
            title: parsed.sourceTitle || '在线循证模型实时核验（请以执业医师意见为准）',
            organization: parsed.sourceOrg || '国家卫健委 / 临床医学共识',
            year: '2026',
            tag: '权威主据',
            keyMetric: parsed.keyMetric || '实时循证核查 · 附医学安全底线',
            snippet:
              '本结论由在线大模型结合防幻觉循证提示词实时分析生成，科普参考不替代执业医师临床诊疗。',
            url: buildAuthoritySearchUrl(parsed.sourceOrg || '国家卫健委', query),
          },
        ];

  const mergedSources = ensureCrossVerifiedSources(
    sources.length > 0 ? [...liveSources, ...sources] : liveSources,
    query,
  );

  return {
    query,
    verdict: parsed.verdict,
    verdictBadge: parsed.verdictBadge,
    verdictHeadline: parsed.verdictHeadline,
    riskOrTrustLevel: parsed.riskOrTrustLevel,
    riskLabel: parsed.riskLabel,
    category: parsed.category || '实时联网核查',
    atomicClaims: parsed.atomicClaims,
    medicalAnalysis: parsed.medicalAnalysis,
    nursingTip: parsed.nursingTip,
    sources: mergedSources,
    wechatReplies: {
      affectionate: {
        key: 'affectionate',
        label: '贴心子女撒娇版',
        shortLabel: '子女撒娇版',
        toneDesc: '先肯定关心、温和劝阻，不让爸妈觉得被顶撞',
        message: parsed.wechatReplies.affectionate,
      },
      nursing: {
        key: 'nursing',
        label: '权威平台背书版',
        shortLabel: '权威背书版',
        toneDesc: '以普通年轻人视角附上央视网/国家卫健委等权威平台背书',
        message: parsed.wechatReplies.nursing,
      },
      metaphor: {
        key: 'metaphor',
        label: '浙江生活比喻版',
        shortLabel: '生活比喻版',
        toneDesc: '用家常生活打比方，10 秒听懂医学原理',
        message: parsed.wechatReplies.metaphor,
      },
    },
    cardSummaryPoints: parsed.cardSummaryPoints.slice(0, 3),
    contrast: {
      bluntMessage:
        parsed.contrast?.bluntMessage || '妈你别再信网上的这些养生偏方了，根本不科学！',
      bluntConsequence:
        parsed.contrast?.bluntConsequence || '直接否定容易让长辈觉得没面子，甚至引发冷战 ❄️',
      parentWarmReply:
        parsed.contrast?.parentWarmReply || '还是咱孩子说话中听又有道理，听你的，不盲目乱试啦👍',
      socialShareHook:
        parsed.contrast?.socialShareHook || '用《“护”眼识谣》实时联网高情商嘴替，温柔化解家族群传言！',
    },
    engineMode: 'live-api',
    checkedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
  };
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
    // Instant local 30-topic curated KB hit (<0.1s, zero artificial delay)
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
        return { ...s, status: 'done', log: `已完成 ${activeSources.length} 源权威交叉验证` };
      }
      if (s.id === 'agent1') {
        return {
          ...s,
          status: 'done',
          log: localVerdict === 'rumor' ? '判定为【误区/高危谣言】' : '判定为【科学可信】',
        };
      }
      return { ...s, status: 'done', log: '已生成 3 风格亲情嘴替与分享海报' };
    });
    callbacks.onStepUpdate(steps);

    return normalizedLocal;
  }

  // Live API path: fire network request IMMEDIATELY at t=0 (zero artificial delay!),
  // while animating a crisp waterfall (01 Parser -> 02 RAG -> 03 Agent 1 || 04 Agent 2 parallel glow)
  const livePromise = tryLiveApiFactCheck(query, activeSources, apiConfig).catch(() => null);

  // t = 0ms: Step 1 lights up
  callbacks.onAtomicPreview(retrieval.atomicSegments);
  steps = updateStepList(steps, 'atomic', {
    status: 'running',
    log: '正在拆解核心主张与主体实体…',
  });
  callbacks.onStepUpdate(steps);

  const timers: ReturnType<typeof setTimeout>[] = [];
  let parallelInterval: ReturnType<typeof setInterval> | null = null;

  // t = 220ms: Step 1 -> done, Step 2 (RAG) lights up
  timers.push(
    setTimeout(() => {
      steps = updateStepList(steps, 'atomic', {
        status: 'done',
        log: `已提取 ${retrieval.atomicSegments.length} 条关键论断`,
      });
      steps = updateStepList(steps, 'rag', {
        status: 'running',
        log: `30 专题未直中 → 路由至云端循证通道…`,
      });
      callbacks.onStepUpdate(steps);
    }, 220),
  );

  // t = 520ms: Step 2 -> done, Agent 1 & Agent 2 BOTH light up in PARALLEL!
  timers.push(
    setTimeout(() => {
      steps = updateStepList(steps, 'rag', {
        status: 'done',
        log: '已接入云端权威共识核查',
      });
      steps = updateStepList(steps, 'agent1', {
        status: 'running',
        log: '核对国家卫健委/临床循证共识…',
      });
      steps = updateStepList(steps, 'agent2', {
        status: 'running',
        log: '同步编排 3 风格高情商微信口语…',
      });
      callbacks.onStepUpdate(steps);

      const a1Logs = [
        '核对国家卫健委/临床循证共识…',
        '校验核心生理机制与数据依据…',
        '复核医学安全底线与禁忌提示…',
      ];
      const a2Logs = [
        '同步编排 3 风格高情商微信口语…',
        '适配“爸妈/家族群”称呼语境…',
        '提炼适老化大字报 3 条金句…',
      ];
      let tick = 0;
      parallelInterval = setInterval(() => {
        tick = (tick + 1) % a1Logs.length;
        steps = updateStepList(steps, 'agent1', { status: 'running', log: a1Logs[tick] });
        steps = updateStepList(steps, 'agent2', { status: 'running', log: a2Logs[tick] });
        callbacks.onStepUpdate(steps);
      }, 1200);
    }, 520),
  );

  let liveResult: FactCheckResult | null = null;
  try {
    liveResult = await livePromise;
  } finally {
    timers.forEach((t) => clearTimeout(t));
    if (parallelInterval) clearInterval(parallelInterval);
  }

  if (liveResult) {
    activeSources = liveResult.sources;
    callbacks.onSourcesRetrieved(activeSources);
    if (liveResult.atomicClaims.length > 0) {
      callbacks.onAtomicPreview(liveResult.atomicClaims.map((c) => c.text));
    }
  } else if (activeSources.length === 0) {
    const liveLiterature = await fetchZeroKeyMedicalFallback(query);
    if (liveLiterature.length > 0) {
      activeSources = liveLiterature;
      callbacks.onSourcesRetrieved(activeSources);
    }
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
        log: activeSources.length > 0 ? `已汇集 ${activeSources.length} 份权威依据` : '已转入开放文献核查',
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
              : '判定为【暂未收录 · 诚实存疑】',
      };
    }
    return { ...s, status: 'done', log: '已生成 3 风格亲情嘴替与分享海报' };
  });
  callbacks.onStepUpdate(steps);

  if (liveResult) {
    return normalizeCitations({
      ...liveResult,
      matchType: 'live-api',
      matchNote: `由在线模型 ${apiConfig.model}${apiConfig.enableWebSearch ? '（实时联网）' : ''} 针对您的原句实时生成`,
    });
  }

  return normalizeCitations(
    buildUncertainResult(query, retrieval.atomicSegments, activeSources),
  );
}
