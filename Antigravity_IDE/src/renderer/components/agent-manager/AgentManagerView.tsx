import React, { useState } from 'react';
import {
  Bot,
  Plus,
  Pause,
  Play,
  Square,
  Trash2,
  Lock,
  MessageSquare,
} from 'lucide-react';
import {
  AgentMode,
  AgentRecord,
  FileLockInfo,
  LangCode,
  ModelInfo,
  ProviderId,
} from '@shared/types';
import { getAgentStateColor } from '../../stores/ideStore';

interface AgentManagerViewProps {
  agents: AgentRecord[];
  locks: FileLockInfo[];
  models: ModelInfo[];
  language: LangCode;
  defaultProvider: ProviderId;
  defaultModel: string;
  onCreateAndRun: (input: { name: string; task: string; provider: ProviderId; model: string; mode: AgentMode }) => void;
  onOpenInPanel: (id: string) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onStop: (id: string) => void;
  onDelete: (id: string) => void;
}

export const AgentManagerView: React.FC<AgentManagerViewProps> = ({
  agents,
  locks,
  models,
  language,
  defaultProvider,
  defaultModel,
  onCreateAndRun,
  onOpenInPanel,
  onPause,
  onResume,
  onStop,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [task, setTask] = useState('');
  const [modelKey, setModelKey] = useState(`${defaultProvider}::${defaultModel}`);
  const [mode, setMode] = useState<AgentMode>('agent');

  const handleSpawn = () => {
    const [prov, ...rest] = modelKey.split('::');
    const mod = rest.join('::');
    onCreateAndRun({
      name: name.trim() || `Agent ${agents.length + 1}`,
      task: task.trim(),
      provider: (prov as ProviderId) || defaultProvider,
      model: mod || defaultModel,
      mode,
    });
    setName('');
    setTask('');
  };

  return (
    <div className="h-full w-full bg-ide-editor overflow-y-auto p-5 space-y-5 selectable">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Bot className="w-5 h-5 text-ide-accent" />
          <div>
            <h1 className="text-[16px] font-semibold text-ide-text">
              {language === 'vi' ? 'Trung tâm Quản lý Multi-Agent' : 'Multi-Agent Manager'}
            </h1>
            <p className="text-[11px] text-ide-muted">
              {language === 'vi'
                ? 'Khởi tạo, chạy song song, tạm dừng, theo dõi khóa tệp và duyệt thay đổi của từng Agent.'
                : 'Spawn, run concurrently, pause/resume, monitor file locks, and review diffs per agent.'}
            </p>
          </div>
        </div>
      </div>

      {/* Spawn New Agent Form */}
      <div className="p-4 rounded-lg bg-ide-panel border border-ide-border space-y-3">
        <div className="text-[12px] font-semibold text-ide-text">
          {language === 'vi' ? 'Tạo Agent mới' : 'Spawn New Agent'}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={language === 'vi' ? 'Tên Agent (VD: UI Builder)' : 'Agent name (e.g. UI Builder)'}
            className="h-8 px-2.5 rounded bg-ide-bg border border-ide-border text-[12px] text-ide-text outline-none focus:border-ide-accent"
          />
          <select
            value={modelKey}
            onChange={(e) => setModelKey(e.target.value)}
            className="h-8 px-2 rounded bg-ide-bg border border-ide-border text-[12px] text-ide-text outline-none"
          >
            {models.map((m) => (
              <option key={`${m.provider}::${m.id}`} value={`${m.provider}::${m.id}`}>
                [{m.provider}] {m.name}
              </option>
            ))}
          </select>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as AgentMode)}
            className="h-8 px-2 rounded bg-ide-bg border border-ide-border text-[12px] text-ide-text outline-none"
          >
            <option value="agent">Agent (Full Tool Calling)</option>
            <option value="plan">Plan (Architecture Only)</option>
            <option value="chat">Chat (Q&A)</option>
          </select>
        </div>
        <div className="flex gap-2">
          <input
            value={task}
            onChange={(e) => setTask(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSpawn()}
            placeholder={
              language === 'vi'
                ? 'Nhiệm vụ ban đầu (để trống nếu muốn giao việc sau)...'
                : 'Initial task (leave empty to chat later)...'
            }
            className="flex-1 h-8 px-2.5 rounded bg-ide-bg border border-ide-border text-[12px] text-ide-text outline-none focus:border-ide-accent"
          />
          <button
            onClick={handleSpawn}
            className="px-4 h-8 rounded bg-ide-accent text-black font-semibold text-[12px] flex items-center gap-1.5 hover:opacity-90 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {task.trim()
              ? language === 'vi' ? 'Tạo & Chạy' : 'Spawn & Run'
              : language === 'vi' ? 'Tạo Agent' : 'Create Agent'}
          </button>
        </div>
      </div>

      {/* Active Agents Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {agents.map((ag) => {
          const isRunning =
            ag.state === 'working' || ag.state === 'planning' || ag.state === 'running_tools' || ag.state === 'reviewing';
          const color = getAgentStateColor(ag.state);
          return (
            <div key={ag.id} className="p-3.5 rounded-lg bg-ide-panel border border-ide-border flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-ide-text truncate">{ag.name}</span>
                    <span
                      className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase border"
                      style={{ color, borderColor: `${color}44`, backgroundColor: `${color}15` }}
                    >
                      {ag.state.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-[11px] text-ide-muted truncate mt-0.5">
                    {ag.provider}:{ag.model} • {ag.mode.toUpperCase()}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => onOpenInPanel(ag.id)}
                    className="p-1.5 rounded bg-ide-bg border border-ide-border hover:border-ide-accent text-ide-text"
                    title="Open in Agent Panel"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                  </button>
                  {isRunning && (
                    <button
                      onClick={() => onPause(ag.id)}
                      className="p-1.5 rounded bg-ide-bg border border-ide-border hover:border-ide-warning text-ide-warning"
                      title="Pause"
                    >
                      <Pause className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {ag.state === 'paused' && (
                    <button
                      onClick={() => onResume(ag.id)}
                      className="p-1.5 rounded bg-ide-bg border border-ide-border hover:border-ide-success text-ide-success"
                      title="Resume"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {(isRunning || ag.state === 'waiting_approval') && (
                    <button
                      onClick={() => onStop(ag.id)}
                      className="p-1.5 rounded bg-ide-bg border border-ide-border hover:border-ide-danger text-ide-danger"
                      title="Stop"
                    >
                      <Square className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => onDelete(ag.id)}
                    className="p-1.5 rounded bg-ide-bg border border-ide-border hover:border-ide-danger text-ide-muted hover:text-ide-danger"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-[12px] text-ide-text/90 truncate">
                {ag.task || (language === 'vi' ? '(Chưa có tác vụ)' : '(No task assigned)')}
              </div>
              <div className="flex items-center gap-3 text-[10px] text-ide-muted border-t border-ide-border pt-2">
                <span>Messages: {ag.messages.length}</span>
                <span>Tools: {ag.toolHistory.length}</span>
                <span>Diffs: {ag.diffs.length}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* File Locks Table */}
      <div className="p-3.5 rounded-lg bg-ide-panel border border-ide-border">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-ide-text mb-2">
          <Lock className="w-3.5 h-3.5 text-ide-accent" />
          {language === 'vi' ? 'Khóa tệp đồng thời (Conflict Protection)' : 'Active File Locks (Conflict Protection)'}
        </div>
        {locks.length === 0 ? (
          <div className="text-[11px] text-ide-muted">
            {language === 'vi' ? 'Không có tệp nào đang bị khóa.' : 'No files are currently locked.'}
          </div>
        ) : (
          <div className="space-y-1 text-[11px] font-mono">
            {locks.map((l) => (
              <div key={l.filePath} className="flex items-center justify-between px-2 py-1 rounded bg-ide-bg border border-ide-border">
                <span className="truncate">{l.filePath}</span>
                <span className="text-ide-accent ml-2 shrink-0">{l.agentName}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
