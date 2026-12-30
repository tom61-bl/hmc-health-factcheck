import { describe, expect, it } from 'vitest';
import { normalizeCitations } from '../agentOrchestrator';
import { ALL_FACTCHECK_CASES, retrieveEvidence } from '../ragEngine';

describe('Knowledge Base Integrity Guardrails (Zero Fake Homepage URLs)', () => {
  it('contains at least 24 structured health topics', () => {
    expect(ALL_FACTCHECK_CASES.length).toBeGreaterThanOrEqual(24);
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

  it('enforces >= 3 cross-verified authoritative sources with real non-homepage URLs on every topic', () => {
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
    ['每天暴走两万步伤膝盖吗', 'walking-knees', 'rumor'],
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
