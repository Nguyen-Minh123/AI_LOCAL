import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  AgentLogEntry,
  AgentMode,
  AgentRecord,
  AppSettings,
  ArtifactRecord,
  ChatAttachment,
  FileLockInfo,
  FileNode,
  GpuStats,
  ModelInfo,
  ProblemItem,
  ProviderId,
} from '@shared/types';
import { DEFAULT_SETTINGS } from '@shared/constants';
import { BottomTab, CenterTabKind, EditorTab, SidebarView, basename } from './stores/ideStore';
import { TopNavBar } from './components/layout/TopNavBar';
import { CommandPalette } from './components/layout/CommandPalette';
import { LeftSidebar } from './components/sidebar/LeftSidebar';
import { EditorArea } from './components/editor/EditorArea';
import { IntegratedBrowser } from './components/browser/IntegratedBrowser';
import { ArtifactsPanel } from './components/artifacts/ArtifactsPanel';
import { RightAgentPanel } from './components/agent-manager/RightAgentPanel';
import { AgentManagerView } from './components/agent-manager/AgentManagerView';
import { BottomPanel } from './components/terminal/BottomPanel';
import { SettingsModal } from './components/settings/SettingsModal';

export const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [workspaceRoot, setWorkspaceRoot] = useState('');
  const [recentWorkspaces, setRecentWorkspaces] = useState<string[]>([]);
  const [tree, setTree] = useState<FileNode[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [ollamaOnline, setOllamaOnline] = useState(false);
  const [gpu, setGpu] = useState<GpuStats | null>(null);
  const [previewUrl, setPreviewUrl] = useState('http://127.0.0.1:3099');
  const [maximized, setMaximized] = useState(false);

  // Panel visibility & sizing
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [bottomOpen, setBottomOpen] = useState(true);
  const [leftWidth, setLeftWidth] = useState(250);
  const [rightWidth, setRightWidth] = useState(370);
  const [bottomHeight, setBottomHeight] = useState(210);
  const [sidebarView, setSidebarView] = useState<SidebarView>('explorer');
  const [bottomTab, setBottomTab] = useState<BottomTab>('terminal');
  const [splitEnabled, setSplitEnabled] = useState(false);

  // Editor & Tabs
  const [tabs, setTabs] = useState<EditorTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [centerView, setCenterView] = useState<CenterTabKind>('file');
  const [navHistory, setNavHistory] = useState<string[]>([]);
  const [navIndex, setNavIndex] = useState(-1);

  // Diagnostics / Output / Logs / Artifacts / Agents
  const [problemsMap, setProblemsMap] = useState<Record<string, ProblemItem[]>>({});
  const [outputLines, setOutputLines] = useState<string[]>(['MinhPhe studio — Antigravity IDE initialized.']);
  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null);
  const [agentLogs, setAgentLogs] = useState<AgentLogEntry[]>([]);
  const [locks, setLocks] = useState<FileLockInfo[]>([]);
  const [artifacts, setArtifacts] = useState<ArtifactRecord[]>([]);

  // Overlays & cross-panel triggers
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [externalBrowserUrl, setExternalBrowserUrl] = useState<string | null>(null);
  const [draftInjection, setDraftInjection] = useState<string | null>(null);
  const [pendingCmd, setPendingCmd] = useState<{ cmd: string; seq: number } | null>(null);

  const dragRef = useRef<{ kind: 'left' | 'right' | 'bottom'; startX: number; startY: number; startSize: number } | null>(null);

  const pushOutput = useCallback((line: string) => {
    setOutputLines((prev) => [...prev.slice(-200), `[${new Date().toLocaleTimeString()}] ${line}`]);
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const [st, mods] = await Promise.all([
        window.antigravity.ai.getStatus(),
        window.antigravity.ai.listModels(),
      ]);
      setOllamaOnline(st.ollamaOnline);
      setGpu(st.gpu);
      setPreviewUrl(st.previewUrl);
      setModels(mods);
    } catch {
      // ignore
    }
  }, []);

  const refreshTree = useCallback(async () => {
    const t = await window.antigravity.fs.getTree();
    setTree(t);
  }, []);

  const loadWorkspace = useCallback(async (dirPath: string) => {
    const res = await window.antigravity.fs.openWorkspace(dirPath);
    if (res.ok) {
      setWorkspaceRoot(res.root);
      setTree(res.tree);
      setRecentWorkspaces(await window.antigravity.fs.getRecentWorkspaces());
      setArtifacts(await window.antigravity.artifacts.list(res.root));
      pushOutput(`Opened workspace: ${res.root}`);
    } else {
      pushOutput(`Failed to open workspace: ${res.error}`);
    }
  }, [pushOutput]);

  // Initial hydration
  useEffect(() => {
    const init = async () => {
      const [cfg, recents, agList, logs, lockList, isMax] = await Promise.all([
        window.antigravity.settings.getAll(),
        window.antigravity.fs.getRecentWorkspaces(),
        window.antigravity.agents.list(),
        window.antigravity.agents.getLogs(),
        window.antigravity.agents.getLocks(),
        window.antigravity.window.isMaximized(),
      ]);
      setSettings(cfg);
      setLeftWidth(cfg.leftSidebarWidth || 250);
      setRightWidth(cfg.rightPanelWidth || 370);
      setBottomHeight(cfg.bottomPanelHeight || 210);
      setRecentWorkspaces(recents);
      setAgentLogs(logs);
      setLocks(lockList);
      setMaximized(isMax);
      document.documentElement.setAttribute('data-theme', cfg.theme);

      if (cfg.lastWorkspace) {
        setWorkspaceRoot(cfg.lastWorkspace);
        setTree(await window.antigravity.fs.getTree(cfg.lastWorkspace));
        setArtifacts(await window.antigravity.artifacts.list(cfg.lastWorkspace));
      }

      if (agList.length > 0) {
        setAgents(agList);
        setActiveAgentId(agList[0].id);
      } else {
        const created = await window.antigravity.agents.create({
          name: 'Agent 1',
          provider: cfg.defaultProvider,
          model: cfg.defaultModel,
          mode: 'agent',
        });
        setAgents([created]);
        setActiveAgentId(created.id);
      }

      await refreshStatus();
    };
    init();
    const timer = setInterval(refreshStatus, 6000);
    return () => clearInterval(timer);
  }, [refreshStatus]);

  // IPC Event Subscriptions
  useEffect(() => {
    const offs = [
      window.antigravity.window.onMaximizedChange(setMaximized),
      window.antigravity.fs.onFsChanged(() => refreshTree()),
      window.antigravity.agents.onUpdated((ag) => {
        setAgents((prev) => {
          const idx = prev.findIndex((x) => x.id === ag.id);
          if (idx === -1) return [ag, ...prev];
          const copy = [...prev];
          copy[idx] = ag;
          return copy;
        });
      }),
      window.antigravity.agents.onDeleted((id) => {
        setAgents((prev) => {
          const next = prev.filter((x) => x.id !== id);
          if (activeAgentId === id) setActiveAgentId(next[0]?.id || null);
          return next;
        });
      }),
      window.antigravity.agents.onLog((entry) => {
        setAgentLogs((prev) => [...prev.slice(-299), entry]);
      }),
      window.antigravity.agents.onLocksChanged(setLocks),
      window.antigravity.artifacts.onCreated((art) => {
        setArtifacts((prev) => [art, ...prev.filter((a) => a.id !== art.id)]);
      }),
      window.antigravity.browser.onOpenUrl((evt) => {
        setExternalBrowserUrl(evt.url);
        setCenterView('browser');
      }),
    ];
    return () => offs.forEach((fn) => fn());
  }, [refreshTree, activeAgentId]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'p' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setLeftOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key === '`') {
        e.preventDefault();
        setBottomOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Resizable panel mouse listeners
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (d.kind === 'left') {
        setLeftWidth(Math.max(170, Math.min(500, d.startSize + (e.clientX - d.startX))));
      } else if (d.kind === 'right') {
        setRightWidth(Math.max(280, Math.min(680, d.startSize - (e.clientX - d.startX))));
      } else if (d.kind === 'bottom') {
        setBottomHeight(Math.max(110, Math.min(520, d.startSize - (e.clientY - d.startY))));
      }
    };
    const onUp = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      document.body.style.cursor = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    const next = await window.antigravity.settings.update(partial);
    setSettings(next);
    if (partial.theme) {
      document.documentElement.setAttribute('data-theme', partial.theme);
    }
  }, []);

  const handlePickFolder = async () => {
    const picked = await window.antigravity.fs.pickFolder();
    if (picked) await loadWorkspace(picked);
  };

  const openFile = useCallback(async (filePath: string) => {
    const existing = tabs.find((t) => t.filePath.toLowerCase() === filePath.toLowerCase());
    if (existing) {
      setActiveTabId(existing.id);
      setCenterView('file');
      return;
    }
    const res = await window.antigravity.fs.readFile(filePath);
    if (!res.ok) {
      pushOutput(`Cannot open ${filePath}: ${res.error}`);
      return;
    }
    const newTab: EditorTab = {
      id: `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: res.name || basename(filePath),
      filePath: res.path,
      kind: res.kind,
      language: res.language,
      content: res.content,
      originalContent: res.content,
      dirty: false,
      dataUrl: res.dataUrl,
      mimeType: res.mimeType,
      pages: res.pages,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setCenterView('file');
    setNavHistory((prev) => [...prev.slice(0, navIndex + 1), filePath]);
    setNavIndex((v) => v + 1);
  }, [tabs, navIndex, pushOutput]);

  const closeTab = (id: string) => {
    setTabs((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeTabId === id) {
        setActiveTabId(next[next.length - 1]?.id || null);
      }
      return next;
    });
  };

  const saveTab = async (id: string) => {
    const t = tabs.find((x) => x.id === id);
    if (!t || t.kind !== 'text') return;
    const res = await window.antigravity.fs.writeFile(t.filePath, t.content);
    if (res.ok) {
      setTabs((prev) => prev.map((x) => (x.id === id ? { ...x, dirty: false, originalContent: x.content } : x)));
      pushOutput(`Saved ${t.title}`);
    } else {
      pushOutput(`Save failed for ${t.title}: ${res.error}`);
    }
  };

  const createAgent = async () => {
    const ag = await window.antigravity.agents.create({
      provider: settings.defaultProvider,
      model: settings.defaultModel,
      mode: 'agent',
    });
    setAgents((prev) => [ag, ...prev]);
    setActiveAgentId(ag.id);
    setRightOpen(true);
  };

  const createAndRunAgent = async (input: {
    name: string;
    task: string;
    provider: ProviderId;
    model: string;
    mode: AgentMode;
  }) => {
    const ag = await window.antigravity.agents.create(input);
    setAgents((prev) => [ag, ...prev]);
    setActiveAgentId(ag.id);
    setRightOpen(true);
    if (input.task) {
      await window.antigravity.agents.sendMessage(ag.id, input.task, {
        provider: input.provider,
        model: input.model,
        mode: input.mode,
      });
    }
  };

  const allProblems = Object.values(problemsMap).flat();
  const runningAgentCount = agents.filter((a) =>
    ['working', 'planning', 'running_tools', 'waiting_approval', 'reviewing'].includes(a.state)
  ).length;
  const activeAgent = agents.find((a) => a.id === activeAgentId) || agents[0];
  const activeModelName =
    models.find((m) => m.id === (activeAgent?.model || settings.defaultModel))?.name ||
    activeAgent?.model ||
    settings.defaultModel;

  return (
    <div className="h-screen w-screen flex flex-col bg-ide-bg text-ide-text overflow-hidden">
      <TopNavBar
        workspaceRoot={workspaceRoot}
        recentWorkspaces={recentWorkspaces}
        onPickFolder={handlePickFolder}
        onOpenRecent={loadWorkspace}
        canGoBack={navIndex > 0}
        canGoForward={navIndex < navHistory.length - 1}
        onGoBack={() => {
          if (navIndex > 0) {
            const target = navHistory[navIndex - 1];
            setNavIndex(navIndex - 1);
            openFile(target);
          }
        }}
        onGoForward={() => {
          if (navIndex < navHistory.length - 1) {
            const target = navHistory[navIndex + 1];
            setNavIndex(navIndex + 1);
            openFile(target);
          }
        }}
        onOpenCommandPalette={() => setPaletteOpen(true)}
        activeModelName={activeModelName}
        ollamaOnline={ollamaOnline}
        gpu={gpu}
        onUnloadVram={async () => {
          await window.antigravity.ai.unloadVram();
          pushOutput('Unloaded local Ollama models to free RTX 5060 VRAM.');
          refreshStatus();
        }}
        leftOpen={leftOpen}
        bottomOpen={bottomOpen}
        rightOpen={rightOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        onToggleBottom={() => setBottomOpen((v) => !v)}
        onToggleRight={() => setRightOpen((v) => !v)}
        onOpenBrowserTab={() => setCenterView('browser')}
        onOpenArtifactsTab={() => setCenterView('artifacts')}
        onOpenAgentManagerTab={() => setCenterView('agent-manager')}
        language={settings.language}
        onToggleLanguage={() => updateSettings({ language: settings.language === 'vi' ? 'en' : 'vi' })}
        onOpenSettings={() => setSettingsOpen(true)}
        maximized={maximized}
      />

      {/* Middle 3-Column IDE Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <LeftSidebar
          activeView={sidebarView}
          onSelectView={(v) => {
            if (v === sidebarView && leftOpen && v !== 'agents') {
              setLeftOpen(false);
            } else {
              setSidebarView(v);
              setLeftOpen(true);
            }
          }}
          workspaceRoot={workspaceRoot}
          tree={tree}
          onRefreshTree={refreshTree}
          onPickFolder={handlePickFolder}
          onOpenFile={openFile}
          onRunCommandInTerminal={(cmd) => {
            setBottomOpen(true);
            setBottomTab('terminal');
            setPendingCmd((prev) => ({ cmd, seq: (prev?.seq || 0) + 1 }));
          }}
          onOpenBrowserUrl={(url) => {
            setExternalBrowserUrl(url);
            setCenterView('browser');
          }}
          onOpenAgentManagerTab={() => setCenterView('agent-manager')}
          settings={settings}
          onUpdateSettings={updateSettings}
          language={settings.language}
          agentCountRunning={runningAgentCount}
          width={leftWidth}
          open={leftOpen}
        />

        {leftOpen && (
          <div
            className="splitter-v"
            onMouseDown={(e) => {
              dragRef.current = { kind: 'left', startX: e.clientX, startY: e.clientY, startSize: leftWidth };
              document.body.style.cursor = 'col-resize';
            }}
          />
        )}

        {/* Center Editor + Bottom Panel Stack */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <div className="flex-1 min-h-0 overflow-hidden">
            <EditorArea
              tabs={tabs}
              activeTabId={activeTabId}
              activeView={centerView}
              splitEnabled={splitEnabled}
              onToggleSplit={() => setSplitEnabled((v) => !v)}
              onSelectTab={setActiveTabId}
              onCloseTab={closeTab}
              onChangeContent={(id, val) => {
                setTabs((prev) =>
                  prev.map((t) => (t.id === id ? { ...t, content: val, dirty: val !== t.originalContent } : t))
                );
              }}
              onSaveTab={saveTab}
              onSelectView={setCenterView}
              onProblemsUpdate={(fp, items) => {
                setProblemsMap((prev) => ({ ...prev, [fp]: items }));
              }}
              onSendOcrToAgent={(fileName, text) => {
                setRightOpen(true);
                setDraftInjection(`Analyze the extracted content from "${fileName}":\n\n${text.slice(0, 6000)}`);
              }}
              settings={settings}
              language={settings.language}
              workspaceRoot={workspaceRoot}
              onOpenFolder={handlePickFolder}
              browserSlot={
                <IntegratedBrowser
                  homeUrl={settings.browserHomeUrl || previewUrl}
                  language={settings.language}
                  externalUrl={externalBrowserUrl}
                  onArtifactCreated={(art) => {
                    setArtifacts((prev) => [art, ...prev.filter((x) => x.id !== art.id)]);
                  }}
                  onSendInspectionToAgent={(summary) => {
                    setRightOpen(true);
                    setDraftInjection(summary);
                  }}
                />
              }
              artifactsSlot={
                <ArtifactsPanel
                  artifacts={artifacts}
                  language={settings.language}
                  onUpdateStatus={async (id, status) => {
                    const updated = await window.antigravity.artifacts.updateStatus(id, status);
                    if (updated) {
                      setArtifacts((prev) => prev.map((a) => (a.id === id ? updated : a)));
                    }
                  }}
                  onDelete={async (id) => {
                    await window.antigravity.artifacts.delete(id);
                    setArtifacts((prev) => prev.filter((a) => a.id !== id));
                  }}
                  onProceedPlan={(art) => {
                    if (!activeAgent) return;
                    setRightOpen(true);
                    window.antigravity.agents.sendMessage(
                      activeAgent.id,
                      `Proceed with implementing this approved plan using real tool calls:\n\n${art.content}`,
                      { mode: 'agent' }
                    );
                  }}
                />
              }
              agentManagerSlot={
                <AgentManagerView
                  agents={agents}
                  locks={locks}
                  models={models}
                  language={settings.language}
                  defaultProvider={settings.defaultProvider}
                  defaultModel={settings.defaultModel}
                  onCreateAndRun={createAndRunAgent}
                  onOpenInPanel={(id) => {
                    setActiveAgentId(id);
                    setRightOpen(true);
                  }}
                  onPause={(id) => window.antigravity.agents.pause(id)}
                  onResume={(id) => window.antigravity.agents.resume(id)}
                  onStop={(id) => window.antigravity.agents.stop(id)}
                  onDelete={(id) => window.antigravity.agents.delete(id)}
                />
              }
            />
          </div>

          {bottomOpen && (
            <div
              className="splitter-h"
              onMouseDown={(e) => {
                dragRef.current = { kind: 'bottom', startX: e.clientX, startY: e.clientY, startSize: bottomHeight };
                document.body.style.cursor = 'row-resize';
              }}
            />
          )}

          <BottomPanel
            open={bottomOpen}
            height={bottomHeight}
            activeTab={bottomTab}
            onSelectTab={setBottomTab}
            language={settings.language}
            workspaceRoot={workspaceRoot}
            defaultShell={settings.terminalShell}
            problems={allProblems}
            outputLines={outputLines}
            agentLogs={agentLogs}
            onClearOutput={() => setOutputLines([])}
            onOpenFileAt={openFile}
            onOpenBrowserUrl={(url) => {
              setExternalBrowserUrl(url);
              setCenterView('browser');
            }}
            pendingCommand={pendingCmd}
          />
        </div>

        {rightOpen && (
          <div
            className="splitter-v"
            onMouseDown={(e) => {
              dragRef.current = { kind: 'right', startX: e.clientX, startY: e.clientY, startSize: rightWidth };
              document.body.style.cursor = 'col-resize';
            }}
          />
        )}

        {rightOpen && (
          <RightAgentPanel
            agents={agents}
            activeAgentId={activeAgentId}
            onSelectAgent={setActiveAgentId}
            onCreateAgent={createAgent}
            models={models}
            language={settings.language}
            width={rightWidth}
            onSendMessage={(agentId, content, opts) => {
              window.antigravity.agents.sendMessage(agentId, content, opts);
            }}
            onPause={(id) => window.antigravity.agents.pause(id)}
            onResume={(id) => window.antigravity.agents.resume(id)}
            onStop={(id) => window.antigravity.agents.stop(id)}
            onResolveApproval={(aprId, ok) => window.antigravity.agents.resolveApproval(aprId, ok)}
            onDiffDecision={async (diffId, decision) => {
              await window.antigravity.agents.applyDiffDecision(diffId, decision);
              refreshTree();
            }}
            onOpenFile={openFile}
            defaultProvider={settings.defaultProvider}
            defaultModel={settings.defaultModel}
            draftInjection={draftInjection}
            onClearDraftInjection={() => setDraftInjection(null)}
          />
        )}
      </div>

      {/* Status Bar */}
      <footer className="h-5 px-3 bg-ide-bg border-t border-ide-border flex items-center justify-between text-[10px] text-ide-muted shrink-0">
        <div className="flex items-center gap-3">
          <span className={ollamaOnline ? 'text-ide-success' : ''}>
            ● {ollamaOnline ? (settings.language === 'vi' ? 'Sẵn sàng (Cục bộ)' : 'Ready (Local)') : 'Ollama offline'}
          </span>
          <span>{allProblems.length} problems</span>
          <span>{locks.length} locks</span>
        </div>
        <div className="flex items-center gap-3">
          {gpu?.available && (
            <span>
              {gpu.name} • {(gpu.vramUsedMb / 1024).toFixed(1)}/{(gpu.vramTotalMb / 1024).toFixed(0)} GB • {gpu.temperatureC}°C
            </span>
          )}
          <span>D:\AI_Models (Isolated)</span>
        </div>
      </footer>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        tree={tree}
        language={settings.language}
        onOpenFile={openFile}
        commands={{
          openFolder: handlePickFolder,
          toggleTerminal: () => setBottomOpen((v) => !v),
          openBrowser: () => setCenterView('browser'),
          openArtifacts: () => setCenterView('artifacts'),
          openAgentManager: () => setCenterView('agent-manager'),
          openSettings: () => setSettingsOpen(true),
          newAgent: createAgent,
        }}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        models={models}
        onUpdateSettings={updateSettings}
      />
    </div>
  );
};
