import React, { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import {
  Plus,
  X,
  RefreshCw,
  Globe,
  AlertCircle,
  AlertTriangle,
  Info,
  Trash2,
} from 'lucide-react';
import { AgentLogEntry, LangCode, PortInfo, ProblemItem } from '@shared/types';
import { BottomTab, formatTimeShort } from '../../stores/ideStore';

interface TermTab {
  id: string;
  label: string;
  shell: 'powershell' | 'cmd';
}

interface BottomPanelProps {
  open: boolean;
  height: number;
  activeTab: BottomTab;
  onSelectTab: (tab: BottomTab) => void;
  language: LangCode;
  workspaceRoot: string;
  defaultShell: 'powershell' | 'cmd';
  problems: ProblemItem[];
  outputLines: string[];
  agentLogs: AgentLogEntry[];
  onClearOutput: () => void;
  onOpenFileAt: (filePath: string) => void;
  onOpenBrowserUrl: (url: string) => void;
  pendingCommand?: { cmd: string; seq: number } | null;
}

export const BottomPanel: React.FC<BottomPanelProps> = ({
  open,
  height,
  activeTab,
  onSelectTab,
  language,
  workspaceRoot,
  defaultShell,
  problems,
  outputLines,
  agentLogs,
  onClearOutput,
  onOpenFileAt,
  onOpenBrowserUrl,
  pendingCommand,
}) => {
  const [termTabs, setTermTabs] = useState<TermTab[]>([]);
  const [activeTermId, setActiveTermId] = useState<string | null>(null);
  const [ports, setPorts] = useState<PortInfo[]>([]);
  const [debugInput, setDebugInput] = useState('');
  const [debugLog, setDebugLog] = useState<string[]>([
    'Debug Console ready. Evaluate quick JavaScript expressions or inspect IDE state.',
  ]);

  const termContainers = useRef<Map<string, HTMLDivElement>>(new Map());
  const xterms = useRef<Map<string, { term: Terminal; fit: FitAddon }>>(new Map());
  const initStarted = useRef(false);

  const spawnTerminal = async (shell: 'powershell' | 'cmd' = defaultShell) => {
    const res = await window.antigravity.terminal.create({ shell, cwd: workspaceRoot });
    const label = shell === 'cmd' ? 'CMD' : 'PowerShell';
    setTermTabs((prev) => [...prev, { id: res.sessionId, label: `${label} ${prev.length + 1}`, shell }]);
    setActiveTermId(res.sessionId);
    return res.sessionId;
  };

  // Auto-create first terminal session on mount
  useEffect(() => {
    if (initStarted.current) return;
    initStarted.current = true;
    spawnTerminal(defaultShell).catch(() => {});
  }, []);

  // Wire global terminal data/exit streams
  useEffect(() => {
    const offData = window.antigravity.terminal.onData(({ sessionId, data }) => {
      const entry = xterms.current.get(sessionId);
      if (entry) entry.term.write(data);
    });
    const offExit = window.antigravity.terminal.onExit(({ sessionId, code }) => {
      const entry = xterms.current.get(sessionId);
      if (entry) entry.term.write(`\r\n[Process exited with code ${code ?? 0}]\r\n`);
    });
    return () => {
      offData();
      offExit();
    };
  }, []);

  // Mount xterm instances for each tab
  useEffect(() => {
    for (const tab of termTabs) {
      const el = termContainers.current.get(tab.id);
      if (!el || xterms.current.has(tab.id)) continue;
      const term = new Terminal({
        fontFamily: '"Cascadia Code", "JetBrains Mono", Consolas, monospace',
        fontSize: 12,
        cursorBlink: true,
        theme: {
          background: '#171717',
          foreground: '#E6E6E6',
          cursor: '#8AB4F8',
          selectionBackground: '#264F78',
        },
      });
      const fit = new FitAddon();
      term.loadAddon(fit);
      term.open(el);
      setTimeout(() => {
        try {
          fit.fit();
        } catch {
          // ignore
        }
      }, 60);
      term.onData((data) => {
        window.antigravity.terminal.write(tab.id, data);
      });
      xterms.current.set(tab.id, { term, fit });
    }
  }, [termTabs]);

  // Refit active terminal when height or active tab changes
  useEffect(() => {
    if (!open || activeTab !== 'terminal' || !activeTermId) return;
    const entry = xterms.current.get(activeTermId);
    if (!entry) return;
    const t = setTimeout(() => {
      try {
        entry.fit.fit();
      } catch {
        // ignore
      }
    }, 50);
    return () => clearTimeout(t);
  }, [open, height, activeTab, activeTermId]);

  // Run external command requested by Run & Debug sidebar
  useEffect(() => {
    if (!pendingCommand) return;
    const run = async () => {
      let target = activeTermId;
      if (!target) {
        target = await spawnTerminal(defaultShell);
        await new Promise((r) => setTimeout(r, 400));
      }
      if (target) {
        window.antigravity.terminal.write(target, `${pendingCommand.cmd}\r\n`);
      }
    };
    run();
  }, [pendingCommand?.seq]);

  const closeTermTab = async (id: string) => {
    await window.antigravity.terminal.kill(id);
    const entry = xterms.current.get(id);
    if (entry) {
      entry.term.dispose();
      xterms.current.delete(id);
    }
    termContainers.current.delete(id);
    setTermTabs((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeTermId === id) {
        setActiveTermId(next[0]?.id || null);
      }
      return next;
    });
  };

  const refreshPorts = async () => {
    const list = await window.antigravity.terminal.listPorts();
    setPorts(list);
  };

  useEffect(() => {
    if (open && activeTab === 'ports') refreshPorts();
  }, [open, activeTab]);

  if (!open) return null;

  const tabs: Array<{ id: BottomTab; label: string; badge?: number }> = [
    { id: 'terminal', label: 'Terminal' },
    { id: 'problems', label: language === 'vi' ? 'Vấn đề' : 'Problems', badge: problems.length || undefined },
    { id: 'output', label: language === 'vi' ? 'Đầu ra' : 'Output' },
    { id: 'debug', label: 'Debug Console' },
    { id: 'ports', label: language === 'vi' ? 'Cổng' : 'Ports', badge: ports.length || undefined },
    { id: 'agent-logs', label: language === 'vi' ? 'Nhật ký Agent' : 'Agent Logs', badge: agentLogs.length || undefined },
  ];

  const evalDebug = () => {
    if (!debugInput.trim()) return;
    const expr = debugInput.trim();
    setDebugInput('');
    try {
      // eslint-disable-next-line no-new-func
      const result = Function(`"use strict"; return (${expr});`)();
      setDebugLog((prev) => [...prev, `> ${expr}`, `← ${String(typeof result === 'object' ? JSON.stringify(result) : result)}`]);
    } catch (err) {
      setDebugLog((prev) => [...prev, `> ${expr}`, `✖ ${(err as Error).message}`]);
    }
  };

  return (
    <div style={{ height }} className="w-full bg-ide-bg border-t border-ide-border flex flex-col shrink-0 overflow-hidden">
      {/* Header Tabs */}
      <div className="h-8 px-2 bg-ide-sidebar border-b border-ide-border flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1 h-full overflow-x-auto">
          {tabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onSelectTab(t.id)}
                className={`h-full px-2.5 text-[11px] uppercase tracking-wide flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                  active ? 'border-ide-accent text-ide-text font-medium' : 'border-transparent text-ide-muted hover:text-ide-text'
                }`}
              >
                <span>{t.label}</span>
                {t.badge !== undefined && (
                  <span className="px-1 rounded-full bg-ide-panel text-[9px] text-ide-muted">{t.badge}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeTab === 'terminal' && (
            <>
              <button
                onClick={() => spawnTerminal('powershell')}
                className="px-1.5 py-0.5 rounded hover:bg-ide-hover text-[10px] text-ide-muted hover:text-ide-text flex items-center gap-0.5"
                title="New PowerShell"
              >
                <Plus className="w-3 h-3" /> PS
              </button>
              <button
                onClick={() => spawnTerminal('cmd')}
                className="px-1.5 py-0.5 rounded hover:bg-ide-hover text-[10px] text-ide-muted hover:text-ide-text flex items-center gap-0.5"
                title="New CMD"
              >
                <Plus className="w-3 h-3" /> CMD
              </button>
            </>
          )}
          {activeTab === 'ports' && (
            <button onClick={refreshPorts} className="p-1 rounded hover:bg-ide-hover text-ide-muted">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
          {activeTab === 'output' && (
            <button onClick={onClearOutput} className="p-1 rounded hover:bg-ide-hover text-ide-muted" title="Clear">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Terminal Multi-Session */}
        <div className={activeTab === 'terminal' ? 'flex-1 flex min-w-0 h-full' : 'hidden'}>
          <div className="flex-1 relative bg-ide-bg min-w-0 h-full selectable">
            {termTabs.map((tab) => (
              <div
                key={tab.id}
                ref={(el) => {
                  if (el) termContainers.current.set(tab.id, el);
                }}
                className={tab.id === activeTermId ? 'w-full h-full' : 'hidden'}
              />
            ))}
          </div>
          {termTabs.length > 0 && (
            <div className="w-36 border-l border-ide-border bg-ide-sidebar p-1 space-y-0.5 overflow-y-auto shrink-0">
              {termTabs.map((t) => (
                <div
                  key={t.id}
                  onClick={() => setActiveTermId(t.id)}
                  className={`group px-2 py-1 rounded flex items-center justify-between text-[11px] cursor-pointer ${
                    t.id === activeTermId ? 'bg-ide-active text-ide-text' : 'text-ide-muted hover:bg-ide-hover'
                  }`}
                >
                  <span className="truncate">{t.label}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      closeTermTab(t.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 hover:text-ide-danger"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Problems */}
        {activeTab === 'problems' && (
          <div className="flex-1 overflow-y-auto p-2 space-y-1 selectable">
            {problems.length === 0 ? (
              <div className="p-3 text-[12px] text-ide-muted">
                {language === 'vi' ? 'Không phát hiện lỗi nào.' : 'No problems detected.'}
              </div>
            ) : (
              problems.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onOpenFileAt(p.filePath)}
                  className="w-full px-2 py-1 rounded hover:bg-ide-hover flex items-center gap-2 text-left text-[11px]"
                >
                  {p.severity === 'error' ? (
                    <AlertCircle className="w-3.5 h-3.5 text-ide-danger shrink-0" />
                  ) : p.severity === 'warning' ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-ide-warning shrink-0" />
                  ) : (
                    <Info className="w-3.5 h-3.5 text-ide-info shrink-0" />
                  )}
                  <span className="text-ide-text truncate flex-1">{p.message}</span>
                  <span className="text-ide-muted font-mono shrink-0">
                    {p.relativePath}:{p.line}:{p.column}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        {/* Output */}
        {activeTab === 'output' && (
          <div className="flex-1 overflow-y-auto p-2 font-mono text-[11px] text-ide-text/90 space-y-0.5 selectable">
            {outputLines.length === 0 ? (
              <div className="text-ide-muted">Output channel ready.</div>
            ) : (
              outputLines.map((l, i) => <div key={i}>{l}</div>)
            )}
          </div>
        )}

        {/* Debug Console */}
        {activeTab === 'debug' && (
          <div className="flex-1 flex flex-col p-2 font-mono text-[11px] overflow-hidden selectable">
            <div className="flex-1 overflow-y-auto space-y-0.5 text-ide-text/90">
              {debugLog.map((l, i) => (
                <div key={i} className={l.startsWith('✖') ? 'text-ide-danger' : l.startsWith('>') ? 'text-ide-accent' : ''}>
                  {l}
                </div>
              ))}
            </div>
            <input
              value={debugInput}
              onChange={(e) => setDebugInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && evalDebug()}
              placeholder="> Evaluate expression (e.g. 2 + 2, navigator.userAgent)"
              className="mt-1.5 h-7 px-2 rounded bg-ide-panel border border-ide-border focus:border-ide-accent outline-none text-ide-text"
            />
          </div>
        )}

        {/* Ports */}
        {activeTab === 'ports' && (
          <div className="flex-1 overflow-y-auto p-2 selectable">
            {ports.length === 0 ? (
              <div className="p-2 text-[12px] text-ide-muted">
                {language === 'vi' ? 'Chưa có cổng dev nào đang lắng nghe.' : 'No listening dev ports found.'}
              </div>
            ) : (
              <table className="w-full text-[11px] text-left">
                <thead className="text-ide-muted border-b border-ide-border">
                  <tr>
                    <th className="py-1 px-2">Port</th>
                    <th className="py-1 px-2">Process</th>
                    <th className="py-1 px-2">Address</th>
                    <th className="py-1 px-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {ports.map((p) => (
                    <tr key={p.port} className="border-b border-ide-border/40 hover:bg-ide-hover">
                      <td className="py-1 px-2 font-mono text-ide-accent">{p.port}</td>
                      <td className="py-1 px-2">{p.processName} (PID {p.pid})</td>
                      <td className="py-1 px-2 font-mono text-ide-muted">{p.address}</td>
                      <td className="py-1 px-2">
                        <button
                          onClick={() => onOpenBrowserUrl(p.url)}
                          className="flex items-center gap-1 text-ide-accent hover:underline"
                        >
                          <Globe className="w-3 h-3" /> Open in Browser
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Agent Logs */}
        {activeTab === 'agent-logs' && (
          <div className="flex-1 overflow-y-auto p-2 font-mono text-[11px] space-y-1 selectable">
            {agentLogs.length === 0 ? (
              <div className="text-ide-muted">No agent execution logs yet.</div>
            ) : (
              agentLogs.map((l) => (
                <div key={l.id} className="flex gap-2">
                  <span className="text-ide-muted shrink-0">{formatTimeShort(l.timestamp)}</span>
                  <span className="text-ide-accent shrink-0">[{l.agentName}]</span>
                  <span
                    className={
                      l.level === 'error'
                        ? 'text-ide-danger'
                        : l.level === 'warn'
                        ? 'text-ide-warning'
                        : l.level === 'success'
                        ? 'text-ide-success'
                        : 'text-ide-text'
                    }
                  >
                    {l.message}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
