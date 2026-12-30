import { describe, expect, it } from 'vitest';
import { LIVE_DUAL_ROLE_SYSTEM_PROMPT } from '../../data/agentPrompts';
import {
  applyRecipientSalutation,
  isHighRiskMedicationResult,
} from '../../components/DualTrackResult';
import {
  ensureWeChatSalutation,
  normalizeCitations,
  normalizeVerdict,
} from '../agentOrchestrator';
import {
  extractQueryEntities,
  isAllowedAuthorityHost,
  isDirectAuthorityArticleUrl,
  scoreArticleRelevance,
} from '../articleFilter';
import { formatElderTip, simplifyElderText } from '../cardGenerator';
import { ALL_FACTCHECK_CASES, retrieveEvidence } from '../ragEngine';

describe('Knowledge Base Integrity Guardrails (Zero Fake Homepage & Zero Chinese PubMed)', () => {
  it('contains at least 31 structured health topics', () => {
    expect(ALL_FACTCHECK_CASES.length).toBeGreaterThanOrEqual(31);
  });

  it('has ZERO bare homepage URLs across all authority sources', () => {
    const bareHomepageRegex = /^https?:\/\/[^/]+\/?$/i;
    const violations: string[] = [];

    for (const item of ALL_FACTCHECK_CASES) {
      for (const src of item.result.sources) {
        if (src.url && bareHomepageRegex.test(src.url.trim())) {
          violations.push(`${item.id} -> source[${src.id}]: ${src.url}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('keeps all copyable WeChat replies in ordinary youth voice (no medical-student self-claim)', () => {
    const forbidden = ['杭州医学院', '护理课', '护理实习', '学护理'];
    const violations: string[] = [];

    for (const item of ALL_FACTCHECK_CASES) {
      for (const [style, variant] of Object.entries(item.result.wechatReplies)) {
        for (const word of forbidden) {
          if (variant.message.includes(word)) {
            violations.push(`${item.id}.${style} contains "${word}"`);
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('normalizes citations sequentially to [1], [2], ... for every topic', () => {
    for (const item of ALL_FACTCHECK_CASES) {
      const normalized = normalizeCitations({
        ...item.result,
        query: item.query,
        engineMode: 'demo',
        checkedAt: '12:00:00',
      });
      const ids = normalized.sources.map((s) => s.id);
      expect(ids).toEqual(ids.map((_, i) => i + 1));

      for (const claim of normalized.atomicClaims) {
        for (const cid of claim.citationIds) {
          expect(cid).toBeGreaterThanOrEqual(1);
          expect(cid).toBeLessThanOrEqual(normalized.sources.length);
        }
      }
    }
  });

  it('enforces >= 3 cross-verified authoritative sources with zero sogou and zero Chinese PubMed URLs', () => {
    const bareHomepageRegex = /^https?:\/\/[^/]+\/?$/i;
    for (const item of ALL_FACTCHECK_CASES) {
      const normalized = normalizeCitations({
        ...item.result,
        query: item.query,
        engineMode: 'demo',
        checkedAt: '12:00:00',
      });
      expect(normalized.sources.length).toBeGreaterThanOrEqual(3);
      for (const src of normalized.sources) {
        expect(src.url).toBeTruthy();
        expect(src.url).toMatch(/^https:\/\//);
        expect(bareHomepageRegex.test(src.url!.trim())).toBe(false);
        expect(src.url!.includes('weixin.sogou.com')).toBe(false);
        expect(src.url!.includes('pubmed.ncbi.nlm.nih.gov/?term=')).toBe(false);
      }
    }
  });
});

describe('High-Risk Clinical & Free-Input Golden Set (Positive Matches)', () => {
  const positiveCases: Array<[string, string, 'rumor' | 'science']> = [
    ['高血压患者能吃柚子吗', 'grapefruit-bp-meds', 'rumor'],
    ['吃降压药的时候可以喝西柚汁吗', 'grapefruit-bp-meds', 'rumor'],
    ['吃头孢能喝酒吗', 'cephalosporin-alcohol', 'rumor'],
    ['刚吃完头孢喝了藿香正气水有事吗', 'cephalosporin-alcohol', 'rumor'],
    ['鸡精对身体有害', 'msg-chicken-essence', 'rumor'],
    ['味精高温加热会致癌吗', 'msg-chicken-essence', 'rumor'],
    ['喝醋能软化血管吗', 'vinegar-vessels', 'rumor'],
    ['每天喝芹菜汁能停降压药吗', 'celery-stop-meds', 'rumor'],
    ['少吃肉能饿死癌细胞吗', 'starve-cancer', 'rumor'],
    ['糖尿病人喝白粥养胃吗', 'diabetes-porridge', 'rumor'],
    ['隔夜水亚硝酸盐超标致癌吗', 'overnight-water', 'rumor'],
    ['脑梗突发扎十指放血能救命吗', 'stroke-bloodletting', 'rumor'],
    ['微波炉热饭有辐射会致癌吗', 'microwave-cancer', 'rumor'],
    ['鱼刺卡喉咙吞馒头能咽下去吗', 'fishbone-vinegar-rice', 'rumor'],
    ['喝骨头汤能补钙吗', 'bone-soup-calcium', 'rumor'],
    ['感冒发烧吃阿莫西林好得快吗', 'cold-antibiotics', 'rumor'],
    ['每天吃鸡蛋不能超过一个吗胆固醇高', 'egg-cholesterol', 'rumor'],
    ['喝豆浆含雌激素会得乳腺癌吗', 'soy-milk-breast-cancer', 'rumor'],
    ['手机放床头充电辐射会得脑瘤吗', 'phone-bedside-radiation', 'rumor'],
    ['喝苏打水变碱性体质能防癌吗', 'alkaline-body-soda', 'rumor'],
    ['喝酒脸红是不是很能喝', 'alcohol-blush-tea', 'rumor'],
    ['洗牙会把牙缝洗大吗', 'teeth-cleaning-gaps', 'rumor'],
    ['吃猪油比植物油更健康吗', 'lard-vs-veggie-oil', 'rumor'],
    ['贫血吃红枣红糖水能补血吗', 'spinach-iron', 'rumor'],
    ['发烧盖厚被子捂汗能退烧吗', 'fever-sweat-alcohol', 'rumor'],
    ['冰箱里的隔夜菜吃了会致癌吗', 'leftover-veggies', 'rumor'],
    ['吃黑芝麻能让白头发变黑吗', 'black-sesame-hair', 'rumor'],
    ['空腹喝牛奶会浪费营养吗', 'empty-stomach-milk', 'rumor'],
    ['每天暴走两万步越走越长寿吗', 'walking-knees', 'rumor'],
    ['每天暴走两万步伤膝盖吗', 'walking-knees', 'science'],
    ['高血压患者规律测血压和低盐饮食有用吗', 'hypertension-monitor-salt', 'science'],
    ['老年人补充优质蛋白预防肌少症靠谱吗', 'elderly-protein-exercise', 'science'],
    ['老年人每年秋季打流感疫苗有必要吗', 'flu-vaccine-elderly', 'science'],
    ['成年人每天喝水1500毫升少量多次健康吗', 'daily-water-1500ml', 'science'],
    ['癌症得了就没救了', 'cancer-incurable', 'rumor'],
  ];

  it.each(positiveCases)('matches "%s" -> %s (%s)', (query, expectedId, expectedVerdict) => {
    const out = retrieveEvidence(query);
    expect(out.matchedCase?.id).toBe(expectedId);
    expect(out.matchedCase?.expectedVerdict).toBe(expectedVerdict);
  });
});

describe('Dangerous & Generic-Word False-Positive Blacklist (MUST return uncertain)', () => {
  const mustBeUncertain: string[] = [
    '感冒了多喝水有用吗',
    '高血压患者能吃香蕉吗',
    '高血压患者可以喝咖啡吗',
    '发烧可以吃布洛芬吗',
    '每天喝牛奶补钙好吗',
    '吃香菜能降血压吗',
    '喝蒲公英泡水能消肺结节吗',
    '吃辣会致癌吗',
    '老年人吃钙片好还是吃氨糖好',
    '熬夜脱发怎么调理',
    '怀孕期间可以吃螃蟹吗',
    '痛风患者能吃海鲜喝啤酒吗',
  ];

  it.each(mustBeUncertain)('honestly returns uncertain (no false match) for "%s"', (query) => {
    const out = retrieveEvidence(query);
    expect(out.matchedCase).toBeNull();
    expect(out.matchType).toBe('uncertain');
  });
});

describe('v12-precision Clinical, State-Machine, Relevance & Brand Guardrails', () => {
  it('normalizes illegal LLM verdicts like "misleading" into closed 3-state enum', () => {
    expect(normalizeVerdict('misleading')).toBe('rumor');
    expect(normalizeVerdict('false')).toBe('rumor');
    expect(normalizeVerdict('true')).toBe('science');
    expect(normalizeVerdict('science')).toBe('science');
    expect(normalizeVerdict('uncertain')).toBe('uncertain');
    expect(normalizeVerdict('unknown-tag')).toBe('uncertain');
  });

  it('triggers high-risk medication phone alert for aspirin+sanqi even when verdict is uncertain', () => {
    expect(
      isHighRiskMedicationResult({
        verdict: 'uncertain',
        query: '高血压吃阿司匹林能配三七粉吗',
        verdictHeadline: '高血压服阿司匹林配三七粉有出血风险',
      }),
    ).toBe(true);
    expect(
      isHighRiskMedicationResult({
        verdict: 'science',
        query: '高血压低盐饮食规律测压',
        verdictHeadline: '完全符合国家卫健委权威指南',
      }),
    ).toBe(false);
  });

  it('ensures recipient salutation works even when raw live reply omits prefix', () => {
    const raw = '阿司匹林和三七粉一起吃会增加出血风险，先问医生最稳妥。';
    expect(ensureWeChatSalutation(raw)).toMatch(/^爸妈，/);
    expect(applyRecipientSalutation(raw, '妈')).toMatch(/^妈，/);
    expect(applyRecipientSalutation('爸妈，别吃西柚啦', '家族群')).toMatch(/^家人们，/);
  });

  it('converts child-facing nursing tips into parent-facing 2nd-person plain text on elder poster', () => {
    const tip = '杭医护理贴士：请立刻帮爸妈翻看药盒说明书！';
    const formatted = formatElderTip(tip);
    expect(formatted).not.toContain('帮爸妈');
    expect(formatted).toContain('拿药盒对照说明书');
    const plain = simplifyElderText('西柚（葡萄柚）会抑制肝药酶 CYP3A4，与“地平类”降压药同服极易引发低血压晕厥！');
    expect(plain).not.toContain('CYP3A4');
  });

  it('blocks off-topic articles like Hand-Foot-Mouth Disease for Aspirin + Sanqi query', () => {
    const entities = extractQueryEntities('高血压吃阿司匹林能配三七粉吗');
    expect(entities).toContain('阿司匹林');
    expect(entities).toContain('三七粉');
    expect(scoreArticleRelevance('手足口病的预防', '儿童预防手足口病勤洗手', entities)).toBe(0);
    expect(scoreArticleRelevance('蔡晋：家庭功能重建', '家庭系统心理学探讨', entities)).toBe(0);
    expect(scoreArticleRelevance('吃阿司匹林能同时吃三七粉吗？', '抗血小板药物与三七联用出血风险', entities)).toBeGreaterThan(0);
  });

  it('blocks non-authority domains, old CCTV clips, and search/list pages', () => {
    expect(isAllowedAuthorityHost('www.yxjl.org')).toBe(false);
    expect(isAllowedAuthorityHost('post.smzdm.com')).toBe(false);
    expect(isAllowedAuthorityHost('dxy.com')).toBe(true);
    expect(isDirectAuthorityArticleUrl('https://tv.cctv.com/2011/01/12/VIDELp66jTHQIL17NKlpkwr0110112.shtml')).toBe(false);
    expect(isDirectAuthorityArticleUrl('https://piyao.kepuchina.cn/rumor/rumorlist?type=15')).toBe(false);
    expect(isDirectAuthorityArticleUrl('https://dxy.com/article/78987')).toBe(true);
    expect(isDirectAuthorityArticleUrl('https://sxwjw.shaanxi.gov.cn/ywgz/gbbj/t_3278840.html')).toBe(true);
  });

  it('uses unified brand name 《暖言辟谣》 with zero legacy brand residue in live prompt', () => {
    expect(LIVE_DUAL_ROLE_SYSTEM_PROMPT).toContain('暖言辟谣');
    expect(LIVE_DUAL_ROLE_SYSTEM_PROMPT).not.toContain('护”眼识谣');
    expect(LIVE_DUAL_ROLE_SYSTEM_PROMPT).toContain('抗血小板');
  });

  it('includes verified direct single-article URLs for flagship topics (grapefruit, bone soup, fever, walking)', () => {
    const ids = ['grapefruit-bp-meds', 'bone-soup-calcium', 'fever-sweat-alcohol', 'walking-knees'];
    for (const id of ids) {
      const found = ALL_FACTCHECK_CASES.find((c) => c.id === id);
      expect(found).toBeTruthy();
      expect(found!.result.sources.some((s) => Boolean(s.url) && isDirectAuthorityArticleUrl(s.url!))).toBe(true);
    }
  });

  it('enforces exact grapefruit-bp-meds has 3 verified direct single-article URLs offline', () => {
    const found = ALL_FACTCHECK_CASES.find((c) => c.id === 'grapefruit-bp-meds')!;
    expect(found.result.sources.length).toBe(3);
    for (const src of found.result.sources) {
      expect(isDirectAuthorityArticleUrl(src.url!)).toBe(true);
    }
  });

  it('prevents legacy "智谱 GLM-4-Flash" instructions inside prompt disclosure', () => {
    expect(LIVE_DUAL_ROLE_SYSTEM_PROMPT).not.toContain('智谱');
  });

  it('rejects generic platform landing titles in article relevance filter', () => {
    const entities = extractQueryEntities('痛风患者能喝苏打水降尿酸吗');
    expect(scoreArticleRelevance('丁香医生|专业健康生活方式平台', '苏打水痛风', entities)).toBe(0);
    expect(scoreArticleRelevance('碳酸氢钠片能治痛风吗？', '苏打水与降尿酸解析', entities)).toBeGreaterThan(0);
  });

  it('handles polarity distinction cleanly for walking-knees rumor vs warning question', () => {
    const rumorOut = retrieveEvidence('中老年人每天暴走两万步能把膝盖磨结实越走越长寿');
    expect(rumorOut.matchedCase?.result.verdict).toBe('rumor');
    const trueOut = retrieveEvidence('每天暴走两万步伤膝盖吗');
    expect(trueOut.matchedCase?.result.verdict).toBe('science');
    expect(trueOut.matchedCase?.result.verdictHeadline).toContain('确实伤膝盖');
  });

  it('keeps grapefruit elder card summary points free of raw CYP3A4 jargon', () => {
    const found = ALL_FACTCHECK_CASES.find((c) => c.id === 'grapefruit-bp-meds')!;
    for (const pt of found.result.cardSummaryPoints) {
      expect(pt).not.toContain('CYP3A4');
      expect(pt).not.toContain('呋喃香豆素');
    }
  });

  it('verifies zero hardcoded API secret strings in live system prompt', () => {
    expect(LIVE_DUAL_ROLE_SYSTEM_PROMPT).not.toMatch(/sk-[a-zA-Z0-9]{10,}/);
  });
});
