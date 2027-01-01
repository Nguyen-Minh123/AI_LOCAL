import React, { useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { Plus, X, RefreshCw, Globe, Play, Trash2 } from 'lucide-react';
import { LangCode, PortInfo, ThemeId } from '@shared/types';

interface TermSessionTab {
  id: string;
  label: string;
  shell: 'powershell' | 'cmd';
}

interface TerminalPaneProps {
  language: LangCode;
  theme: ThemeId;
  workspaceRoot: string;
  defaultShell: 'powershell' | 'cmd';
  initialCommand?: string;
  onOpenBrowserUrl: (url: string) => void;
}

export const TerminalPane: React.FC<TerminalPaneProps> = ({
  language,
  theme,
  workspaceRoot,
  defaultShell,
  initialCommand,
  onOpenBrowserUrl,
}) => {
  const [tabs, setTabs] = useState<TermSessionTab[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [ports, setPorts] = useState<PortInfo[]>([]);
  const [scripts, setScripts] = useState<Array<{ name: string; command: string; source: string }>>([]);

  const containers = useRef<Map<string, HTMLDivElement>>(new Map());
  const xterms = useRef<Map<string, { term: Terminal; fit: FitAddon }>>(new Map());
  const initStarted = useRef(false);
  const lastInitialCmd = useRef<string | undefined>(undefined);

  const spawnSession = async (shell: 'powershell' | 'cmd' = defaultShell, cmdToRun?: string) => {
    const res = await window.antigravity.terminal.create({ shell, cwd: workspaceRoot });
    const label = shell === 'cmd' ? 'CMD' : 'PS';
    setTabs((prev) => [...prev, { id: res.sessionId, label: `${label} ${prev.length + 1}`, shell }]);
    setActiveId(res.sessionId);
    if (cmdToRun) {
      setTimeout(() => {
        window.antigravity.terminal.write(res.sessionId, `${cmdToRun.trim()}\r\n`);
      }, 350);
    }
    return res.sessionId;
  };

  const refreshQuickBar = async () => {
    const [portList, scriptList] = await Promise.all([
      window.antigravity.terminal.listPorts(),
      window.antigravity.fs.detectScripts(),
    ]);
    setPorts(portList);
    setScripts(scriptList.slice(0, 6));
  };

  useEffect(() => {
    refreshQuickBar();
    if (initStarted.current) return;
    initStarted.current = true;
    spawnSession(defaultShell, initialCommand).catch(() => {});
    lastInitialCmd.current = initialCommand;
  }, [workspaceRoot]);

  useEffect(() => {
    if (initialCommand && initialCommand !== lastInitialCmd.current && activeId) {
      lastInitialCmd.current = initialCommand;
      window.antigravity.terminal.write(activeId, `${initialCommand.trim()}\r\n`);
    }
  }, [initialCommand, activeId]);

  useEffect(() => {
    const offData = window.antigravity.terminal.onData(({ sessionId, data }) => {
      xterms.current.get(sessionId)?.term.write(data);
    });
    const offExit = window.antigravity.terminal.onExit(({ sessionId, code }) => {
      xterms.current.get(sessionId)?.term.write(`\r\n[Exited: ${code ?? 0}]\r\n`);
    });
    return () => {
      offData();
      offExit();
    };
  }, []);

  useEffect(() => {
    const isLight = theme === 'light';
    const termTheme = isLight
      ? { background: '#FFFFFF', foreground: '#09090B', cursor: '#09090B', selectionBackground: '#E4E4E7' }
      : { background: '#09090B', foreground: '#FAFAFA', cursor: '#FFFFFF', selectionBackground: '#27272A' };

    for (const entry of xterms.current.values()) {
      entry.term.options.theme = termTheme;
    }

    for (const tab of tabs) {
      const el = containers.current.get(tab.id);
      if (!el || xterms.current.has(tab.id)) continue;
      const term = new Terminal({
        fontFamily: '"Cascadia Code", "JetBrains Mono", Consolas, monospace',
        fontSize: 12.5,
        cursorBlink: true,
        theme: termTheme,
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
      term.onData((data) => window.antigravity.terminal.write(tab.id, data));
      xterms.current.set(tab.id, { term, fit });
    }
  }, [tabs, theme]);

  useEffect(() => {
    if (!activeId) return;
    const onResize = () => {
      try {
        xterms.current.get(activeId)?.fit.fit();
      } catch {
        // ignore
      }
    };
    const t = setTimeout(onResize, 60);
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', onResize);
    };
  }, [activeId]);

  const closeTab = async (id: string) => {
    await window.antigravity.terminal.kill(id);
    const entry = xterms.current.get(id);
    if (entry) {
      entry.term.dispose();
      xterms.current.delete(id);
    }
    containers.current.delete(id);
    setTabs((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeId === id) setActiveId(next[0]?.id || null);
      return next;
    });
  };

  const runQuickCmd = async (cmd: string) => {
    if (cmd === '__OPEN_BROWSER__') {
      onOpenBrowserUrl('http://127.0.0.1:3099');
      return;
    }
    const target = activeId || (await spawnSession(defaultShell));
    window.antigravity.terminal.write(target, `${cmd}\r\n`);
  };

  return (
    <div className="h-full w-full flex flex-col bg-ide-editor overflow-hidden">
      {/* Compact Session & Quick Ports/Scripts Bar */}
      <div className="h-9 px-2 bg-ide-sidebar border-b border-ide-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto min-w-0">
          {tabs.map((t) => (
            <div
              key={t.id}
              onClick={() => setActiveId(t.id)}
              className={`group h-6 px-2 rounded-md flex items-center gap-1.5 text-[11.5px] cursor-pointer shrink-0 ${
                t.id === activeId ? 'bg-ide-active text-ide-text font-medium' : 'text-ide-muted hover:bg-ide-hover hover:text-ide-text'
              }`}
            >
              <span>{t.label}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(t.id);
                }}
                className="opacity-0 group-hover:opacity-100 hover:text-ide-text"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
          <button
            onClick={() => spawnSession('powershell')}
            className="h-6 px-1.5 rounded-md hover:bg-ide-hover text-[11px] text-ide-muted hover:text-ide-text flex items-center gap-0.5 shrink-0"
            title="New PowerShell"
          >
            <Plus className="w-3 h-3" /> PS
          </button>
          <button
            onClick={() => spawnSession('cmd')}
            className="h-6 px-1.5 rounded-md hover:bg-ide-hover text-[11px] text-ide-muted hover:text-ide-text flex items-center gap-0.5 shrink-0"
            title="New CMD"
          >
            <Plus className="w-3 h-3" /> CMD
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {activeId && (
            <button
              onClick={() => xterms.current.get(activeId)?.term.clear()}
              className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
              title={language === 'vi' ? 'Xóa màn hình' : 'Clear'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={refreshQuickBar}
            className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            title={language === 'vi' ? 'Quét cổng localhost & script' : 'Refresh ports & scripts'}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Scripts & Active Dev Ports Strip */}
      {(scripts.length > 0 || ports.length > 0) && (
        <div className="px-2.5 py-1 bg-ide-bg border-b border-ide-border flex items-center gap-1.5 overflow-x-auto shrink-0 text-[11px]">
          {scripts.map((s) => (
            <button
              key={s.name}
              onClick={() => runQuickCmd(s.command)}
              className="px-2 py-0.5 rounded-md bg-ide-panel border border-ide-border hover:bg-ide-hover text-ide-text flex items-center gap-1 shrink-0"
              title={s.source}
            >
              <Play className="w-2.5 h-2.5" /> {s.name}
            </button>
          ))}
          {ports
            .filter((p) => p.port !== 11434)
            .map((p) => (
              <button
                key={p.port}
                onClick={() => onOpenBrowserUrl(p.url)}
                className="px-2 py-0.5 rounded-md bg-ide-panel border border-ide-border hover:bg-ide-hover text-ide-muted hover:text-ide-text flex items-center gap-1 font-mono shrink-0"
                title={`${p.processName} (PID ${p.pid})`}
              >
                <Globe className="w-2.5 h-2.5" /> :{p.port}
              </button>
            ))}
        </div>
      )}

      {/* Terminal Viewport */}
      <div className="flex-1 relative min-h-0 selectable">
        {tabs.map((t) => (
          <div
            key={t.id}
            ref={(el) => {
              if (el) containers.current.set(t.id, el);
            }}
            className={t.id === activeId ? 'w-full h-full' : 'hidden'}
          />
        ))}
      </div>
    </div>
  );
};
