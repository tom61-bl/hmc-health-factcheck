import { EXTENDED_FACTCHECK_CASES } from '../data/extendedKnowledgeBase';
import { PRESET_CASES } from '../data/rumorKnowledgeBase';
import type { AuthoritySource, PresetCase } from '../types/factcheck';

export const ALL_FACTCHECK_CASES: PresetCase[] = [
  ...PRESET_CASES,
  ...EXTENDED_FACTCHECK_CASES,
];

interface TopicMatchRule {
  /** Unmistakable phrases that directly identify the topic */
  exactPhrases?: string[];
  /** Core subject/substance entity: at least ONE must appear */
  primaryEntities: string[];
  /** Claim/action/condition context: at least ONE must appear (if provided) */
  contextSignals?: string[];
  /** Disambiguation terms that disqualify this topic */
  excludeSignals?: string[];
}

/**
 * Strict Two-Factor Subject-Entity + Context-Signal rules for all curated topics (currently 31).
 * Prevents generic medical words ("高血压", "感冒", "发烧", "致癌", "牛奶", "补钙")
 * from ever causing dangerous false-positive matches.
 */
const TOPIC_MATCH_RULES: Record<string, TopicMatchRule> = {
  'vinegar-vessels': {
    exactPhrases: ['喝醋软化血管', '喝醋能软化血管', '陈醋软化血管'],
    primaryEntities: ['喝醋', '陈醋', '食醋', '老陈醋', '醋'],
    contextSignals: ['血管', '斑块', '脑梗', '软化', '血栓', '动脉'],
    excludeSignals: ['鱼刺', '卡喉'],
  },
  'celery-stop-meds': {
    exactPhrases: ['芹菜汁降血压', '喝芹菜汁停降压药', '芹菜降血压'],
    primaryEntities: ['芹菜汁', '芹菜'],
    contextSignals: ['血压', '降压', '停药', '降压药'],
  },
  'starve-cancer': {
    exactPhrases: ['饿死癌细胞', '饿死肿瘤'],
    primaryEntities: ['癌细胞', '癌症', '肿瘤'],
    contextSignals: ['饿死', '节食', '少吃肉', '不吃肉', '饥饿', '营养', '断食'],
  },
  'diabetes-porridge': {
    exactPhrases: ['糖尿病人白粥', '白粥养胃升糖', '红薯降糖'],
    primaryEntities: ['白粥', '米粥', '稀饭', '红薯', '地瓜'],
    contextSignals: ['糖尿', '血糖', '控糖', '升糖', '甜食', '养胃'],
  },
  'overnight-water': {
    exactPhrases: ['隔夜水致癌', '千滚水致癌', '隔夜水亚硝酸盐'],
    primaryEntities: ['隔夜水', '千滚水', '隔夜白开水', '凉白开'],
    contextSignals: ['致癌', '亚硝酸盐', '能喝', '倒掉', '有毒', '12小时', '过夜'],
  },
  'stroke-bloodletting': {
    exactPhrases: ['十指放血', '扎手指放血', '拍打肘窝'],
    primaryEntities: ['放血', '拍打肘窝', '拍肘窝', '扎十指', '扎手指'],
    contextSignals: ['脑梗', '心梗', '中风', '脑卒中', '急救', '救命'],
  },
  'hypertension-monitor-salt': {
    exactPhrases: ['低盐饮食控压', '规律监测血压'],
    primaryEntities: ['低盐', '限盐', '5克', '少盐', '监测血压', '测血压', '量血压'],
    contextSignals: ['高血压', '血压', '控压', '食盐'],
    excludeSignals: ['柚子', '西柚', '葡萄柚', '芹菜'],
  },
  'elderly-protein-exercise': {
    exactPhrases: ['预防肌少症', '优质蛋白防跌倒'],
    primaryEntities: ['肌少症', '优质蛋白', '抗阻运动', '抗阻训练'],
    contextSignals: ['老人', '老年', '跌倒', '肌肉', '运动', '蛋白'],
  },
  'msg-chicken-essence': {
    exactPhrases: ['鸡精有害', '味精致癌', '鸡精致癌', '鸡精对身体有害', '味精对身体有害'],
    primaryEntities: ['鸡精', '味精', '谷氨酸钠', '焦谷氨酸钠', '鸡粉'],
    contextSignals: ['有害', '致癌', '毒', '掉发', '脱发', '健康', '安全', '加热', '危害', '能吃'],
  },
  'microwave-cancer': {
    exactPhrases: ['微波炉致癌', '微波炉辐射'],
    primaryEntities: ['微波炉', '微波加热'],
    contextSignals: ['致癌', '辐射', '营养', '有害', '安全', '热饭', '热菜'],
  },
  'fishbone-vinegar-rice': {
    exactPhrases: ['鱼刺卡喉', '卡鱼刺吞馒头', '卡鱼刺喝醋'],
    primaryEntities: ['鱼刺', '鱼骨', '卡喉'],
    contextSignals: ['馒头', '米饭', '吞饭', '喝醋', '咽下去', '怎么办', '软化'],
  },
  'bone-soup-calcium': {
    exactPhrases: ['骨头汤补钙', '大骨汤补钙', '喝骨头汤能补钙'],
    primaryEntities: ['骨头汤', '大骨汤', '猪骨汤', '排骨汤', '筒骨汤'],
    contextSignals: ['补钙', '缺钙', '钙'],
  },
  'cold-antibiotics': {
    exactPhrases: ['感冒吃头孢', '感冒吃阿莫西林', '发烧吃阿莫西林'],
    primaryEntities: ['头孢', '阿莫西林', '抗生素', '消炎药'],
    contextSignals: ['感冒', '发烧', '喉咙', '咳嗽', '病毒', '退烧', '着凉'],
    excludeSignals: ['喝酒', '饮酒', '啤酒', '红酒', '白酒', '藿香正气', '双硫仑', '酒酿'],
  },
  'egg-cholesterol': {
    exactPhrases: ['鸡蛋胆固醇', '蛋黄胆固醇', '每天吃鸡蛋超过'],
    primaryEntities: ['鸡蛋', '蛋黄', '全蛋', '水煮蛋'],
    contextSignals: ['胆固醇', '血脂', '不能超过', '每天', '吃几个', '扔掉'],
  },
  'soy-milk-breast-cancer': {
    exactPhrases: ['豆浆乳腺癌', '豆浆雌激素', '喝豆浆会得乳腺癌'],
    primaryEntities: ['豆浆', '豆腐', '豆制品', '大豆异黄酮'],
    contextSignals: ['雌激素', '乳腺癌', '乳腺增生', '乳腺结节', '乳腺'],
  },
  'phone-bedside-radiation': {
    exactPhrases: ['手机放床头辐射', '手机辐射致癌'],
    primaryEntities: ['手机', '充电'],
    contextSignals: ['床头', '枕头', '辐射', '脑瘤', '致癌', '大脑'],
  },
  'alkaline-body-soda': {
    exactPhrases: ['酸性体质', '碱性体质', '苏打水防癌'],
    primaryEntities: ['酸性体质', '碱性体质', '苏打水', '碱性水', '弱碱性'],
    contextSignals: ['防癌', '抗癌', '致癌', '体质', '调理', '养生'],
  },
  'alcohol-blush-tea': {
    exactPhrases: ['喝酒脸红能喝', '喝酒上脸能喝', '浓茶解酒', '喝茶解酒'],
    primaryEntities: ['喝酒脸红', '喝酒上脸', '浓茶解酒', '喝茶解酒', '脸红', '浓茶'],
    contextSignals: ['喝酒', '能喝', '酒量', '解酒', '醒酒', '醉酒'],
    excludeSignals: ['头孢', '甲硝唑'],
  },
  'teeth-cleaning-gaps': {
    exactPhrases: ['洗牙牙缝', '洗牙伤牙釉质', '洗牙会把牙缝洗大'],
    primaryEntities: ['洗牙', '洁牙'],
    contextSignals: ['牙缝', '牙釉质', '松动', '伤牙', '好不好', '害处', '牙结石'],
  },
  'lard-vs-veggie-oil': {
    exactPhrases: ['吃猪油最健康', '一勺猪油十副药', '猪油通血管'],
    primaryEntities: ['猪油', '荤油'],
    contextSignals: ['健康', '植物油', '血管', '三高', '胆固醇', '好不好', '十副药'],
  },
  'spinach-iron': {
    exactPhrases: ['菠菜补铁', '红枣补血', '红糖补血', '红糖水补血'],
    primaryEntities: ['菠菜', '红枣', '红糖'],
    contextSignals: ['补铁', '补血', '贫血', '缺铁'],
  },
  'fever-sweat-alcohol': {
    exactPhrases: ['发烧捂汗', '酒精擦身退烧', '白酒擦身退烧'],
    primaryEntities: ['捂汗', '厚被子', '酒精擦', '白酒擦'],
    contextSignals: ['发烧', '退烧', '高烧', '降温'],
  },
  'leftover-veggies': {
    exactPhrases: ['隔夜菜致癌', '剩菜致癌', '冰箱剩菜'],
    primaryEntities: ['隔夜菜', '剩菜', '隔夜肉'],
    contextSignals: ['致癌', '亚硝酸盐', '能吃', '冰箱', '倒掉', '过夜'],
  },
  'black-sesame-hair': {
    exactPhrases: ['黑芝麻白发', '黑芝麻黑发', '以黑补黑', '核桃补脑'],
    primaryEntities: ['黑芝麻', '黑豆', '核桃'],
    contextSignals: ['白头发', '白发', '黑发', '变黑', '补黑', '补脑'],
  },
  'empty-stomach-milk': {
    exactPhrases: ['空腹喝牛奶', '空腹吃香蕉', '空腹不能喝牛奶'],
    primaryEntities: ['空腹'],
    contextSignals: ['牛奶', '香蕉', '喝奶'],
  },
  'walking-knees': {
    exactPhrases: ['暴走伤膝盖', '爬山伤膝盖', '爬楼梯伤膝盖', '日行两万步'],
    primaryEntities: ['暴走', '两万步', '一万步', '爬山', '爬楼梯', '微信步数'],
    contextSignals: ['膝盖', '关节', '长寿', '锻炼', '磨损', '伤'],
  },
  'flu-vaccine-elderly': {
    exactPhrases: ['接种流感疫苗', '打流感疫苗'],
    primaryEntities: ['流感疫苗'],
    contextSignals: ['老人', '老年', '重症', '住院', '接种', '打', '预防', '有必要', '有用'],
  },
  'daily-water-1500ml': {
    exactPhrases: ['每天喝水1500', '每日饮水1500', '少量多次喝水'],
    primaryEntities: ['1500', '1700', '饮水', '白开水'],
    contextSignals: ['喝水', '饮水', '少量多次', '毫升', '健康'],
    excludeSignals: ['感冒', '隔夜'],
  },
  'grapefruit-bp-meds': {
    exactPhrases: ['高血压吃柚子', '降压药吃西柚', '西柚降压药', '柚子降压药'],
    primaryEntities: ['西柚', '葡萄柚', '柚子'],
    contextSignals: ['高血压', '降压药', '降压', '地平', '血压', '他汀', '吃药', '服药', '同服'],
  },
  'cephalosporin-alcohol': {
    exactPhrases: ['头孢配酒', '吃头孢喝酒', '头孢就酒', '双硫仑'],
    primaryEntities: ['头孢', '甲硝唑', '替硝唑'],
    contextSignals: ['喝酒', '饮酒', '啤酒', '红酒', '白酒', '酒', '藿香正气', '双硫仑'],
  },
  'cancer-incurable': {
    exactPhrases: ['癌症得了就没救', '得癌就没救', '癌症就是绝症', '得了癌症就没救', '癌症治不好'],
    primaryEntities: ['癌症', '肿瘤', '癌'],
    contextSignals: ['没救', '绝症', '治不好', '放弃治疗', '活不了', '必死', '等死'],
    excludeSignals: ['饿死', '隔夜', '微波炉', '豆浆', '味精', '鸡精', '手机', '辐射', '苏打水', '大蒜', '辣'],
  },
};

export interface RagRetrievalOutput {
  atomicSegments: string[];
  matchedCase: PresetCase | null;
  matchType: 'exact' | 'topic-matched' | 'uncertain';
  retrievedSources: AuthoritySource[];
  confidenceScore: number;
}

/**
 * Splits a user's health claim into 2-3 atomic segments from the user's own phrasing.
 */
export function decomposeAtomicSegments(input: string): string[] {
  const cleaned = input.trim().replace(/\s+/g, ' ');
  if (!cleaned) return [];

  const parts = cleaned
    .split(/[，,。；;！!？?、\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);

  if (parts.length >= 2) {
    return parts.slice(0, 3);
  }
  return [cleaned];
}

/**
 * Retrieves a matching topic ONLY when strict two-factor (subject entity + context)
 * or exact-phrase constraints are satisfied. Prevents generic-word false positives.
 */
export function retrieveEvidence(input: string): RagRetrievalOutput {
  const normalized = input.trim().toLowerCase();
  const userSegments = decomposeAtomicSegments(input);

  if (!normalized) {
    return {
      atomicSegments: [],
      matchedCase: null,
      matchType: 'uncertain',
      retrievedSources: [],
      confidenceScore: 0,
    };
  }

  let bestCase: PresetCase | null = null;
  let bestScore = 0;
  let bestMatchType: 'exact' | 'topic-matched' = 'topic-matched';

  for (const item of ALL_FACTCHECK_CASES) {
    if (normalized === item.query.toLowerCase()) {
      return {
        atomicSegments: item.result.atomicClaims.map((c) => c.text),
        matchedCase: item,
        matchType: 'exact',
        retrievedSources: item.result.sources,
        confidenceScore: 1,
      };
    }

    const rule = TOPIC_MATCH_RULES[item.id];
    if (!rule) continue;

    // 1. Disambiguation exclusion check
    if (rule.excludeSignals?.some((ex) => normalized.includes(ex.toLowerCase()))) {
      continue;
    }

    // 2. Exact unmistakable phrase match
    const exactPhraseHits = (rule.exactPhrases ?? []).filter((p) =>
      normalized.includes(p.toLowerCase()),
    ).length;

    // 3. Two-factor subject-entity + context-signal match
    const primaryHits = rule.primaryEntities.filter((e) =>
      normalized.includes(e.toLowerCase()),
    ).length;
    const contextHits = (rule.contextSignals ?? []).filter((c) =>
      normalized.includes(c.toLowerCase()),
    ).length;

    const passesTwoFactor =
      exactPhraseHits > 0 ||
      (primaryHits > 0 && (!rule.contextSignals || rule.contextSignals.length === 0 || contextHits > 0));

    if (!passesTwoFactor) {
      continue;
    }

    const score = exactPhraseHits * 10 + primaryHits * 4 + contextHits * 2;
    if (score > bestScore) {
      bestScore = score;
      bestCase = item;
      bestMatchType = exactPhraseHits > 0 ? 'exact' : 'topic-matched';
    }
  }

  if (bestCase && bestScore >= 6) {
    // Polarity-aware disambiguation for walking-knees:
    // "每天暴走两万步伤膝盖吗" is asking whether excessive walking hurts knees (TRUE / science),
    // whereas "每天暴走两万步能磨结实/越走越长寿" is a FALSE rumor!
    let resolvedCase = bestCase;
    if (
      bestCase.id === 'walking-knees' &&
      /(伤膝盖|伤关节|磨膝盖|损膝盖|伤害膝盖)/.test(normalized) &&
      !/(磨结实|越走越长寿|最锻炼|不伤膝盖|不会伤)/.test(normalized)
    ) {
      resolvedCase = {
        ...bestCase,
        expectedVerdict: 'science',
        result: {
          ...bestCase.result,
          verdict: 'science',
          verdictBadge: '科学属实 · 确实伤膝',
          verdictHeadline:
            '确实伤膝盖！膝关节软骨不可再生，盲目暴走 2 万步磨损极大，日行 6000–8000 步最佳。',
          riskLabel: '科学提醒 ★★★★★',
        },
      };
    }

    return {
      atomicSegments:
        bestMatchType === 'exact'
          ? resolvedCase.result.atomicClaims.map((c) => c.text)
          : userSegments,
      matchedCase: resolvedCase,
      matchType: bestMatchType,
      retrievedSources: resolvedCase.result.sources,
      confidenceScore: Math.min(0.98, 0.78 + bestScore * 0.02),
    };
  }

  // Honest miss: do NOT attach unrelated sources when the topic isn't covered!
  return {
    atomicSegments: userSegments,
    matchedCase: null,
    matchType: 'uncertain',
    retrievedSources: [],
    confidenceScore: 0.1,
  };
}
