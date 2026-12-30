import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Paperclip,
  Plus,
  Pause,
  Play,
  Square,
  Check,
  X,
  Undo2,
  ChevronDown,
  ChevronRight,
  Wrench,
  Bot,
  AlertTriangle,
  Loader2,
  FileCode2,
} from 'lucide-react';
import {
  AgentMode,
  AgentRecord,
  ChatAttachment,
  LangCode,
  ModelInfo,
  ProviderId,
} from '@shared/types';
import { getAgentStateColor } from '../../stores/ideStore';

interface RightAgentPanelProps {
  agents: AgentRecord[];
  activeAgentId: string | null;
  onSelectAgent: (id: string) => void;
  onCreateAgent: () => void;
  models: ModelInfo[];
  language: LangCode;
  width: number;
  onSendMessage: (
    agentId: string,
    content: string,
    opts: { attachments: ChatAttachment[]; provider: ProviderId; model: string; mode: AgentMode }
  ) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onStop: (id: string) => void;
  onResolveApproval: (approvalId: string, approved: boolean) => void;
  onDiffDecision: (diffId: string, decision: 'approve' | 'revert') => void;
  onOpenFile: (filePath: string) => void;
  defaultProvider: ProviderId;
  defaultModel: string;
  draftInjection?: string | null;
  onClearDraftInjection: () => void;
}

export const RightAgentPanel: React.FC<RightAgentPanelProps> = ({
  agents,
  activeAgentId,
  onSelectAgent,
  onCreateAgent,
  models,
  language,
  width,
  onSendMessage,
  onPause,
  onResume,
  onStop,
  onResolveApproval,
  onDiffDecision,
  onOpenFile,
  defaultProvider,
  defaultModel,
  draftInjection,
  onClearDraftInjection,
}) => {
  const activeAgent = agents.find((a) => a.id === activeAgentId) || agents[0] || null;
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [mode, setMode] = useState<AgentMode>(activeAgent?.mode || 'agent');
  const [provider, setProvider] = useState<ProviderId>(activeAgent?.provider || defaultProvider);
  const [model, setModel] = useState<string>(activeAgent?.model || defaultModel);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showDiffs, setShowDiffs] = useState(false);
  const [expandedTools, setExpandedTools] = useState<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeAgent) {
      setProvider(activeAgent.provider);
      setModel(activeAgent.model);
      setMode(activeAgent.mode);
    }
  }, [activeAgent?.id]);

  useEffect(() => {
    if (draftInjection) {
      setInput((prev) => (prev ? `${prev}\n\n${draftInjection}` : draftInjection));
      onClearDraftInjection();
    }
  }, [draftInjection, onClearDraftInjection]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [activeAgent?.messages.length, activeAgent?.state]);

  const busy =
    activeAgent &&
    (activeAgent.state === 'working' ||
      activeAgent.state === 'planning' ||
      activeAgent.state === 'running_tools' ||
      activeAgent.state === 'waiting_approval' ||
      activeAgent.state === 'reviewing');

  const handleSend = () => {
    if (!input.trim() && attachments.length === 0) return;
    if (!activeAgent) {
      onCreateAgent();
      return;
    }
    onSendMessage(activeAgent.id, input.trim(), { attachments, provider, model, mode });
    setInput('');
    setAttachments([]);
  };

  const handleAttach = async () => {
    const picked = await window.antigravity.fs.pickFiles();
    if (picked.length > 0) setAttachments((prev) => [...prev, ...picked]);
  };

  const pendingDiffs = activeAgent?.diffs.filter((d) => d.status === 'pending') || [];

  const toggleTool = (id: string) => {
    setExpandedTools((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const modelGroups = Array.from(new Set(models.map((m) => m.provider)));

  return (
    <aside
      style={{ width }}
      className="h-full shrink-0 bg-ide-sidebar border-l border-ide-border flex flex-col overflow-hidden"
    >
      {/* Header: Agent Selector + Lifecycle + Controls */}
      <div className="h-9 px-2.5 border-b border-ide-border flex items-center justify-between gap-1.5 shrink-0 bg-ide-bg">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Bot className="w-4 h-4 text-ide-accent shrink-0" />
          <select
            value={activeAgent?.id || ''}
            onChange={(e) => onSelectAgent(e.target.value)}
            className="bg-transparent text-[12px] font-semibold text-ide-text outline-none truncate max-w-[140px] cursor-pointer"
          >
            {agents.map((a) => (
              <option key={a.id} value={a.id} className="bg-ide-panel text-ide-text">
                {a.name}
              </option>
            ))}
          </select>
          {activeAgent && (
            <span
              className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wide shrink-0 border"
              style={{
                color: getAgentStateColor(activeAgent.state),
                borderColor: `${getAgentStateColor(activeAgent.state)}44`,
                backgroundColor: `${getAgentStateColor(activeAgent.state)}15`,
              }}
            >
              {activeAgent.state.replace('_', ' ')}
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {busy && activeAgent && (
            <>
              <button
                onClick={() => onPause(activeAgent.id)}
                className="p-1 rounded hover:bg-ide-hover text-ide-warning"
                title={language === 'vi' ? 'Tạm dừng' : 'Pause'}
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onStop(activeAgent.id)}
                className="p-1 rounded hover:bg-ide-hover text-ide-danger"
                title={language === 'vi' ? 'Dừng' : 'Stop'}
              >
                <Square className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          {activeAgent?.state === 'paused' && (
            <button
              onClick={() => onResume(activeAgent.id)}
              className="p-1 rounded hover:bg-ide-hover text-ide-success"
              title={language === 'vi' ? 'Tiếp tục' : 'Resume'}
            >
              <Play className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={onCreateAgent}
            className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-accent"
            title={language === 'vi' ? 'Tạo Agent mới' : 'New Agent'}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Steps Progress Checklist */}
      {activeAgent && activeAgent.steps.length > 0 && (
        <div className="px-3 py-2 border-b border-ide-border bg-ide-panel/60 space-y-1 max-h-32 overflow-y-auto shrink-0">
          <div className="text-[10px] uppercase tracking-wider text-ide-muted font-semibold">
            {language === 'vi' ? 'Tiến độ tác vụ' : 'Task Steps'}
          </div>
          {activeAgent.steps.map((s) => (
            <div key={s.id} className="flex items-center gap-1.5 text-[11px]">
              {s.status === 'done' ? (
                <Check className="w-3 h-3 text-ide-success shrink-0" />
              ) : s.status === 'in_progress' ? (
                <Loader2 className="w-3 h-3 text-ide-accent animate-spin shrink-0" />
              ) : (
                <span className="w-3 h-3 rounded-full border border-ide-muted/50 shrink-0" />
              )}
              <span className={s.status === 'done' ? 'text-ide-muted line-through' : 'text-ide-text'}>
                {s.title}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Message Stream */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3 selectable">
        {!activeAgent || activeAgent.messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4 gap-2">
            <img src="./logo.svg" alt="MinhPhe" className="w-9 h-9 rounded-lg" />
            <div className="text-[13px] font-semibold text-ide-text">MinhPhe Agent</div>
            <div className="text-[11px] text-ide-muted max-w-[240px]">
              {language === 'vi'
                ? 'Đọc dự án, tạo/sửa file trực tiếp, chạy lệnh PowerShell, mở trình duyệt kiểm tra UI và chụp ảnh Artifact.'
                : 'Reads your workspace, edits real files, runs PowerShell commands, previews UI, and captures screenshots.'}
            </div>
          </div>
        ) : (
          activeAgent.messages
            .filter((m) => m.role !== 'tool')
            .map((m) => (
              <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : 'flex flex-col gap-1.5'}>
                {m.role === 'user' ? (
                  <div className="max-w-[90%] rounded-lg px-3 py-2 bg-ide-panel border border-ide-border text-[12px] text-ide-text whitespace-pre-wrap">
                    {m.attachments && m.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-1.5">
                        {m.attachments.map((att) => (
                          <span key={att.id} className="px-1.5 py-0.5 rounded bg-ide-bg border border-ide-border text-[10px] text-ide-accent">
                            {att.name}
                          </span>
                        ))}
                      </div>
                    )}
                    {m.content}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {m.thinking && (
                      <details className="bg-ide-panel/50 border border-ide-border rounded px-2.5 py-1.5 text-[11px] text-ide-muted">
                        <summary className="cursor-pointer font-medium">Thinking</summary>
                        <pre className="whitespace-pre-wrap font-mono mt-1 text-[10px]">{m.thinking}</pre>
                      </details>
                    )}
                    {m.content && (
                      <div className="text-[12px] leading-relaxed text-ide-text whitespace-pre-wrap break-words">
                        {m.content}
                      </div>
                    )}
                    {m.toolCalls && m.toolCalls.length > 0 && (
                      <div className="space-y-1 mt-1">
                        {m.toolCalls.map((tc) => {
                          const isExp = expandedTools.has(tc.id);
                          return (
                            <div key={tc.id} className="rounded border border-ide-border bg-ide-bg overflow-hidden">
                              <button
                                onClick={() => toggleTool(tc.id)}
                                className="w-full px-2 py-1 flex items-center gap-1.5 text-[11px] hover:bg-ide-hover"
                              >
                                {isExp ? <ChevronDown className="w-3 h-3 text-ide-muted" /> : <ChevronRight className="w-3 h-3 text-ide-muted" />}
                                <Wrench className="w-3 h-3 text-ide-accent shrink-0" />
                                <span className="font-mono text-ide-text">{tc.tool}</span>
                                <span className="ml-auto text-[10px] uppercase text-ide-muted">
                                  {tc.status === 'running' ? <Loader2 className="w-3 h-3 animate-spin text-ide-accent" /> : tc.status}
                                </span>
                              </button>
                              {isExp && (
                                <pre className="p-2 border-t border-ide-border text-[10px] font-mono text-ide-muted overflow-x-auto max-h-40 whitespace-pre-wrap">
                                  {JSON.stringify(tc.args, null, 2)}
                                  {tc.output ? `\n\n--- OUTPUT ---\n${tc.output.slice(0, 1500)}` : ''}
                                  {tc.error ? `\n\nERROR: ${tc.error}` : ''}
                                </pre>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
        )}
        {activeAgent?.error && (
          <div className="p-2 rounded bg-ide-danger/15 border border-ide-danger/40 text-[11px] text-ide-danger">
            {activeAgent.error}
          </div>
        )}
      </div>

      {/* Pending Approval Gate */}
      {activeAgent?.pendingApproval && (
        <div className="p-2.5 border-t border-ide-warning/50 bg-ide-warning/10 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ide-warning mb-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            {language === 'vi' ? 'Chờ phê duyệt công cụ' : 'Approval Required'}: {activeAgent.pendingApproval.tool}
          </div>
          <div className="text-[11px] text-ide-text font-mono truncate mb-2">
            {activeAgent.pendingApproval.summary}
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => onResolveApproval(activeAgent.pendingApproval!.id, true)}
              className="flex-1 py-1 rounded bg-ide-success text-black font-semibold text-[11px] flex items-center justify-center gap-1"
            >
              <Check className="w-3.5 h-3.5" /> {language === 'vi' ? 'Chấp thuận' : 'Approve'}
            </button>
            <button
              onClick={() => onResolveApproval(activeAgent.pendingApproval!.id, false)}
              className="flex-1 py-1 rounded bg-ide-panel border border-ide-border hover:border-ide-danger text-ide-danger font-semibold text-[11px] flex items-center justify-center gap-1"
            >
              <X className="w-3.5 h-3.5" /> {language === 'vi' ? 'Từ chối' : 'Reject'}
            </button>
          </div>
        </div>
      )}

      {/* File Changes Diff Drawer */}
      {activeAgent && activeAgent.diffs.length > 0 && (
        <div className="border-t border-ide-border bg-ide-bg shrink-0">
          <button
            onClick={() => setShowDiffs((v) => !v)}
            className="w-full px-3 py-1.5 flex items-center justify-between text-[11px] hover:bg-ide-hover"
          >
            <span className="flex items-center gap-1.5 font-medium text-ide-text">
              <FileCode2 className="w-3.5 h-3.5 text-ide-accent" />
              {language === 'vi' ? 'Thay đổi tệp' : 'File Changes'} ({activeAgent.diffs.length})
              {pendingDiffs.length > 0 && (
                <span className="px-1 rounded bg-ide-accent/20 text-ide-accent text-[10px]">{pendingDiffs.length} pending</span>
              )}
            </span>
            {showDiffs ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
          {showDiffs && (
            <div className="max-h-36 overflow-y-auto px-2 pb-2 space-y-1">
              {activeAgent.diffs.map((d) => (
                <div key={d.id} className="flex items-center gap-1.5 p-1.5 rounded bg-ide-panel border border-ide-border text-[11px]">
                  <button
                    onClick={() => onOpenFile(d.filePath)}
                    className="truncate flex-1 text-left hover:text-ide-accent"
                  >
                    <span className="uppercase text-[9px] text-ide-muted mr-1">{d.action}</span>
                    {d.relativePath}
                  </button>
                  {d.status === 'pending' ? (
                    <>
                      <button
                        onClick={() => onDiffDecision(d.id, 'approve')}
                        className="p-0.5 rounded hover:bg-ide-success/20 text-ide-success"
                        title="Approve"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDiffDecision(d.id, 'revert')}
                        className="p-0.5 rounded hover:bg-ide-danger/20 text-ide-danger"
                        title="Revert"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="text-[9px] uppercase text-ide-muted">{d.status}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Composer */}
      <div className="p-2.5 border-t border-ide-border bg-ide-bg shrink-0">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-1.5">
            {attachments.map((att) => (
              <span
                key={att.id}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-ide-panel border border-ide-border text-[10px] text-ide-text"
              >
                {att.name}
                <button onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}>
                  <X className="w-2.5 h-2.5 text-ide-muted hover:text-ide-danger" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="rounded-lg bg-ide-panel border border-ide-border focus-within:border-ide-accent p-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={
              language === 'vi'
                ? 'Giao việc cho Agent (Enter gửi, Shift+Enter xuống dòng)...'
                : 'Assign a task to Agent (Enter to send)...'
            }
            className="w-full bg-transparent text-[12px] text-ide-text outline-none resize-none placeholder:text-ide-muted selectable"
          />

          <div className="mt-1.5 flex items-center justify-between gap-1.5 relative">
            <div className="flex items-center gap-1 min-w-0">
              <button
                onClick={handleAttach}
                className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
                title={language === 'vi' ? 'Đính kèm tài liệu/code/ảnh' : 'Attach files or images'}
              >
                <Paperclip className="w-3.5 h-3.5" />
              </button>

              {/* Mode toggle */}
              <div className="flex rounded bg-ide-bg border border-ide-border overflow-hidden text-[10px]">
                {(['agent', 'plan', 'chat'] as AgentMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`px-1.5 py-0.5 uppercase font-medium ${
                      mode === m ? 'bg-ide-accent text-black' : 'text-ide-muted hover:text-ide-text'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {/* Model Picker */}
              <div className="relative">
                <button
                  onClick={() => setPickerOpen((v) => !v)}
                  className="px-1.5 py-0.5 rounded bg-ide-bg border border-ide-border hover:border-ide-muted text-[10px] text-ide-text flex items-center gap-1 max-w-[130px]"
                >
                  <span className="truncate">{models.find((x) => x.id === model && x.provider === provider)?.name || model}</span>
                  <ChevronDown className="w-3 h-3 shrink-0 text-ide-muted" />
                </button>
                {pickerOpen && (
                  <div className="absolute bottom-7 left-0 z-50 w-72 max-h-80 overflow-y-auto bg-ide-panel border border-ide-border rounded-md shadow-2xl py-1">
                    {modelGroups.map((prov) => (
                      <div key={prov}>
                        <div className="px-2.5 py-1 text-[9px] uppercase tracking-wider text-ide-muted font-semibold bg-ide-bg/60">
                          {prov}
                        </div>
                        {models
                          .filter((m) => m.provider === prov)
                          .map((m) => (
                            <button
                              key={`${m.provider}:${m.id}`}
                              onClick={() => {
                                setProvider(m.provider);
                                setModel(m.id);
                                setPickerOpen(false);
                              }}
                              className={`w-full px-2.5 py-1.5 text-left hover:bg-ide-hover flex items-center justify-between gap-2 ${
                                m.id === model && m.provider === provider ? 'bg-ide-active' : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] font-medium text-ide-text truncate">{m.name}</div>
                                <div className="text-[9px] text-ide-muted truncate">
                                  {language === 'vi' ? m.descriptionVi : m.descriptionEn}
                                </div>
                              </div>
                              {m.provider === 'ollama' && (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    m.localInstalled ? 'bg-ide-success' : 'bg-ide-muted/40'
                                  }`}
                                  title={m.localInstalled ? 'Installed locally' : 'Not installed'}
                                />
                              )}
                            </button>
                          ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={handleSend}
              disabled={Boolean(busy)}
              className="w-7 h-7 rounded bg-ide-accent text-black flex items-center justify-center hover:opacity-90 disabled:opacity-40 shrink-0"
              title="Send"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
