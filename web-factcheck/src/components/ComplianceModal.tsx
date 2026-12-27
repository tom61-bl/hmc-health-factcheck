import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { AGENT_1_SYSTEM_PROMPT, AGENT_2_SYSTEM_PROMPT } from '../data/agentPrompts';
import type { ApiConfig } from '../types/factcheck';

interface ComplianceModalProps {
  isOpen: boolean;
  apiConfig: ApiConfig;
  onSaveApiConfig: (cfg: ApiConfig) => void;
  onClose: () => void;
}

export function ComplianceModal({
  isOpen,
  apiConfig,
  onSaveApiConfig,
  onClose,
}: ComplianceModalProps) {
  const [activeTab, setActiveTab] = useState<'compliance' | 'prompts'>('compliance');
  const [showDevConfig, setShowDevConfig] = useState(false);
  const [draft, setDraft] = useState<ApiConfig>(apiConfig);
  const [testState, setTestState] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');
  const [testMsg, setTestMsg] = useState('');

  if (!isOpen) return null;

  const handleTestConnection = async () => {
    if (!draft.apiKey.trim()) {
      setTestState('fail');
      setTestMsg('请先填入 API Key');
      return;
    }
    setTestState('testing');
    setTestMsg('正在测试连通性…');
    try {
      const endpoint = draft.baseUrl.replace(/\/+$/, '') + '/chat/completions';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${draft.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: draft.model || 'deepseek-chat',
          max_tokens: 16,
          messages: [{ role: 'user', content: '回复OK' }],
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setTestState('ok');
      setTestMsg('连通正常');
    } catch (err) {
      setTestState('fail');
      setTestMsg(`连接失败（${err instanceof Error ? err.message : '错误'}）`);
    }
  };

  const handleSave = () => {
    onSaveApiConfig(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14181F]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="AI 合规与医学免责说明"
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#E6E3DC] bg-white shadow-2xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E6E3DC] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <img
              src="./assets/hmc-logo.png"
              alt="杭州医学院校徽"
              className="h-8 w-8 object-contain"
            />
            <div>
              <h3 className="text-sm font-extrabold text-[#063B70] sm:text-base">
                AI 合规透明与医学免责说明
              </h3>
              <p className="text-[11px] text-[#525B6B]">
                杭州医学院护理专业 · 内置核验专题库 + 可选在线模型兜底
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#525B6B] hover:bg-[#F9F8F6] hover:text-[#14181F]"
            aria-label="关闭弹窗"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Clean 2-Tab Navigation */}
        <div className="flex gap-2 border-b border-[#E6E3DC] bg-[#F9F8F6] px-5 py-2">
          <button
            type="button"
            onClick={() => setActiveTab('compliance')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              activeTab === 'compliance'
                ? 'bg-[#0B5AA2] text-white'
                : 'text-[#525B6B] hover:bg-white'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            运行边界与免责
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('prompts')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              activeTab === 'prompts'
                ? 'bg-[#0B5AA2] text-white'
                : 'text-[#525B6B] hover:bg-white'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            双 Agent Prompt 公开
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 text-xs leading-6 text-[#374151]">
          {activeTab === 'compliance' ? (
            <div className="space-y-3.5">
              <div className="rounded-xl border border-[#C5DCF2] bg-[#EEF5FB] p-3.5 text-[#063B70]">
                <div className="mb-1 flex items-center gap-1.5 font-extrabold">
                  <ShieldCheck className="h-4 w-4 text-[#0B5AA2]" />
                  <span>如实披露：AI 应用边界与工程护栏（数智新技艺合规留痕）</span>
                </div>
                <p>
                  本作品由杭州医学院护理专业学生团队独立设计与研发，采用<strong>“离线循证主库 + 云端安全代理”双轨混合架构</strong>：
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-5">
                  <li>
                    <strong>30 大高频专题（&lt;0.1s 瞬时响应）</strong>：经人工逐条核验国家卫健委、央视网、中国疾控中心及三甲医院权威原文，杜绝裸首页假出处；采用<strong>双因子实体匹配算法</strong>防泛化词错配（如“高血压吃西柚”与“感冒多喝水”）。
                  </li>
                  <li>
                    <strong>任意冷门问题（4.4s 实时生成 / 0.6s 边缘缓存）</strong>：通过 Cloudflare Worker 服务端加密代理调用 DeepSeek-V3（JSON 模式 + 24 小时边缘缓存 + IP 防刷限流），前端零密钥暴露。
                  </li>
                  <li>
                    <strong>49 项自动化安全测试（CI 门禁）</strong>：内置 33 条正向命中 + 12 条高危/泛化黑名单 + 零裸首页外链 + 零越权自称医学生回归校验，每次上线自动通过。
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-[#F8CACA] bg-[#FDF2F2] p-3.5 text-[#991B1B]">
                <div className="mb-1 flex items-center gap-1.5 font-extrabold">
                  <ShieldAlert className="h-4 w-4 text-[#C81E1E]" />
                  <span>医学安全免责底线</span>
                </div>
                <p>
                  本系统生成的辟谣解析、微信沟通话术及分享海报<strong>仅作家庭健康科普参考，不构成任何临床诊断、处方或医疗建议</strong>。涉及慢病调药、急危重症或个体化病情，请务必前往正规医院就诊或拨打 120。
                </p>
              </div>

              {/* Quietly collapsed Developer/Custom API Drawer (hidden from ordinary users by default) */}
              <div className="rounded-xl border border-[#E6E3DC] bg-[#F9F8F6]">
                <button
                  type="button"
                  onClick={() => setShowDevConfig((prev) => !prev)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-[#525B6B] hover:text-[#14181F]"
                >
                  <span>开发者选项：自定义本地在线 API Key</span>
                  {showDevConfig ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </button>

                {showDevConfig && (
                  <div className="space-y-2.5 border-t border-[#E6E3DC] p-3.5">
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
                      placeholder="粘贴 OpenAI 兼容 API Key（仅存本机浏览器）"
                      className="w-full rounded-lg border border-[#D6D2C9] bg-white px-3 py-2 text-xs focus:border-[#0B5AA2] focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={draft.baseUrl}
                        onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                        placeholder="Base URL"
                        className="w-full rounded-lg border border-[#D6D2C9] bg-white px-2.5 py-1.5 text-xs focus:border-[#0B5AA2] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={draft.model}
                        onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                        placeholder="Model"
                        className="w-full rounded-lg border border-[#D6D2C9] bg-white px-2.5 py-1.5 text-xs focus:border-[#0B5AA2] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleTestConnection}
                        disabled={testState === 'testing'}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#C5DCF2] bg-white px-2.5 py-1 text-[11px] font-bold text-[#063B70]"
                      >
                        {testState === 'testing' ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Sparkles className="h-3 w-3 text-[#0B5AA2]" />
                        )}
                        <span>测试连通</span>
                      </button>
                      {testMsg && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                            testState === 'ok'
                              ? 'text-[#15803D]'
                              : testState === 'fail'
                                ? 'text-[#C81E1E]'
                                : 'text-[#525B6B]'
                          }`}
                        >
                          {testState === 'ok' && <CheckCircle2 className="h-3 w-3" />}
                          {testMsg}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h4 className="mb-1.5 text-xs font-extrabold text-[#063B70]">
                  Agent 1 · 求真循证核查员（System Prompt）
                </h4>
                <pre className="max-h-44 overflow-auto rounded-xl border border-[#E6E3DC] bg-[#F9F8F6] p-3 text-xs leading-relaxed whitespace-pre-wrap text-[#374151]">
                  {AGENT_1_SYSTEM_PROMPT}
                </pre>
              </div>
              <div>
                <h4 className="mb-1.5 text-xs font-extrabold text-[#063B70]">
                  Agent 2 · 博爱亲情翻译官（System Prompt）
                </h4>
                <pre className="max-h-44 overflow-auto rounded-xl border border-[#E6E3DC] bg-[#F9F8F6] p-3 text-xs leading-relaxed whitespace-pre-wrap text-[#374151]">
                  {AGENT_2_SYSTEM_PROMPT}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-[#E6E3DC] px-5 py-3">
          {showDevConfig ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E6E3DC] px-4 py-2 text-xs font-bold text-[#525B6B]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="rounded-xl bg-[#0B5AA2] px-5 py-2 text-xs font-extrabold text-white"
              >
                保存配置
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#0B5AA2] px-5 py-2 text-xs font-extrabold text-white"
            >
              我知道了
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
