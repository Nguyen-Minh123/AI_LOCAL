import React, { useState, useEffect } from 'react';
import { X, KeyRound, ShieldCheck, Palette, Code2, Trash2, Check } from 'lucide-react';
import {
  AppSettings,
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
  const [tab, setTab] = useState<'general' | 'providers' | 'editor' | 'permissions'>('general');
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
    const next = await window.antigravity.settings.listCredentials();
    setCreds(next);
    setSavedNotice(`Saved encrypted key for ${PROVIDER_META[provider].label}`);
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const deleteKey = async (provider: ProviderId) => {
    await window.antigravity.settings.deleteCredential(provider);
    setCreds(await window.antigravity.settings.listCredentials());
  };

  const navItems: Array<{ id: typeof tab; label: string; icon: React.ReactNode }> = [
    { id: 'general', label: lang === 'vi' ? 'Giao diện & Chung' : 'General & Theme', icon: <Palette className="w-4 h-4" /> },
    { id: 'providers', label: lang === 'vi' ? 'AI Providers & API Key' : 'AI Providers & Keys', icon: <KeyRound className="w-4 h-4" /> },
    { id: 'editor', label: lang === 'vi' ? 'Editor & Terminal' : 'Editor & Terminal', icon: <Code2 className="w-4 h-4" /> },
    { id: 'permissions', label: lang === 'vi' ? 'Quyền bảo mật Agent' : 'Agent Permissions', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-3xl h-[560px] bg-ide-panel border border-ide-border rounded-lg shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-11 px-4 border-b border-ide-border bg-ide-bg flex items-center justify-between shrink-0">
          <span className="text-[13px] font-semibold">
            {lang === 'vi' ? 'Cài đặt MinhPhe studio — Antigravity IDE' : 'Settings — MinhPhe studio'}
          </span>
          <button onClick={onClose} className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 flex min-h-0">
          {/* Nav */}
          <div className="w-48 border-r border-ide-border bg-ide-sidebar p-2 space-y-1 shrink-0">
            {navItems.map((it) => (
              <button
                key={it.id}
                onClick={() => setTab(it.id)}
                className={`w-full px-2.5 py-2 rounded flex items-center gap-2 text-[12px] text-left ${
                  tab === it.id ? 'bg-ide-active text-ide-accent font-medium' : 'text-ide-muted hover:bg-ide-hover hover:text-ide-text'
                }`}
              >
                {it.icon}
                <span className="truncate">{it.label}</span>
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 selectable">
            {savedNotice && (
              <div className="px-3 py-1.5 rounded bg-ide-success/15 border border-ide-success/40 text-ide-success text-[12px] flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" /> {savedNotice}
              </div>
            )}

            {tab === 'general' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">{lang === 'vi' ? 'Chủ đề màu (Theme)' : 'Color Theme'}</label>
                  <select
                    value={settings.theme}
                    onChange={(e) => onUpdateSettings({ theme: e.target.value as ThemeId })}
                    className="w-full h-8 px-2.5 rounded bg-ide-bg border border-ide-border text-[12px] text-ide-text"
                  >
                    <option value="antigravity-dark">Google Antigravity Dark (#171717)</option>
                    <option value="oled-black">MinhPhe OLED Black (#000000)</option>
                    <option value="light">Light Clean (#FFFFFF)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">{lang === 'vi' ? 'Ngôn ngữ' : 'Language'}</label>
                  <select
                    value={settings.language}
                    onChange={(e) => onUpdateSettings({ language: e.target.value as 'vi' | 'en' })}
                    className="w-full h-8 px-2.5 rounded bg-ide-bg border border-ide-border text-[12px] text-ide-text"
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">{lang === 'vi' ? 'Mô hình AI mặc định' : 'Default AI Model'}</label>
                  <select
                    value={`${settings.defaultProvider}::${settings.defaultModel}`}
                    onChange={(e) => {
                      const [p, ...r] = e.target.value.split('::');
                      onUpdateSettings({ defaultProvider: p as ProviderId, defaultModel: r.join('::') });
                    }}
                    className="w-full h-8 px-2.5 rounded bg-ide-bg border border-ide-border text-[12px] text-ide-text"
                  >
                    {models.map((m) => (
                      <option key={`${m.provider}::${m.id}`} value={`${m.provider}::${m.id}`}>
                        [{m.provider}] {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium mb-1.5">{lang === 'vi' ? 'URL trang chủ trình duyệt tích hợp' : 'Browser Home URL'}</label>
                  <input
                    value={settings.browserHomeUrl}
                    onChange={(e) => onUpdateSettings({ browserHomeUrl: e.target.value })}
                    className="w-full h-8 px-2.5 rounded bg-ide-bg border border-ide-border text-[12px] text-ide-text"
                  />
                </div>
              </div>
            )}

            {tab === 'providers' && (
              <div className="space-y-3">
                <p className="text-[11px] text-ide-muted">
                  {lang === 'vi'
                    ? 'Tất cả API key được mã hóa an toàn bằng Windows DPAPI (Electron safeStorage) lưu cục bộ trong SQLite trên ổ D. Ollama cục bộ không cần API key.'
                    : 'All API keys are encrypted locally using Windows DPAPI (Electron safeStorage) inside SQLite on drive D:. Local Ollama requires no key.'}
                </p>
                {(['gemini', 'anthropic', 'openai', 'openai-compatible'] as ProviderId[]).map((prov) => {
                  const st = creds.find((c) => c.provider === prov);
                  return (
                    <div key={prov} className="p-3 rounded bg-ide-bg border border-ide-border space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-semibold">{PROVIDER_META[prov].label}</span>
                        {st?.hasKey ? (
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono text-ide-success">{st.masked}</span>
                            <button onClick={() => deleteKey(prov)} className="text-ide-danger hover:opacity-80" title="Remove key">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-ide-muted">Not configured</span>
                        )}
                      </div>
                      {prov === 'openai-compatible' && (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={settings.openaiCompatBaseUrl}
                            onChange={(e) => onUpdateSettings({ openaiCompatBaseUrl: e.target.value })}
                            placeholder="https://api.example.com/v1"
                            className="h-7 px-2 rounded bg-ide-panel border border-ide-border text-[11px]"
                          />
                          <input
                            value={settings.openaiCompatModel}
                            onChange={(e) => onUpdateSettings({ openaiCompatModel: e.target.value })}
                            placeholder="Model name"
                            className="h-7 px-2 rounded bg-ide-panel border border-ide-border text-[11px]"
                          />
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          type="password"
                          value={keyInputs[prov] || ''}
                          onChange={(e) => setKeyInputs((p) => ({ ...p, [prov]: e.target.value }))}
                          placeholder={`Enter ${PROVIDER_META[prov].label} API key...`}
                          className="flex-1 h-7 px-2.5 rounded bg-ide-panel border border-ide-border text-[11px] outline-none focus:border-ide-accent"
                        />
                        <button
                          onClick={() => saveKey(prov)}
                          className="px-3 h-7 rounded bg-ide-accent text-black font-medium text-[11px]"
                        >
                          {lang === 'vi' ? 'Lưu' : 'Save'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === 'editor' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] mb-1">Font Size</label>
                    <input
                      type="number"
                      min={10}
                      max={24}
                      value={settings.fontSize}
                      onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) || 13 })}
                      className="w-full h-8 px-2.5 rounded bg-ide-bg border border-ide-border text-[12px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] mb-1">Tab Size</label>
                    <input
                      type="number"
                      min={2}
                      max={8}
                      value={settings.tabSize}
                      onChange={(e) => onUpdateSettings({ tabSize: Number(e.target.value) || 2 })}
                      className="w-full h-8 px-2.5 rounded bg-ide-bg border border-ide-border text-[12px]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] mb-1">Default Terminal Shell</label>
                  <select
                    value={settings.terminalShell}
                    onChange={(e) => onUpdateSettings({ terminalShell: e.target.value as 'powershell' | 'cmd' })}
                    className="w-full h-8 px-2.5 rounded bg-ide-bg border border-ide-border text-[12px]"
                  >
                    <option value="powershell">Windows PowerShell</option>
                    <option value="cmd">Command Prompt (CMD)</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-[12px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.minimap}
                    onChange={(e) => onUpdateSettings({ minimap: e.target.checked })}
                  />
                  Show Monaco Minimap
                </label>
                <label className="flex items-center gap-2 text-[12px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.wordWrap === 'on'}
                    onChange={(e) => onUpdateSettings({ wordWrap: e.target.checked ? 'on' : 'off' })}
                  />
                  Word Wrap
                </label>
              </div>
            )}

            {tab === 'permissions' && (
              <div className="space-y-3">
                <label className="flex items-center gap-2 p-2.5 rounded bg-ide-bg border border-ide-border cursor-pointer text-[12px]">
                  <input
                    type="checkbox"
                    checked={settings.agentRequireApprovalForDelete}
                    onChange={(e) => onUpdateSettings({ agentRequireApprovalForDelete: e.target.checked })}
                  />
                  {lang === 'vi' ? 'Hỏi xác nhận trước khi Agent xóa tệp (delete_file)' : 'Require approval before deleting files'}
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded bg-ide-bg border border-ide-border cursor-pointer text-[12px]">
                  <input
                    type="checkbox"
                    checked={settings.agentRequireApprovalForTerminal}
                    onChange={(e) => onUpdateSettings({ agentRequireApprovalForTerminal: e.target.checked })}
                  />
                  {lang === 'vi' ? 'Hỏi xác nhận trước khi Agent chạy lệnh Terminal (execute_terminal)' : 'Require approval before running terminal commands'}
                </label>
                <label className="flex items-center gap-2 p-2.5 rounded bg-ide-bg border border-ide-border cursor-pointer text-[12px]">
                  <input
                    type="checkbox"
                    checked={settings.agentRequireApprovalForWrite}
                    onChange={(e) => onUpdateSettings({ agentRequireApprovalForWrite: e.target.checked })}
                  />
                  {lang === 'vi' ? 'Hỏi xác nhận trước khi Agent tạo/sửa tệp (write_file / edit_file)' : 'Require approval before writing/editing files'}
                </label>
                <div>
                  <label className="block text-[12px] mb-1">{lang === 'vi' ? 'Số vòng lặp công cụ tối đa mỗi lượt' : 'Max tool iterations per run'}</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={settings.agentMaxIterations}
                    onChange={(e) => onUpdateSettings({ agentMaxIterations: Math.max(1, Math.min(20, Number(e.target.value) || 12)) })}
                    className="w-32 h-8 px-2.5 rounded bg-ide-bg border border-ide-border text-[12px]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
