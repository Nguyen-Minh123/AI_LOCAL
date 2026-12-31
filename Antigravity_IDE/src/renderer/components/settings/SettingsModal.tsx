import React, { useState, useEffect } from 'react';
import { X, KeyRound, ShieldCheck, Palette, Code2, Trash2, Check } from 'lucide-react';
import {
  AppSettings,
  ExecutionPolicy,
  InterfaceLayout,
  ModelInfo,
  ProviderCredentialStatus,
  ProviderId,
  ThemeId,
} from '@shared/types';
import { PROVIDER_META } from '@shared/constants';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  models: ModelInfo[];
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  settings,
  models,
  onUpdateSettings,
}) => {
  const [tab, setTab] = useState<'general' | 'providers' | 'permissions' | 'editor'>('general');
  const [creds, setCreds] = useState<ProviderCredentialStatus[]>([]);
  const [keyInputs, setKeyInputs] = useState<Record<string, string>>({});
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (open) {
      window.antigravity.settings.listCredentials().then(setCreds);
    }
  }, [open]);

  if (!open) return null;
  const lang = settings.language;

  const saveKey = async (provider: ProviderId) => {
    const val = keyInputs[provider] || '';
    if (!val.trim()) return;
    await window.antigravity.settings.saveCredential(
      provider,
      val.trim(),
      provider === 'openai-compatible' ? settings.openaiCompatBaseUrl : undefined
    );
    setKeyInputs((prev) => ({ ...prev, [provider]: '' }));
    setCreds(await window.antigravity.settings.listCredentials());
    setSavedNotice(`Saved encrypted key for ${PROVIDER_META[provider].label}`);
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const deleteKey = async (provider: ProviderId) => {
    await window.antigravity.settings.deleteCredential(provider);
    setCreds(await window.antigravity.settings.listCredentials());
  };

  const navItems: Array<{ id: typeof tab; label: string; icon: React.ReactNode }> = [
    { id: 'general', label: lang === 'vi' ? 'Giao diện & Bố cục' : 'General & Layout', icon: <Palette className="w-4 h-4" /> },
    { id: 'providers', label: lang === 'vi' ? 'Models & API Keys' : 'Models & API Keys', icon: <KeyRound className="w-4 h-4" /> },
    { id: 'permissions', label: lang === 'vi' ? 'Quyền & Chính sách' : 'Permissions', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'editor', label: lang === 'vi' ? 'Tệp & Terminal' : 'Files & Terminal', icon: <Code2 className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-3xl h-[560px] bg-ide-panel border border-ide-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-12 px-5 border-b border-ide-border bg-ide-bg flex items-center justify-between shrink-0">
          <span className="text-[14px] font-semibold">
            {lang === 'vi' ? 'Cài đặt MinhPhe studio' : 'Settings'}
          </span>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-ide-hover text-ide-muted hover:text-ide-text">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 flex min-h-0">
          <div className="w-48 border-r border-ide-border bg-ide-sidebar p-2.5 space-y-1 shrink-0">
            {navItems.map((it) => (
              <button
                key={it.id}
                onClick={() => setTab(it.id)}
                className={`w-full px-3 py-2 rounded-xl flex items-center gap-2 text-[12.5px] text-left ${
                  tab === it.id ? 'bg-ide-active text-ide-text font-medium' : 'text-ide-muted hover:bg-ide-hover hover:text-ide-text'
                }`}
              >
                {it.icon}
                <span className="truncate">{it.label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-4 selectable">
            {savedNotice && (
              <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-[12px] flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" /> {savedNotice}
              </div>
            )}

            {tab === 'general' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">{lang === 'vi' ? 'Chủ đề (Theme)' : 'Appearance'}</label>
                  <select
                    value={settings.theme}
                    onChange={(e) => onUpdateSettings({ theme: e.target.value as ThemeId })}
                    className="w-full h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px]"
                  >
                    <option value="antigravity-dark">Antigravity Dark (#09090B)</option>
                    <option value="light">Antigravity Light (#FFFFFF)</option>
                    <option value="oled-black">OLED Pure Black (#000000)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">{lang === 'vi' ? 'Bố cục giao diện' : 'Interface Layout'}</label>
                  <select
                    value={settings.interfaceLayout}
                    onChange={(e) => onUpdateSettings({ interfaceLayout: e.target.value as InterfaceLayout })}
                    className="w-full h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px]"
                  >
                    <option value="software-engineering">Software Engineering (Review, Terminal, Files, Subagents)</option>
                    <option value="knowledge-work">Knowledge Work (Documents, Artifacts, Folders)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">{lang === 'vi' ? 'Ngôn ngữ' : 'Language'}</label>
                  <select
                    value={settings.language}
                    onChange={(e) => onUpdateSettings({ language: e.target.value as 'vi' | 'en' })}
                    className="w-full h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px]"
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">{lang === 'vi' ? 'Mô hình mặc định' : 'Default Model'}</label>
                  <select
                    value={`${settings.defaultProvider}::${settings.defaultModel}`}
                    onChange={(e) => {
                      const [p, ...r] = e.target.value.split('::');
                      onUpdateSettings({ defaultProvider: p as ProviderId, defaultModel: r.join('::') });
                    }}
                    className="w-full h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px]"
                  >
                    {models.map((m) => (
                      <option key={`${m.provider}::${m.id}`} value={`${m.provider}::${m.id}`}>
                        [{m.provider}] {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.overviewOpenByDefault}
                    onChange={(e) => onUpdateSettings({ overviewOpenByDefault: e.target.checked })}
                  />
                  {lang === 'vi' ? 'Mở sẵn bảng Overview ở mỗi cuộc trò chuyện' : 'Show Overview panel by default'}
                </label>
              </div>
            )}

            {tab === 'providers' && (
              <div className="space-y-3">
                <p className="text-[11.5px] text-ide-muted">
                  {lang === 'vi'
                    ? 'API Key được mã hóa bằng Windows DPAPI (safeStorage) lưu cục bộ trong SQLite trên ổ D. 9 mô hình Ollama cục bộ chạy không cần API key.'
                    : 'API keys are encrypted with Windows DPAPI in SQLite on drive D:. Local Ollama models require no key.'}
                </p>
                {(['gemini', 'anthropic', 'openai', 'openai-compatible'] as ProviderId[]).map((prov) => {
                  const st = creds.find((c) => c.provider === prov);
                  return (
                    <div key={prov} className="p-3.5 rounded-xl bg-ide-bg border border-ide-border space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[12.5px] font-semibold">{PROVIDER_META[prov].label}</span>
                        {st?.hasKey ? (
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono text-emerald-400">{st.masked}</span>
                            <button onClick={() => deleteKey(prov)} className="text-rose-400 hover:opacity-80">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10.5px] text-ide-muted">Not configured</span>
                        )}
                      </div>
                      {prov === 'openai-compatible' && (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={settings.openaiCompatBaseUrl}
                            onChange={(e) => onUpdateSettings({ openaiCompatBaseUrl: e.target.value })}
                            placeholder="https://api.example.com/v1"
                            className="h-8 px-2.5 rounded-lg bg-ide-panel border border-ide-border text-[11.5px]"
                          />
                          <input
                            value={settings.openaiCompatModel}
                            onChange={(e) => onUpdateSettings({ openaiCompatModel: e.target.value })}
                            placeholder="Model name"
                            className="h-8 px-2.5 rounded-lg bg-ide-panel border border-ide-border text-[11.5px]"
                          />
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={keyInputs[prov] || ''}
                          onChange={(e) => setKeyInputs((p) => ({ ...p, [prov]: e.target.value }))}
                          placeholder={`Enter ${PROVIDER_META[prov].label} API key...`}
                          className="flex-1 h-8 px-2.5 rounded-lg bg-ide-panel border border-ide-border text-[11.5px] outline-none focus:border-ide-accent"
                        />
                        <button
                          onClick={() => saveKey(prov)}
                          className="px-3.5 h-8 rounded-lg bg-white text-black font-semibold text-[11.5px]"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'permissions' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">
                    {lang === 'vi' ? 'Chính sách thực thi công cụ mặc định' : 'Default Tool Execution Policy'}
                  </label>
                  <select
                    value={settings.executionPolicy}
                    onChange={(e) => onUpdateSettings({ executionPolicy: e.target.value as ExecutionPolicy })}
                    className="w-full h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px]"
                  >
                    <option value="request-review">Request Review (Default)</option>
                    <option value="auto">Auto (Pause only on destructive commands)</option>
                    <option value="turbo">Turbo — Run all commands without restrictions.</option>
                    <option value="plan-only">Plan Only</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">Command Allowlist (one prefix per line)</label>
                  <textarea
                    rows={3}
                    value={(settings.commandAllowlist || []).join('\n')}
                    onChange={(e) =>
                      onUpdateSettings({
                        commandAllowlist: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-ide-bg border border-ide-border font-mono text-[11.5px] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">Command Denylist (always ask / block)</label>
                  <textarea
                    rows={3}
                    value={(settings.commandDenylist || []).join('\n')}
                    onChange={(e) =>
                      onUpdateSettings({
                        commandDenylist: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full p-2.5 rounded-xl bg-ide-bg border border-ide-border font-mono text-[11.5px] outline-none"
                  />
                </div>
              </div>
            )}

            {tab === 'editor' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">Default Terminal Shell</label>
                  <select
                    value={settings.terminalShell}
                    onChange={(e) => onUpdateSettings({ terminalShell: e.target.value as 'powershell' | 'cmd' })}
                    className="w-full h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px]"
                  >
                    <option value="powershell">Windows PowerShell</option>
                    <option value="cmd">Command Prompt (CMD)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">Browser Home URL</label>
                  <input
                    value={settings.browserHomeUrl}
                    onChange={(e) => onUpdateSettings({ browserHomeUrl: e.target.value })}
                    className="w-full h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] mb-1">Font Size</label>
                    <input
                      type="number"
                      min={10}
                      max={22}
                      value={settings.fontSize}
                      onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) || 13 })}
                      className="w-full h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px]"
                    />
                  </div>
                  <div className="flex items-end pb-2">
                    <label className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.minimap}
                        onChange={(e) => onUpdateSettings({ minimap: e.target.checked })}
                      />
                      Show Editor Minimap
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
