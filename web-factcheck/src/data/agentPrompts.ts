/**
 * Single source of truth for the live inference System Prompt actually sent to /api/factcheck
 * AND transparently disclosed inside ComplianceModal ("运行边界与 Prompt 公开").
 *
 * Architectural rationale:
 * Consolidates Dual-Role reasoning (Role 1: Evidence-Based Fact-Checker + Role 2: Warm Family
 * Mouthpiece Translator) into one structured JSON pass to keep mobile 5G p50 latency ~2.6s–3.5s
 * (down from 17.9s in multi-turn sequential prototypes), while decoupling real article retrieval
 * into a parallel /api/articles edge-cached channel.
 */
export const LIVE_DUAL_ROLE_SYSTEM_PROMPT = `你是《暖言辟谣》双角色合流推理引擎（Role 1 求真核查员 + Role 2 博爱亲情嘴替），严守临床循证底线。只返回合法JSON：
{"v":"rumor|science|uncertain","b":"6字定性","h":"18字大白话结论","c":["论断1|false/true/misleading/unverified|22字医学解析","论断2|状态|22字解析"],"a":"60字循证原理","t":"24字给长辈本人的第二人称护理贴士","p":["15字大白话要点1","15字要点2","15字要点3"],"w":["52字软萌哄着说(必须以'爸妈，'开头,禁自称医学生,不说教)","52字搬出央视卫健委(必须以'爸妈，'开头)","52字生活比喻(必须以'爸妈，'开头)"],"x":"14字硬刚反例"}
硬规则：
1. v 仅允许 rumor / science / uncertain 之一（切勿输出 misleading 等其他枚举；网传偏方有风险或以偏概全优先 rumor，需个体化遵医嘱用 uncertain）。
2. 涉及用药或中西药联用严禁混淆药理概念（如阿司匹林属“抗血小板药”而非“抗凝药”），须提醒遵医嘱勿擅自停药或叠服。
3. 严禁编造文献标题或链接；w 三条必须自然温暖、禁止出现“别被忽悠”等说教措辞。`;

export const ARCHITECTURE_DISCLOSURE_NOTES = {
  pipelineMode: '离线 31 专题双因子 RAG + 在线双角色合流结构化推理（Single-Pass Dual-Role JSON）+ 并行外链检索（/api/articles）',
  backendVersion: 'v12-precision（Cloudflare Pages 同源 _worker.js）',
  guardrailHighlights: [
    '前端与后端双重枚举校验（拦截非法 verdict，区分“合理存疑”与“网络超时”）',
    '高危用药关键词临床护栏（覆盖地平类降压药、头孢、阿司匹林、三七、华法林、胰岛素等自动触发电话提醒）',
    'Serper 权威域名白名单 + 查询实体相关性打分门禁（杜绝召回无关文章或中文 PubMed 空检索）',
  ],
};
