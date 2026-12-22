import { useState } from 'react';
import {
  CheckCircle2,
  Code2,
  ExternalLink,
  Globe,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { AGENT_1_SYSTEM_PROMPT, AGENT_2_SYSTEM_PROMPT } from '../data/agentPrompts';
import type { ApiConfig, FreeApiPresetId } from '../types/factcheck';

interface ComplianceModalProps {
  isOpen: boolean;
  apiConfig: ApiConfig;
  onSaveApiConfig: (cfg: ApiConfig) => void;
  onClose: () => void;
}

const FREE_API_PRESETS: Array<{
  id: FreeApiPresetId;
  name: string;
  badge: string;
  desc: string;
  baseUrl: string;
  model: string;
  enableWebSearch: boolean;
  applyUrl: string;
}> = [
  {
    id: 'zhipu',
    name: '智谱 GLM-4-Flash',
    badge: '永久免费 + 原生联网 ⭐推荐',
    desc: '官方免费模型，开启联网搜索后任意冷门养生谣言均可实时查证！',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
    enableWebSearch: true,
    applyUrl: 'https://open.bigmodel.cn/',
  },
  {
    id: 'siliconflow',
    name: '硅基流动 Qwen2.5-7B',
    badge: '官方免费模型',
    desc: '国内极速节点，Qwen2.5-7B-Instruct 永久免费额度，手机端响应极快。',
    baseUrl: 'https://api.siliconflow.cn/v1',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    enableWebSearch: false,
    applyUrl: 'https://cloud.siliconflow.cn/',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek-Chat',
    badge: '推理极强',
    desc: '适合深度医学逻辑拆解与高情商话术润色，注册即有体验额度。',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    enableWebSearch: false,
    applyUrl: 'https://platform.deepseek.com/',
  },
];

export function ComplianceModal({
  isOpen,
  apiConfig,
  onSaveApiConfig,
  onClose,
}: ComplianceModalProps) {
  const [activeTab, setActiveTab] = useState<'engine' | 'prompts' | 'compliance'>('engine');
  const [draft, setDraft] = useState<ApiConfig>(apiConfig);
  const [testState, setTestState] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');
  const [testMsg, setTestMsg] = useState('');

  if (!isOpen) return null;

  const handleSelectPreset = (preset: (typeof FREE_API_PRESETS)[number]) => {
    setDraft((prev) => ({
      ...prev,
      mode: 'live',
      providerPreset: preset.id,
      baseUrl: preset.baseUrl,
      model: preset.model,
      enableWebSearch: preset.enableWebSearch,
    }));
    setTestState('idle');
    setTestMsg('');
  };

  const handleTestConnection = async () => {
    if (!draft.apiKey.trim()) {
      setTestState('fail');
      setTestMsg('请先粘贴免费 API Key 再测试连通性');
      return;
    }
    setTestState('testing');
    setTestMsg('正在发送轻量握手请求…');
    try {
      const endpoint = draft.baseUrl.replace(/\/+$/, '') + '/chat/completions';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${draft.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: draft.model || 'glm-4-flash',
          max_tokens: 16,
          messages: [{ role: 'user', content: '回复OK' }],
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      setTestState('ok');
      setTestMsg('连接成功！冷门题将自动实时联网核查 🎉');
    } catch (err) {
      setTestState('fail');
      setTestMsg(`连接失败（${err instanceof Error ? err.message : '网络/Key错误'}），请检查 Key 或网络`);
    }
  };

  const handleSave = () => {
    onSaveApiConfig(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="免费联网引擎配置与AI合规说明"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#E2E8F0] bg-white shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            <img
              src="./assets/hmc-logo.png"
              alt="杭州医学院校徽"
              className="h-8 w-8 object-contain"
            />
            <div>
              <h3 className="text-sm font-extrabold text-[#063B70] sm:text-base">
                免费实时联网 API · Prompt 透明与合规
              </h3>
              <p className="text-[11px] text-[#64748B] sm:text-xs">
                内置离线循证专题库（演示模式）+ 可选在线大模型实时核查
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            aria-label="关闭弹窗"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1.5 border-b border-[#E2E8F0] bg-[#F8FAFC] px-4 py-2 sm:gap-2 sm:px-5 sm:py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('engine')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              activeTab === 'engine'
                ? 'bg-[#0B5AA2] text-white'
                : 'text-[#475569] hover:bg-white'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            免费联网配置
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('prompts')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              activeTab === 'prompts'
                ? 'bg-[#0B5AA2] text-white'
                : 'text-[#475569] hover:bg-white'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            Prompt 公开
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('compliance')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              activeTab === 'compliance'
                ? 'bg-[#0B5AA2] text-white'
                : 'text-[#475569] hover:bg-white'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            AI 合规免责
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 text-sm sm:p-5">
          {activeTab === 'engine' && (
            <div className="space-y-4">
              {/* Smart Hybrid Notice */}
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EEF6FC] p-3 text-xs leading-relaxed text-[#063B70]">
                <span className="font-extrabold">✨ 如实透明运行模式：</span>
                默认使用<strong>本地离线循证专题库（演示模式）</strong>，保证 0 配置流畅体验且严守医学底线（未收录话题诚实提示待核实，绝不瞎匹配）；填入下方任一免费 API Key 后，冷门新问题将切换为<strong>在线大模型实时核查</strong>。
              </div>

              {/* 3 One-Click Free API Presets */}
              <div>
                <div className="mb-2 text-xs font-extrabold text-[#334155]">
                  一键套用国内免费模型预设（推荐智谱 GLM-4-Flash）：
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {FREE_API_PRESETS.map((preset) => {
                    const selected = draft.providerPreset === preset.id && draft.mode === 'live';
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={`flex flex-col justify-between rounded-xl border p-3 text-left transition ${
                          selected
                            ? 'border-[#0B5AA2] bg-[#EEF6FC] ring-2 ring-[#0B5AA2]/20'
                            : 'border-[#E2E8F0] bg-white hover:border-[#BFDBFE]'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-extrabold text-[#063B70]">{preset.name}</div>
                          <span className="mt-1 inline-block rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-bold text-[#D92D20]">
                            {preset.badge}
                          </span>
                          <p className="mt-1.5 text-[11px] leading-relaxed text-[#475569]">
                            {preset.desc}
                          </p>
                        </div>
                        <a
                          href={preset.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#0B5AA2] hover:underline"
                        >
                          <span>免费领 Key</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Key & Web Search Form */}
              <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:p-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#334155]">
                    免费 API Key（自动保存在本机浏览器，刷新不丢失）
                  </label>
                  <input
                    type="password"
                    value={draft.apiKey}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        apiKey: e.target.value,
                        mode: e.target.value.trim() ? 'live' : 'demo',
                      })
                    }
                    placeholder="粘贴你的智谱 / 硅基流动 / DeepSeek 免费 Key…"
                    className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-sm focus:border-[#0B5AA2] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#334155]">
                      API Base URL
                    </label>
                    <input
                      type="text"
                      value={draft.baseUrl}
                      onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0B5AA2] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#334155]">
                      模型名称（Model）
                    </label>
                    <input
                      type="text"
                      value={draft.model}
                      onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs focus:border-[#0B5AA2] focus:outline-none"
                    />
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#0B5AA2]" />
                    <div>
                      <div className="text-xs font-bold text-[#0F172A]">
                        开启智谱原生联网实时搜索（Web Search）
                      </div>
                      <div className="text-[11px] text-[#64748B]">
                        使用智谱 GLM-4-Flash 时自动联网检索央视网/卫健委/丁香医生最新文章
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.enableWebSearch}
                    onChange={(e) => setDraft({ ...draft, enableWebSearch: e.target.checked })}
                    className="h-4 w-4 accent-[#0B5AA2]"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testState === 'testing'}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3 py-1.5 text-xs font-bold text-[#063B70] transition hover:bg-[#EEF6FC]"
                  >
                    {testState === 'testing' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-[#0B5AA2]" />
                    )}
                    <span>测试 API 连通性</span>
                  </button>

                  {testMsg && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        testState === 'ok'
                          ? 'text-[#15803D]'
                          : testState === 'fail'
                            ? 'text-[#D92D20]'
                            : 'text-[#475569]'
                      }`}
                    >
                      {testState === 'ok' && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {testMsg}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'prompts' && (
            <div className="space-y-4">
              <div>
                <h4 className="mb-1.5 text-xs font-extrabold text-[#063B70]">
                  Agent 1 · 求真循证核查员（System Prompt）
                </h4>
                <pre className="max-h-44 overflow-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed whitespace-pre-wrap text-[#334155]">
                  {AGENT_1_SYSTEM_PROMPT}
                </pre>
              </div>
              <div>
                <h4 className="mb-1.5 text-xs font-extrabold text-[#063B70]">
                  Agent 2 · 博爱亲情翻译官（System Prompt）
                </h4>
                <pre className="max-h-44 overflow-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs leading-relaxed whitespace-pre-wrap text-[#334155]">
                  {AGENT_2_SYSTEM_PROMPT}
                </pre>
              </div>
            </div>
          )}

          {activeTab === 'compliance' && (
            <div className="space-y-3 text-xs leading-6 text-[#334155]">
              <div className="rounded-xl border border-[#BFDBFE] bg-[#EEF6FC] p-3.5 text-[#063B70]">
                <div className="mb-1 flex items-center gap-1.5 font-extrabold">
                  <ShieldCheck className="h-4 w-4 text-[#0B5AA2]" />
                  <span>AI 辅助生成与循证来源声明</span>
                </div>
                <p>
                  本系统《“护”眼识谣》由杭州医学院护理专业学生团队设计开发，采用“本地离线循证专题库（演示模式）+ 可选在线大模型 API 实时核查 + 开放医学文献参考”架构。离线模式仅对已收录核验专题给出确定结论，未收录话题诚实标注待核实；所有明确外链均经人工核验为具体权威原文或官方 PDF。
                </p>
              </div>

              <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-[#991B1B]">
                <div className="mb-1 flex items-center gap-1.5 font-extrabold">
                  <ShieldAlert className="h-4 w-4 text-[#D92D20]" />
                  <span>医学安全免责底线</span>
                </div>
                <p>
                  本系统输出的辟谣解析、微信沟通话术及《清朗辟谣卡》仅用于公众健康科普与家庭防谣沟通，<strong>不构成任何形式的临床诊断、处方建议或医疗行为</strong>。涉及慢病调药、急危重症或个体化病情，请务必第一时间前往正规医院就诊或拨打 120。
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-[#E2E8F0] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-bold text-[#475569] hover:bg-[#F8FAFC]"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[40px] rounded-xl bg-[#0B5AA2] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#063B70]"
          >
            保存配置
          </button>
        </div>
      </div>
    </div>
  );
}
