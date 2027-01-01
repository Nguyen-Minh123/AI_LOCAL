import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  AgentRecord,
  AppSettings,
  ArtifactRecord,
  AutomationRecord,
  ChatAttachment,
  DiffLineComment,
  ExecutionPolicy,
  FileNode,
  GpuStats,
  ModelInfo,
  ProjectRecord,
  ProviderId,
} from '@shared/types';
import { DEFAULT_SETTINGS } from '@shared/constants';
import { AppTopBar } from './components/layout/AppTopBar';
import { AppLeftSidebar, MainPage } from './components/sidebar/AppLeftSidebar';
import { ChatCanvas } from './components/chat/ChatCanvas';
import { OverviewCard } from './components/chat/OverviewCard';
import { SidePanel, SidePanelTab } from './components/sidepanel/SidePanel';
import { AutomationsPage } from './components/pages/AutomationsPage';
import { PluginsPage } from './components/pages/PluginsPage';
import { SearchModal } from './components/layout/SearchModal';
import { SettingsModal } from './components/settings/SettingsModal';
import { normPath } from './utils/paths';

function dedupeConversations(list: AgentRecord[]): AgentRecord[] {
  const map = new Map<string, AgentRecord>();
  for (const item of list) {
    const prev = map.get(item.id);
    if (!prev || item.updatedAt >= prev.updatedAt) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
}

function upsertConversation(list: AgentRecord[], incoming: AgentRecord): AgentRecord[] {
  return dedupeConversations([incoming, ...list.filter((x) => x.id !== incoming.id)]);
}

function dedupeProjects(list: ProjectRecord[]): ProjectRecord[] {
  const seen = new Set<string>();
  const out: ProjectRecord[] = [];
  for (const p of list) {
    const key = normPath(p.rootPath);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

const EXT_FOR_LANG: Record<string, string> = {
  typescript: 'ts',
  tsx: 'tsx',
  javascript: 'js',
  jsx: 'jsx',
  python: 'py',
  html: 'html',
  css: 'css',
  json: 'json',
  sql: 'sql',
  csharp: 'cs',
  cpp: 'cpp',
  rust: 'rs',
  go: 'go',
  powershell: 'ps1',
  ps1: 'ps1',
  bash: 'sh',
  sh: 'sh',
  markdown: 'md',
};

export const App: React.FC = () => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [workspaceRoot, setWorkspaceRoot] = useState('');
  const [fileTree, setFileTree] = useState<FileNode[]>([]);
  const [conversations, setConversations] = useState<AgentRecord[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [splitConvId, setSplitConvId] = useState<string | null>(null);
  const [artifacts, setArtifacts] = useState<ArtifactRecord[]>([]);
  const [automations, setAutomations] = useState<AutomationRecord[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [ollamaOnline, setOllamaOnline] = useState(false);
  const [gpu, setGpu] = useState<GpuStats | null>(null);
  const [previewUrl, setPreviewUrl] = useState('http://127.0.0.1:3099');
  const [gitCounts, setGitCounts] = useState({ add: 0, del: 0 });
  const [maximized, setMaximized] = useState(false);

  const [activePage, setActivePage] = useState<MainPage>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(258);
  const [overviewOpen, setOverviewOpen] = useState(true);
  const [sidePanelOpen, setSidePanelOpen] = useState(false);
  const [sidePanelMaximized, setSidePanelMaximized] = useState(false);
  const [sidePanelWidth, setSidePanelWidth] = useState(520);
  const [sideTabs, setSideTabs] = useState<SidePanelTab[]>([]);
  const [activeSideTabId, setActiveSideTabId] = useState<string | null>(null);

  const [navHistory, setNavHistory] = useState<string[]>([]);
  const [navIdx, setNavIdx] = useState(-1);
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reviewComments, setReviewComments] = useState<DiffLineComment[]>([]);
  const [draftInjection, setDraftInjection] = useState<string | null>(null);
  const [saveSnippetModal, setSaveSnippetModal] = useState<{ code: string; filename: string } | null>(null);

  const dragRef = useRef<{ kind: 'sidebar' | 'sidepanel'; startX: number; startSize: number } | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const [st, mods, gd] = await Promise.all([
        window.antigravity.ai.getStatus(),
        window.antigravity.ai.listModels(),
        window.antigravity.git.detailedDiff('uncommitted'),
      ]);
      setOllamaOnline(st.ollamaOnline);
      setGpu(st.gpu);
      setPreviewUrl(st.previewUrl);
      setModels(mods);
      setGitCounts({ add: gd.totalAdditions, del: gd.totalDeletions });
    } catch {
      // ignore
    }
  }, []);

  const refreshTree = useCallback(async () => {
    const t = await window.antigravity.fs.getTree();
    setFileTree(t);
  }, []);

  const openSideTab = useCallback((tab: Omit<SidePanelTab, 'id'>) => {
    setSidePanelOpen(true);
    setSideTabs((prev) => {
      const existing = prev.find(
        (t) =>
          (tab.kind === 'review' && t.kind === 'review') ||
          (tab.kind === 'terminal' && t.kind === 'terminal') ||
          (tab.kind === 'artifact' && t.kind === 'artifact' && t.artifact?.id === tab.artifact?.id) ||
          (tab.kind === 'browser' && t.kind === 'browser')
      );
      if (existing) {
        setActiveSideTabId(existing.id);
        return prev.map((t) =>
          t.id === existing.id
            ? {
                ...t,
                url: tab.url ?? t.url,
                terminalCmd: tab.terminalCmd ?? t.terminalCmd,
              }
            : t
        );
      }
      const next: SidePanelTab = { ...tab, id: `stab-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` };
      setActiveSideTabId(next.id);
      return [...prev, next];
    });
  }, []);

  const selectProject = useCallback(
    async (rootPath: string, openFilesTab = true) => {
      const res = await window.antigravity.fs.openWorkspace(rootPath);
      if (!res.ok) return;
      setWorkspaceRoot(res.root);
      setFileTree(res.tree);
      try {
        const existingProjs = await window.antigravity.projects.list();
        if (!existingProjs.some((p) => normPath(p.rootPath) === normPath(res.root))) {
          await window.antigravity.projects.create(res.root);
        }
        setProjects(dedupeProjects(await window.antigravity.projects.list()));
      } catch {
        // ignore
      }
      try {
        setArtifacts(await window.antigravity.artifacts.list(res.root));
      } catch {
        // ignore
      }
      if (openFilesTab) {
        setSidePanelOpen(true);
        setSideTabs((prev) => {
          const existing = prev.find((t) => t.kind === 'files');
          if (existing) {
            setActiveSideTabId(existing.id);
            return prev;
          }
          const next: SidePanelTab = {
            id: `stab-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            kind: 'files',
            title: 'Files',
          };
          setActiveSideTabId(next.id);
          return [...prev, next];
        });
      }
      refreshStatus();
    },
    [refreshStatus]
  );

  const handlePickFolder = useCallback(async () => {
    const picked = await window.antigravity.fs.pickFolder();
    if (picked) {
      await selectProject(picked);
    }
  }, [selectProject]);

  useEffect(() => {
    const init = async () => {
      const [cfg, projList, convList, autoList, isMax] = await Promise.all([
        window.antigravity.settings.getAll(),
        window.antigravity.projects.list(),
        window.antigravity.agents.list(),
        window.antigravity.automations.list(),
        window.antigravity.window.isMaximized(),
      ]);
      setSettings(cfg);
      setOverviewOpen(cfg.overviewOpenByDefault ?? true);
      setProjects(dedupeProjects(projList));
      setAutomations(autoList);
      setMaximized(isMax);
      document.documentElement.setAttribute('data-theme', cfg.theme);

      if (cfg.lastWorkspace) {
        setWorkspaceRoot(cfg.lastWorkspace);
        try {
          setFileTree(await window.antigravity.fs.getTree(cfg.lastWorkspace));
        } catch {
          // ignore
        }
        try {
          setArtifacts(await window.antigravity.artifacts.list(cfg.lastWorkspace));
        } catch {
          // ignore
        }
        if (!projList.some((p) => normPath(p.rootPath) === normPath(cfg.lastWorkspace))) {
          const p = await window.antigravity.projects.create(cfg.lastWorkspace);
          setProjects((prev) => dedupeProjects([p, ...prev]));
        }
      }

      if (convList.length > 0) {
        const cleanList = dedupeConversations(convList);
        setConversations(cleanList);
        setActiveConvId(cleanList[0].id);
        setNavHistory([cleanList[0].id]);
        setNavIdx(0);
      } else {
        const created = await window.antigravity.agents.create({
          name: 'New Conversation',
          provider: cfg.defaultProvider,
          model: cfg.defaultModel,
          executionPolicy: cfg.executionPolicy,
        });
        setConversations((prev) => upsertConversation(prev, created));
        setActiveConvId(created.id);
        setNavHistory([created.id]);
        setNavIdx(0);
      }

      await refreshStatus();
    };
    init();
    const timer = setInterval(refreshStatus, 6000);
    return () => clearInterval(timer);
  }, [refreshStatus]);

  useEffect(() => {
    const offs = [
      window.antigravity.window.onMaximizedChange(setMaximized),
      window.antigravity.fs.onFsChanged(() => refreshTree()),
      window.antigravity.agents.onUpdated((ag) => {
        setConversations((prev) => upsertConversation(prev, ag));
      }),
      window.antigravity.agents.onDeleted((id) => {
        setConversations((prev) => {
          const next = prev.filter((x) => x.id !== id);
          if (activeConvId === id) setActiveConvId(next[0]?.id || null);
          if (splitConvId === id) setSplitConvId(null);
          return next;
        });
      }),
      window.antigravity.artifacts.onCreated((art) => {
        setArtifacts((prev) => [art, ...prev.filter((a) => a.id !== art.id)]);
      }),
      window.antigravity.automations.onUpdated((rec) => {
        setAutomations((prev) => {
          const idx = prev.findIndex((x) => x.id === rec.id);
          if (idx === -1) return [rec, ...prev];
          const copy = [...prev];
          copy[idx] = rec;
          return copy;
        });
      }),
      window.antigravity.browser.onOpenUrl((evt) => {
        openSideTab({ kind: 'browser', title: 'Browser', url: evt.url });
      }),
    ];
    return () => offs.forEach((fn) => fn());
  }, [refreshTree, activeConvId, splitConvId, openSideTab]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (d.kind === 'sidebar') {
        setSidebarWidth(Math.max(200, Math.min(420, d.startSize + (e.clientX - d.startX))));
      } else if (d.kind === 'sidepanel') {
        setSidePanelWidth(Math.max(320, Math.min(900, d.startSize - (e.clientX - d.startX))));
      }
    };
    const onUp = () => {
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'p')) {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidePanelOpen((v) => !v);
      } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if (mod && e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setOverviewOpen((v) => !v);
      } else if (mod && e.key.toLowerCase() === 't') {
        e.preventDefault();
        openSideTab({ kind: 'newtab', title: 'New Tab' });
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        if (sidePanelOpen) setSidePanelMaximized((v) => !v);
      } else if (mod && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        openSideTab({ kind: 'terminal', title: 'Terminal' });
      } else if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        newConversation();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openSideTab, sidePanelOpen, workspaceRoot, settings]);

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    const next = await window.antigravity.settings.update(partial);
    setSettings(next);
    if (partial.theme) document.documentElement.setAttribute('data-theme', partial.theme);
  }, []);

  const selectConversation = (id: string) => {
    setActiveConvId(id);
    setActivePage('chat');
    setNavHistory((prev) => [...prev.slice(0, navIdx + 1), id]);
    setNavIdx((v) => v + 1);
    const target = conversations.find((c) => c.id === id);
    if (target?.workspaceRoot && normPath(target.workspaceRoot) !== normPath(workspaceRoot)) {
      selectProject(target.workspaceRoot, false);
    }
  };

  const newConversation = async (projRoot?: string) => {
    const targetRoot = projRoot !== undefined ? projRoot : workspaceRoot;
    const proj = projects.find((p) => normPath(p.rootPath) === normPath(targetRoot));
    const conv = await window.antigravity.agents.create({
      name: 'New Conversation',
      provider: settings.defaultProvider,
      model: settings.defaultModel,
      executionPolicy: proj?.executionPolicy || settings.executionPolicy,
      workspaceRoot: targetRoot,
    });
    setConversations((prev) => upsertConversation(prev, conv));
    setActiveConvId(conv.id);
    setActivePage('chat');
    setNavHistory((prev) => [...prev.slice(0, navIdx + 1), conv.id]);
    setNavIdx((v) => v + 1);
    if (targetRoot && normPath(targetRoot) !== normPath(workspaceRoot)) {
      await selectProject(targetRoot, false);
    }
  };

  const activeConv = conversations.find((c) => c.id === activeConvId) || conversations[0] || null;
  const splitConv = splitConvId ? conversations.find((c) => c.id === splitConvId) || null : null;
  const activeProject = projects.find(
    (p) => normPath(p.rootPath) === normPath(activeConv?.workspaceRoot || workspaceRoot)
  );
  const effectiveDefaultPolicy: ExecutionPolicy =
    activeProject?.executionPolicy || settings.executionPolicy;

  const sendToConversation = async (
    targetConv: AgentRecord | null,
    content: string,
    opts: {
      attachments: ChatAttachment[];
      provider: ProviderId;
      model: string;
      executionPolicy: ExecutionPolicy;
      goalMode?: boolean;
    }
  ) => {
    let conv = targetConv;
    if (!conv) {
      conv = await window.antigravity.agents.create({
        name: 'New Conversation',
        provider: opts.provider,
        model: opts.model,
        executionPolicy: opts.executionPolicy,
        workspaceRoot,
      });
      setConversations((prev) => upsertConversation(prev, conv!));
      setActiveConvId(conv.id);
    }
    await window.antigravity.agents.sendMessage(conv.id, content, {
      attachments: opts.attachments,
      provider: opts.provider,
      model: opts.model,
      executionPolicy: opts.executionPolicy,
      mode: opts.executionPolicy === 'plan-only' ? 'plan' : 'agent',
      goalMode: opts.goalMode,
    });
  };

  const exportConversationMarkdown = async (conv: AgentRecord | null) => {
    if (!conv) return;
    const lines = [
      `# ${conv.name}`,
      `- Project: \`${conv.workspaceRoot || 'None'}\``,
      `- Model: \`${conv.provider}:${conv.model}\``,
      `- Exported: ${new Date().toLocaleString()}`,
      '',
      ...conv.messages
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m) => `## ${m.role === 'user' ? 'User' : 'Assistant'}\n\n${m.content}\n`),
    ];
    await window.antigravity.fs.exportMarkdown(conv.name, lines.join('\n'));
  };

  const handlePreviewHtml = async (html: string) => {
    if (workspaceRoot) {
      const r = await window.antigravity.fs.writeFile('_preview.html', html);
      if (r.ok) {
        openSideTab({ kind: 'browser', title: 'Preview HTML', url: `${previewUrl}/_preview.html?t=${Date.now()}` });
        return;
      }
    }
    openSideTab({
      kind: 'browser',
      title: 'Preview HTML',
      url: `data:text/html;charset=utf-8,${encodeURIComponent(html)}`,
    });
  };

  const handleCloseSideTab = (id: string) => {
    setSideTabs((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (next.length === 0) {
        setSidePanelOpen(false);
        setSidePanelMaximized(false);
        setActiveSideTabId(null);
      } else if (activeSideTabId === id) {
        setActiveSideTabId(next[next.length - 1].id);
      }
      return next;
    });
  };

  const agentBusy = Boolean(
    activeConv &&
      ['working', 'planning', 'running_tools', 'waiting_approval', 'reviewing'].includes(activeConv.state)
  );

  return (
    <div className="h-screen w-screen flex flex-col bg-ide-editor text-ide-text overflow-hidden">
      <AppTopBar
        projectPath={activeConv?.workspaceRoot || workspaceRoot}
        conversationTitle={activeConv?.name || 'New Conversation'}
        sidebarOpen={sidebarOpen}
        overviewOpen={overviewOpen}
        sidePanelOpen={sidePanelOpen}
        canGoBack={navIdx > 0}
        canGoForward={navIdx < navHistory.length - 1}
        maximized={maximized}
        language={settings.language}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onToggleOverview={() => setOverviewOpen((v) => !v)}
        onToggleSidePanel={() => {
          if (!sidePanelOpen && sideTabs.length === 0) {
            openSideTab({ kind: 'newtab', title: 'New Tab' });
          } else {
            setSidePanelOpen((v) => !v);
          }
        }}
        onGoBack={() => {
          if (navIdx > 0) {
            const target = navHistory[navIdx - 1];
            setNavIdx(navIdx - 1);
            setActiveConvId(target);
            setActivePage('chat');
          }
        }}
        onGoForward={() => {
          if (navIdx < navHistory.length - 1) {
            const target = navHistory[navIdx + 1];
            setNavIdx(navIdx + 1);
            setActiveConvId(target);
            setActivePage('chat');
          }
        }}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenFolder={handlePickFolder}
        onRenameConversation={async (title) => {
          if (!activeConv) return;
          await window.antigravity.agents.rename(activeConv.id, title);
        }}
        onForkConversation={async () => {
          if (!activeConv) return;
          const forked = await window.antigravity.agents.fork(activeConv.id);
          if (forked) selectConversation(forked.id);
        }}
        onSplitRight={() => {
          if (!activeConv) return;
          setSplitConvId((prev) => (prev ? null : activeConv.id));
        }}
        onCompactConversation={async () => {
          if (activeConv) await window.antigravity.agents.compact(activeConv.id);
        }}
        onExportConversation={() => exportConversationMarkdown(activeConv)}
        onDeleteConversation={async () => {
          if (!activeConv) return;
          await window.antigravity.agents.delete(activeConv.id);
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        onNewConversation={() => newConversation()}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <AppLeftSidebar
          open={sidebarOpen}
          width={sidebarWidth}
          activePage={activePage}
          onSelectPage={setActivePage}
          projects={projects}
          activeProjectPath={workspaceRoot}
          onSelectProject={(root) => selectProject(root, false)}
          onOpenProjectFiles={(root) => selectProject(root, true)}
          onAddProjectFolder={handlePickFolder}
          onUpdateProject={async (proj) => {
            await window.antigravity.projects.update(proj);
            setProjects((prev) => prev.map((x) => (x.id === proj.id ? proj : x)));
          }}
          onDeleteProject={async (id) => {
            await window.antigravity.projects.delete(id);
            setProjects((prev) => prev.filter((x) => x.id !== id));
          }}
          conversations={conversations}
          activeConversationId={activeConv?.id || null}
          onSelectConversation={selectConversation}
          onNewConversation={newConversation}
          onPinConversation={(id) => window.antigravity.agents.togglePin(id)}
          onRenameConversation={(id, title) => window.antigravity.agents.rename(id, title)}
          onForkConversation={async (id) => {
            const forked = await window.antigravity.agents.fork(id);
            if (forked) selectConversation(forked.id);
          }}
          onSplitConversation={(id) => {
            setSplitConvId(id);
            setActivePage('chat');
          }}
          onDeleteConversation={(id) => window.antigravity.agents.delete(id)}
          ollamaOnline={ollamaOnline}
          gpu={gpu}
          onUnloadVram={async () => {
            await window.antigravity.ai.unloadVram();
            refreshStatus();
          }}
          theme={settings.theme}
          onToggleTheme={() =>
            updateSettings({ theme: settings.theme === 'light' ? 'antigravity-dark' : 'light' })
          }
          language={settings.language}
          onToggleLanguage={() =>
            updateSettings({ language: settings.language === 'vi' ? 'en' : 'vi' })
          }
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {sidebarOpen && (
          <div
            className="splitter-v"
            onMouseDown={(e) => {
              dragRef.current = { kind: 'sidebar', startX: e.clientX, startSize: sidebarWidth };
              document.body.style.cursor = 'col-resize';
            }}
          />
        )}

        {activePage === 'automations' ? (
          <AutomationsPage
            automations={automations}
            projects={projects}
            models={models}
            language={settings.language}
            defaultProvider={settings.defaultProvider}
            defaultModel={settings.defaultModel}
            onUpsert={async (rec) => {
              await window.antigravity.automations.upsert(rec);
              setAutomations(await window.antigravity.automations.list());
            }}
            onToggle={(id, enabled) => window.antigravity.automations.toggle(id, enabled)}
            onDelete={async (id) => {
              await window.antigravity.automations.delete(id);
              setAutomations(await window.antigravity.automations.list());
            }}
            onRunNow={async (id) => {
              const res = await window.antigravity.automations.runNow(id);
              if (res.ok && res.conversationId) selectConversation(res.conversationId);
            }}
            onOpenConversation={selectConversation}
          />
        ) : activePage === 'plugins' ? (
          <PluginsPage
            settings={settings}
            language={settings.language}
            onUpdateSettings={updateSettings}
            onTryPrompt={(prompt) => {
              setActivePage('chat');
              setDraftInjection(prompt);
            }}
          />
        ) : (
          <div className="flex-1 flex min-w-0 h-full overflow-hidden">
            <ChatCanvas
              conversation={activeConv}
              conversations={conversations}
              artifacts={artifacts}
              models={models}
              workspaceRoot={workspaceRoot}
              fileTree={fileTree}
              language={settings.language}
              reviewComments={reviewComments}
              onClearReviewComment={(id) => setReviewComments((p) => p.filter((c) => c.id !== id))}
              onSendMessage={(content, opts) => sendToConversation(activeConv, content, opts)}
              onEditAndResend={(msgId, nextText, opts) => {
                if (activeConv) window.antigravity.agents.editAndResend(activeConv.id, msgId, nextText, opts);
              }}
              onCompact={() => {
                if (activeConv) window.antigravity.agents.compact(activeConv.id);
              }}
              onClearMessages={() => {
                if (activeConv) window.antigravity.agents.clearMessages(activeConv.id);
              }}
              onExportMarkdown={() => exportConversationMarkdown(activeConv)}
              onPause={() => activeConv && window.antigravity.agents.pause(activeConv.id)}
              onResume={() => activeConv && window.antigravity.agents.resume(activeConv.id)}
              onStop={() => activeConv && window.antigravity.agents.stop(activeConv.id)}
              onResolveApproval={(aprId, ok) => window.antigravity.agents.resolveApproval(aprId, ok)}
              onOpenArtifact={(art) => openSideTab({ kind: 'artifact', title: art.title.slice(0, 24), artifact: art })}
              onProceedPlan={(art) =>
                activeConv &&
                window.antigravity.agents.sendMessage(
                  activeConv.id,
                  `Proceed with implementing this approved plan using real tool calls:\n\n${art.content}`,
                  { mode: 'agent', executionPolicy: 'turbo' }
                )
              }
              onOpenReview={() => openSideTab({ kind: 'review', title: 'Review' })}
              onOpenFiles={() => openSideTab({ kind: 'files', title: 'Files' })}
              onOpenTerminal={(cmd) => openSideTab({ kind: 'terminal', title: 'Terminal', terminalCmd: cmd })}
              onOpenBrowser={(url) =>
                openSideTab({ kind: 'browser', title: 'Browser', url: url || settings.browserHomeUrl || previewUrl })
              }
              onOpenAutomations={() => setActivePage('automations')}
              onOpenPlugins={() => setActivePage('plugins')}
              onPickFolder={handlePickFolder}
              onForkAt={async (msgIdx) => {
                if (!activeConv) return;
                const forked = await window.antigravity.agents.fork(activeConv.id, msgIdx);
                if (forked) selectConversation(forked.id);
              }}
              onOpenCodeSnippet={(code, lang) =>
                openSideTab({ kind: 'code', title: `snippet.${EXT_FOR_LANG[lang] || lang}`, codeContent: code, codeLang: lang })
              }
              onSaveCodeToFile={(code, lang) =>
                setSaveSnippetModal({ code, filename: `snippet.${EXT_FOR_LANG[lang] || 'txt'}` })
              }
              onPreviewHtmlSnippet={handlePreviewHtml}
              defaultProvider={settings.defaultProvider}
              defaultModel={settings.defaultModel}
              defaultPolicy={effectiveDefaultPolicy}
              draftInjection={draftInjection}
              onClearDraftInjection={() => setDraftInjection(null)}
              compact={Boolean(splitConv || sidePanelOpen)}
              overviewSlot={
                !splitConv ? (
                  <OverviewCard
                    open={overviewOpen}
                    layout={settings.interfaceLayout}
                    language={settings.language}
                    additions={gitCounts.add}
                    deletions={gitCounts.del}
                    artifacts={artifacts.filter((a) => !activeConv || !a.agentId || a.agentId === activeConv.id)}
                    subagents={activeConv?.subagents || []}
                    modifiedFiles={Array.from(new Set((activeConv?.diffs || []).map((d) => d.filePath)))}
                    onOpenReview={() => openSideTab({ kind: 'review', title: 'Review' })}
                    onOpenFiles={() => openSideTab({ kind: 'files', title: 'Files' })}
                    onOpenTerminal={() => openSideTab({ kind: 'terminal', title: 'Terminal' })}
                    onOpenBrowser={() => openSideTab({ kind: 'browser', title: 'Browser', url: settings.browserHomeUrl || previewUrl })}
                    onOpenPlugins={() => setActivePage('plugins')}
                    onOpenArtifact={(art) => openSideTab({ kind: 'artifact', title: art.title.slice(0, 24), artifact: art })}
                    onOpenFile={(fp) => openSideTab({ kind: 'files', title: fp.split(/[\\/]/).pop() || 'File', filePath: fp })}
                  />
                ) : undefined
              }
            />

            {splitConv && (
              <div className="w-1/2 border-l border-ide-border h-full flex flex-col min-w-0">
                <div className="h-8 px-3 bg-ide-bg border-b border-ide-border flex items-center justify-between text-[11.5px]">
                  <span className="truncate font-medium">{splitConv.name}</span>
                  <button onClick={() => setSplitConvId(null)} className="text-ide-muted hover:text-ide-text">
                    ✕
                  </button>
                </div>
                <div className="flex-1 min-h-0">
                  <ChatCanvas
                    conversation={splitConv}
                    conversations={conversations}
                    artifacts={artifacts}
                    models={models}
                    workspaceRoot={workspaceRoot}
                    fileTree={fileTree}
                    language={settings.language}
                    reviewComments={[]}
                    onClearReviewComment={() => {}}
                    onSendMessage={(content, opts) => sendToConversation(splitConv, content, opts)}
                    onEditAndResend={(msgId, nextText, opts) =>
                      window.antigravity.agents.editAndResend(splitConv.id, msgId, nextText, opts)
                    }
                    onCompact={() => window.antigravity.agents.compact(splitConv.id)}
                    onClearMessages={() => window.antigravity.agents.clearMessages(splitConv.id)}
                    onExportMarkdown={() => exportConversationMarkdown(splitConv)}
                    onPause={() => window.antigravity.agents.pause(splitConv.id)}
                    onResume={() => window.antigravity.agents.resume(splitConv.id)}
                    onStop={() => window.antigravity.agents.stop(splitConv.id)}
                    onResolveApproval={(aprId, ok) => window.antigravity.agents.resolveApproval(aprId, ok)}
                    onOpenArtifact={(art) => openSideTab({ kind: 'artifact', title: art.title.slice(0, 24), artifact: art })}
                    onProceedPlan={() => {}}
                    onOpenReview={() => openSideTab({ kind: 'review', title: 'Review' })}
                    onOpenFiles={() => openSideTab({ kind: 'files', title: 'Files' })}
                    onOpenTerminal={(cmd) => openSideTab({ kind: 'terminal', title: 'Terminal', terminalCmd: cmd })}
                    onOpenBrowser={(url) =>
                      openSideTab({ kind: 'browser', title: 'Browser', url: url || settings.browserHomeUrl || previewUrl })
                    }
                    onOpenAutomations={() => setActivePage('automations')}
                    onOpenPlugins={() => setActivePage('plugins')}
                    onPickFolder={handlePickFolder}
                    onForkAt={() => {}}
                    onOpenCodeSnippet={(code, lang) =>
                      openSideTab({ kind: 'code', title: `snippet.${EXT_FOR_LANG[lang] || lang}`, codeContent: code, codeLang: lang })
                    }
                    onSaveCodeToFile={(code, lang) =>
                      setSaveSnippetModal({ code, filename: `snippet.${EXT_FOR_LANG[lang] || 'txt'}` })
                    }
                    onPreviewHtmlSnippet={handlePreviewHtml}
                    defaultProvider={settings.defaultProvider}
                    defaultModel={settings.defaultModel}
                    defaultPolicy={settings.executionPolicy}
                    onClearDraftInjection={() => {}}
                    compact
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {sidePanelOpen && !sidePanelMaximized && (
          <div
            className="splitter-v"
            onMouseDown={(e) => {
              dragRef.current = { kind: 'sidepanel', startX: e.clientX, startSize: sidePanelWidth };
              document.body.style.cursor = 'col-resize';
            }}
          />
        )}

        <SidePanel
          open={sidePanelOpen}
          maximized={sidePanelMaximized}
          width={sidePanelWidth}
          tabs={sideTabs}
          activeTabId={activeSideTabId}
          artifacts={artifacts}
          fileTree={fileTree}
          workspaceRoot={workspaceRoot}
          settings={settings}
          language={settings.language}
          previewUrl={previewUrl}
          agentBusy={agentBusy}
          onSelectTab={setActiveSideTabId}
          onCloseTab={handleCloseSideTab}
          onNewTab={() => openSideTab({ kind: 'newtab', title: 'New Tab' })}
          onToggleMaximize={() => setSidePanelMaximized((v) => !v)}
          onReplaceTab={(tabId, next) =>
            setSideTabs((prev) => prev.map((t) => (t.id === tabId ? { ...next, id: tabId } : t)))
          }
          onAddLineComment={(cmt) => setReviewComments((prev) => [...prev, cmt])}
          onArtifactCreated={(art) => setArtifacts((prev) => [art, ...prev.filter((x) => x.id !== art.id)])}
          onProceedPlan={(art) =>
            activeConv &&
            window.antigravity.agents.sendMessage(
              activeConv.id,
              `Proceed with implementing this approved plan:\n\n${art.content}`,
              { mode: 'agent', executionPolicy: 'turbo' }
            )
          }
          onQuoteToChat={(text) => setDraftInjection(text)}
          onQuickPrompt={(promptText) =>
            sendToConversation(activeConv, promptText, {
              attachments: [],
              provider: activeConv?.provider || settings.defaultProvider,
              model: activeConv?.model || settings.defaultModel,
              executionPolicy: activeConv?.executionPolicy || effectiveDefaultPolicy,
            })
          }
          onPickFolder={handlePickFolder}
          onRefreshTree={refreshTree}
        />
      </div>

      {/* Inline Save Code Snippet to Project Modal */}
      {saveSnippetModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setSaveSnippetModal(null)}
        >
          <div
            className="anim-pop w-full max-w-md bg-ide-panel border border-ide-border rounded-2xl shadow-2xl p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-[13.5px] font-semibold text-ide-text">
              {settings.language === 'vi' ? 'Lưu đoạn mã vào dự án' : 'Save Code Block to Project'}
            </div>
            <input
              autoFocus
              value={saveSnippetModal.filename}
              onChange={(e) => setSaveSnippetModal((p) => (p ? { ...p, filename: e.target.value } : null))}
              onKeyDown={async (e) => {
                if (e.key === 'Enter' && saveSnippetModal.filename.trim()) {
                  const fp = saveSnippetModal.filename.trim();
                  const r = await window.antigravity.fs.writeFile(fp, saveSnippetModal.code);
                  setSaveSnippetModal(null);
                  if (r.ok) {
                    await refreshTree();
                    openSideTab({ kind: 'files', title: 'Files', filePath: fp });
                  }
                } else if (e.key === 'Escape') {
                  setSaveSnippetModal(null);
                }
              }}
              placeholder="src/example.ts"
              className="w-full h-9 px-3 rounded-xl bg-ide-bg border border-ide-border text-[13px] text-ide-text outline-none focus:border-ide-muted"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setSaveSnippetModal(null)}
                className="px-3 h-8 rounded-xl bg-ide-bg border border-ide-border text-[12px]"
              >
                {settings.language === 'vi' ? 'Hủy' : 'Cancel'}
              </button>
              <button
                onClick={async () => {
                  const fp = saveSnippetModal.filename.trim();
                  if (!fp) return;
                  const r = await window.antigravity.fs.writeFile(fp, saveSnippetModal.code);
                  setSaveSnippetModal(null);
                  if (r.ok) {
                    await refreshTree();
                    openSideTab({ kind: 'files', title: 'Files', filePath: fp });
                  }
                }}
                className="px-4 h-8 rounded-xl btn-primary font-semibold text-[12px]"
              >
                {settings.language === 'vi' ? 'Lưu tệp' : 'Save File'}
              </button>
            </div>
          </div>
        </div>
      )}

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        conversations={conversations}
        projects={projects}
        fileTree={fileTree}
        language={settings.language}
        onSelectConversation={selectConversation}
        onSelectProject={selectProject}
        onOpenFile={(fp) => openSideTab({ kind: 'files', title: fp.split(/[\\/]/).pop() || 'File', filePath: fp })}
        actions={{
          newConversation: () => newConversation(),
          openFolder: handlePickFolder,
          openReview: () => openSideTab({ kind: 'review', title: 'Review' }),
          openTerminal: () => openSideTab({ kind: 'terminal', title: 'Terminal' }),
          openBrowser: () => openSideTab({ kind: 'browser', title: 'Browser', url: settings.browserHomeUrl || previewUrl }),
          openAutomations: () => setActivePage('automations'),
          openPlugins: () => setActivePage('plugins'),
          openSettings: () => setSettingsOpen(true),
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
