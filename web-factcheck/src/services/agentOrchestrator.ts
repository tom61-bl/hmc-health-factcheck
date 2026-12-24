import { AGENT_1_SYSTEM_PROMPT, AGENT_2_SYSTEM_PROMPT } from '../data/agentPrompts';
import type {
  ApiConfig,
  AuthoritySource,
  FactCheckResult,
  PipelineStep,
  PipelineStepId,
} from '../types/factcheck';
import { ALL_FACTCHECK_CASES, retrieveEvidence } from './ragEngine';

/**
 * Normalizes source IDs in a FactCheckResult to sequential [1], [2], [3]...
 * and updates all inline [n] citations in medicalAnalysis and atomicClaims.
 */
export function normalizeCitations(result: FactCheckResult): FactCheckResult {
  const idMap = new Map<number, number>();
  const normalizedSources = result.sources.map((src, idx) => {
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

async function tryLiveApiFactCheck(
  query: string,
  sources: AuthoritySource[],
  apiConfig: ApiConfig,
): Promise<FactCheckResult | null> {
  const hasClientKey = Boolean(apiConfig.apiKey.trim() && apiConfig.baseUrl.trim());
  const sourceContext = sources
    .map((s) => `[${s.id}] ${s.title}（${s.organization}，${s.year}）：${s.snippet}`)
    .join('\n');

  const combinedPrompt = `${AGENT_1_SYSTEM_PROMPT}\n\n同时扮演：\n${AGENT_2_SYSTEM_PROMPT}\n\n请优先参考央视网、国家卫健委、中国疾控中心、丁香医生及三甲医院的权威理论与数据依据。微信话术请务必像真实 00 后跟爸妈发微信（自然口语、短句温暖、不要 AI 播音腔）。请只返回一个严格合法的 JSON 对象（不要 markdown 代码块），字段如下：
{
  "verdict": "rumor" | "science" | "uncertain",
  "verdictBadge": "如：高危谣言 · 切勿轻信 或 科学可信 · 推荐践行",
  "verdictHeadline": "一句话核心结论（含关键数据更佳）",
  "riskOrTrustLevel": 1到5的整数,
  "riskLabel": "如：高危误导 ★★★★★ 或 循证推荐 ★★★★★",
  "category": "分类标签",
  "atomicClaims": [{"id":"c1","text":"原子论断","status":"false|true|misleading|unverified","explanation":"解析","citationIds":[1]}],
  "medicalAnalysis": "带[1]引用的医学原理解析（尽量给出具体生理/临床数据）",
  "nursingTip": "杭医护理贴士：...",
  "keyMetric": "一条最核心的量化理论/实测数据标签，例如：血液 pH 恒定 7.35-7.45",
  "sourceOrg": "权威依据机构名，如：国家卫健委 / 中华医学会 / 丁香医生",
  "sourceTitle": "权威指南或科普标题",
  "cardSummaryPoints": ["要点1","要点2","要点3"],
  "wechatReplies": {
    "affectionate": "子女撒娇版话术（普通年轻人视角，85-135字，末尾自然带权威平台背书）",
    "nursing": "权威背书版话术（普通年轻人视角，不要自称医学生，末尾附央视网/国家卫健委/三甲医院背书）",
    "metaphor": "生活比喻版话术（普通年轻人视角，用日常比喻讲清，85-135字）"
  },
  "contrast": {
    "bluntMessage": "反面教材：直男硬刚回复",
    "bluntConsequence": "硬刚后的冷战翻车后果",
    "parentWarmReply": "发送高情商嘴替后爸妈的温暖秒回",
    "socialShareHook": "适合发朋友圈/小红书的一句话战报标题"
  }
}`;

  const userPrompt = `待核查健康说法：${query}\n\n本地检索到的参考资料：\n${
    sourceContext || '本地库未命中该冷门主题，请结合权威医学共识进行严谨循证核查，严禁杜撰不存在的论文链接。'
  }`;

  let response: Response;
  if (hasClientKey) {
    const endpoint = apiConfig.baseUrl.replace(/\/+$/, '') + '/chat/completions';
    const payload: Record<string, unknown> = {
      model: apiConfig.model || 'deepseek-chat',
      temperature: 0.25,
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
    // Try same-origin Cloudflare Pages Serverless Function (/api/factcheck) with hidden server key
    response = await fetch('/api/factcheck', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemPrompt: combinedPrompt,
        userPrompt,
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

  const liveSource: AuthoritySource = {
    id: 1,
    title: parsed.sourceTitle || '在线循证模型实时核验（请以执业医师意见为准）',
    organization: parsed.sourceOrg || `在线联网核验 · ${apiConfig.model || 'LLM'}`,
    year: '2026',
    tag: apiConfig.enableWebSearch ? '实时联网循证' : '在线模型循证',
    keyMetric: parsed.keyMetric || '实时循证核查 · 附医学安全底线',
    snippet: '本结论由在线大模型结合防幻觉循证提示词实时分析生成，科普参考不替代执业医师临床诊疗。',
  };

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
    sources: sources.length > 0 ? [liveSource, ...sources] : [liveSource],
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

  // Step 1: Atomic Claim Decomposition (snappy 160ms)
  steps = updateStepList(steps, 'atomic', {
    status: 'running',
    log: '正在按 OpenFactVerification 协议拆解原子论断…',
  });
  callbacks.onStepUpdate(steps);
  await sleep(160);

  callbacks.onAtomicPreview(retrieval.atomicSegments);
  steps = updateStepList(steps, 'atomic', {
    status: 'done',
    log: `已拆解 ${retrieval.atomicSegments.length} 条原子论断 → 移交 RAG`,
  });
  callbacks.onStepUpdate(steps);

  // Step 2: RAG Authority Retrieval
  steps = updateStepList(steps, 'rag', {
    status: 'running',
    log: retrieval.matchedCase
      ? '正在检索央视网 / 国家卫健委 / 疾控 / 三甲医院循证库…'
      : `本地 ${ALL_FACTCHECK_CASES.length} 专题未直接命中，准备直连在线循证引擎…`,
  });
  callbacks.onStepUpdate(steps);

  let activeSources = retrieval.retrievedSources;
  if (retrieval.matchedCase) {
    await sleep(200);
  }

  callbacks.onSourcesRetrieved(activeSources);
  steps = updateStepList(steps, 'rag', {
    status: 'done',
    log:
      activeSources.length > 0
        ? `命中 ${activeSources.length} 份权威循证出处 → 移交 Agent 1`
        : '本地库未命中 → 直连在线模型实时核查（跳过慢速外网等待）',
  });
  callbacks.onStepUpdate(steps);

  // Step 3: Agent 1 — Evidence Verification
  // Known 30 core topics stay fast, deterministic & deep-linked from local KB;
  // ANY cold/obscure topic calls DeepSeek directly FIRST (via client key or /api/factcheck proxy),
  // and only falls back to Europe PMC open literature if live LLM is unavailable.
  const shouldUseLiveApi = !retrieval.matchedCase;

  steps = updateStepList(steps, 'agent1', {
    status: 'running',
    log: shouldUseLiveApi
      ? `正在调用在线模型 (${apiConfig.model || 'deepseek-chat'}) 实时循证核查冷门问题…`
      : 'Agent 1 正在比对生理机制与权威实测数据…',
  });
  callbacks.onStepUpdate(steps);

  let liveResult: FactCheckResult | null = null;
  if (shouldUseLiveApi) {
    try {
      liveResult = await tryLiveApiFactCheck(query, activeSources, apiConfig);
    } catch {
      liveResult = null;
    }

    if (!liveResult && activeSources.length === 0) {
      const liveLiterature = await fetchZeroKeyMedicalFallback(query);
      if (liveLiterature.length > 0) {
        activeSources = liveLiterature;
        callbacks.onSourcesRetrieved(activeSources);
      }
    }
  } else {
    await sleep(220);
  }

  const finalVerdict = liveResult
    ? liveResult.verdict
    : retrieval.matchedCase
      ? retrieval.matchedCase.result.verdict
      : 'uncertain';

  steps = updateStepList(steps, 'agent1', {
    status: 'done',
    log:
      finalVerdict === 'rumor'
        ? '判定【伪科学/高危谣言】→ 点亮警示红主题'
        : finalVerdict === 'science'
          ? '判定【科学可信建议】→ 点亮清朗杭医蓝主题'
          : '判定【冷门待核实】→ 严守零幻觉底线',
  });
  callbacks.onStepUpdate(steps);

  // Step 4: Agent 2 — Empathy & Family Translation
  steps = updateStepList(steps, 'agent2', {
    status: 'running',
    log: 'Agent 2 正在生成硬刚反差对比 + 3 风格高情商微信嘴替…',
  });
  callbacks.onStepUpdate(steps);
  await sleep(180);

  steps = updateStepList(steps, 'agent2', {
    status: 'done',
    log: '3 风格嘴替 + 1080×1440 双轨二维码海报已就绪',
  });
  callbacks.onStepUpdate(steps);

  if (liveResult) {
    return normalizeCitations({
      ...liveResult,
      matchType: 'live-api',
      matchNote: `由在线模型 ${apiConfig.model}${apiConfig.enableWebSearch ? '（实时联网）' : ''} 针对您的原句实时生成`,
    });
  }

  if (retrieval.matchedCase) {
    return normalizeCitations({
      ...retrieval.matchedCase.result,
      query,
      engineMode: 'demo',
      matchType: retrieval.matchType,
      matchNote:
        retrieval.matchType === 'exact'
          ? `精确命中内置循证专题《${retrieval.matchedCase.shortTitle}》`
          : `已为您匹配相关循证专题《${retrieval.matchedCase.shortTitle}》（以下核查要点来自该专题权威口径）`,
      matchedCaseId: retrieval.matchedCase.id,
      checkedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
    });
  }

  return normalizeCitations(
    buildUncertainResult(query, retrieval.atomicSegments, activeSources),
  );
}
