import React, { useState } from 'react';
import { Clock, Plus, Play, Trash2, Pause, MessageSquare } from 'lucide-react';
import { AutomationRecord, LangCode, ModelInfo, ProjectRecord, ProviderId } from '@shared/types';
import { basename } from '../../stores/ideStore';

interface AutomationsPageProps {
  automations: AutomationRecord[];
  projects: ProjectRecord[];
  models: ModelInfo[];
  language: LangCode;
  defaultProvider: ProviderId;
  defaultModel: string;
  onUpsert: (rec: Partial<AutomationRecord> & { name: string; prompt: string }) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onDelete: (id: string) => void;
  onRunNow: (id: string) => void;
  onOpenConversation: (convId: string) => void;
}

export const AutomationsPage: React.FC<AutomationsPageProps> = ({
  automations,
  projects,
  models,
  language,
  defaultProvider,
  defaultModel,
  onUpsert,
  onToggle,
  onDelete,
  onRunNow,
  onOpenConversation,
}) => {
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [projectPath, setProjectPath] = useState(projects[0]?.rootPath || '');
  const [intervalMinutes, setIntervalMinutes] = useState(60);
  const [modelKey, setModelKey] = useState(`${defaultProvider}::${defaultModel}`);
  const [reuseConversation, setReuseConversation] = useState(true);

  const create = () => {
    if (!name.trim() || !prompt.trim()) return;
    const [prov, ...rest] = modelKey.split('::');
    onUpsert({
      name: name.trim(),
      prompt: prompt.trim(),
      projectPath,
      provider: (prov as ProviderId) || defaultProvider,
      model: rest.join('::') || defaultModel,
      intervalMinutes,
      enabled: false,
      reuseConversation,
    });
    setName('');
    setPrompt('');
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-ide-editor p-8 selectable">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-ide-panel border border-ide-border flex items-center justify-center">
            <Clock className="w-5 h-5 text-ide-accent" />
          </div>
          <div>
            <h1 className="text-[20px] font-semibold text-ide-text">
              {language === 'vi' ? 'Tự động hóa (Automations)' : 'Automations'}
            </h1>
            <p className="text-[12.5px] text-ide-muted">
              {language === 'vi'
                ? 'Lập lịch chạy prompt định kỳ ngay trên máy tính của bạn.'
                : 'Schedule recurring background agent prompts across your local projects.'}
            </p>
          </div>
        </div>

        {/* Create Form */}
        <div className="p-5 rounded-2xl bg-ide-panel border border-ide-border space-y-3">
          <div className="text-[13px] font-semibold text-ide-text">
            {language === 'vi' ? 'Tạo Automation mới' : 'New Automation'}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={language === 'vi' ? 'Tên lịch (VD: Kiểm tra code)' : 'Name (e.g. Daily audit)'}
              className="h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px] outline-none focus:border-ide-accent"
            />
            <select
              value={projectPath}
              onChange={(e) => setProjectPath(e.target.value)}
              className="h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px] outline-none"
            >
              <option value="">{language === 'vi' ? 'Mặc định' : 'Default project'}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.rootPath}>
                  {p.name || basename(p.rootPath)}
                </option>
              ))}
            </select>
            <select
              value={modelKey}
              onChange={(e) => setModelKey(e.target.value)}
              className="h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px] outline-none"
            >
              {models.map((m) => (
                <option key={`${m.provider}::${m.id}`} value={`${m.provider}::${m.id}`}>
                  [{m.provider}] {m.name}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={2}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              language === 'vi'
                ? 'Nội dung lệnh Agent cần chạy định kỳ...'
                : 'Prompt the agent should execute on each run...'
            }
            className="w-full p-3 rounded-xl bg-ide-bg border border-ide-border text-[12.5px] outline-none focus:border-ide-accent resize-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-[12px] text-ide-muted">
              <label className="flex items-center gap-2">
                <span>{language === 'vi' ? 'Lặp mỗi (phút):' : 'Every (min):'}</span>
                <input
                  type="number"
                  min={1}
                  max={10080}
                  value={intervalMinutes}
                  onChange={(e) => setIntervalMinutes(Math.max(1, Number(e.target.value) || 60))}
                  className="w-20 h-7 px-2 rounded-lg bg-ide-bg border border-ide-border text-ide-text"
                />
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reuseConversation}
                  onChange={(e) => setReuseConversation(e.target.checked)}
                />
                {language === 'vi' ? 'Dùng lại cuộc trò chuyện cũ' : 'Same conversation each run'}
              </label>
            </div>
            <button
              onClick={create}
              className="px-4 h-8 rounded-xl bg-white text-black font-semibold text-[12px] flex items-center gap-1.5 hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              {language === 'vi' ? 'Tạo Automation' : 'Create'}
            </button>
          </div>
        </div>

        {/* List */}
        <div className="space-y-2.5">
          {automations.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-ide-border text-center text-ide-muted text-[13px]">
              {language === 'vi'
                ? 'Chưa có lịch tự động nào. Tạo ở trên rồi bật lên khi sẵn sàng.'
                : 'No automations yet. Create one above and toggle it on when ready.'}
            </div>
          ) : (
            automations.map((a) => (
              <div
                key={a.id}
                className="p-4 rounded-2xl bg-ide-panel border border-ide-border flex items-start justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[13.5px] font-semibold text-ide-text">{a.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        a.enabled ? 'bg-emerald-500/15 text-emerald-400' : 'bg-ide-bg text-ide-muted'
                      }`}
                    >
                      {a.enabled ? 'ACTIVE' : 'PAUSED'}
                    </span>
                    <span className="text-[11px] text-ide-muted">Every {a.intervalMinutes}m</span>
                  </div>
                  <p className="text-[12.5px] text-ide-muted line-clamp-2">{a.prompt}</p>
                  <div className="text-[11px] text-ide-muted flex items-center gap-3 pt-1">
                    <span>{a.provider}:{a.model}</span>
                    {a.lastRunAt && <span>Last run: {new Date(a.lastRunAt).toLocaleString()}</span>}
                    {a.lastConversationId && (
                      <button
                        onClick={() => onOpenConversation(a.lastConversationId!)}
                        className="text-ide-accent hover:underline flex items-center gap-1"
                      >
                        <MessageSquare className="w-3 h-3" /> Open thread
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onRunNow(a.id)}
                    className="px-2.5 h-8 rounded-lg bg-ide-bg border border-ide-border hover:border-ide-accent text-[11.5px] flex items-center gap-1"
                  >
                    <Play className="w-3 h-3 text-emerald-400" /> Run Now
                  </button>
                  <button
                    onClick={() => onToggle(a.id, !a.enabled)}
                    className="px-2.5 h-8 rounded-lg bg-ide-bg border border-ide-border hover:border-ide-muted text-[11.5px] flex items-center gap-1"
                  >
                    {a.enabled ? <Pause className="w-3 h-3 text-amber-400" /> : <Play className="w-3 h-3" />}
                    {a.enabled ? 'Pause' : 'Enable'}
                  </button>
                  <button
                    onClick={() => onDelete(a.id)}
                    className="p-2 rounded-lg hover:bg-ide-danger/15 text-ide-muted hover:text-ide-danger"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
