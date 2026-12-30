import React, { useState, useEffect } from 'react';
import {
  Plus,
  X,
  Maximize2,
  Minimize2,
  Search,
  FileDiff,
  FolderOpen,
  Terminal,
  Globe,
  FileText,
  BookOpen,
  Camera,
  ChevronRight,
  ChevronDown,
  Save,
  Eye,
  Loader2,
  Sparkles,
} from 'lucide-react';
import Editor from '@monaco-editor/react';
import {
  AppSettings,
  ArtifactRecord,
  DiffLineComment,
  FileNode,
  LangCode,
} from '@shared/types';
import { IntegratedBrowser } from '../browser/IntegratedBrowser';
import { ReviewPane } from './ReviewPane';
import { BottomPanel } from '../terminal/BottomPanel';
import { basename } from '../../stores/ideStore';

export type SidePanelTabKind = 'newtab' | 'review' | 'files' | 'terminal' | 'browser' | 'artifact' | 'code';

export interface SidePanelTab {
  id: string;
  kind: SidePanelTabKind;
  title: string;
  artifact?: ArtifactRecord;
  filePath?: string;
  codeContent?: string;
  codeLang?: string;
  url?: string;
}

interface SidePanelProps {
  open: boolean;
  maximized: boolean;
  width: number;
  tabs: SidePanelTab[];
  activeTabId: string | null;
  artifacts: ArtifactRecord[];
  fileTree: FileNode[];
  workspaceRoot: string;
  settings: AppSettings;
  language: LangCode;
  previewUrl: string;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: () => void;
  onToggleMaximize: () => void;
  onReplaceTab: (tabId: string, next: Omit<SidePanelTab, 'id'>) => void;
  onAddLineComment: (cmt: DiffLineComment) => void;
  onArtifactCreated: (art: ArtifactRecord) => void;
  onProceedPlan: (art: ArtifactRecord) => void;
  onQuoteToChat: (text: string) => void;
  onPickFolder: () => void;
}

export const SidePanel: React.FC<SidePanelProps> = ({
  open,
  maximized,
  width,
  tabs,
  activeTabId,
  artifacts,
  fileTree,
  workspaceRoot,
  settings,
  language,
  previewUrl,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onToggleMaximize,
  onReplaceTab,
  onAddLineComment,
  onArtifactCreated,
  onProceedPlan,
  onQuoteToChat,
  onPickFolder,
}) => {
  const [newTabQuery, setNewTabQuery] = useState('');
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [openFile, setOpenFile] = useState<{
    path: string;
    name: string;
    kind: 'text' | 'doc' | 'image' | 'binary';
    content: string;
    language: string;
    dataUrl?: string;
    dirty: boolean;
  } | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrText, setOcrText] = useState('');

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0] || null;

  useEffect(() => {
    if (activeTab?.kind === 'files' && activeTab.filePath && openFile?.path !== activeTab.filePath) {
      loadFile(activeTab.filePath);
    }
  }, [activeTab?.id, activeTab?.filePath]);

  const loadFile = async (fp: string) => {
    setOcrText('');
    const res = await window.antigravity.fs.readFile(fp);
    if (res.ok) {
      setOpenFile({
        path: res.path,
        name: res.name,
        kind: res.kind,
        content: res.content,
        language: res.language,
        dataUrl: res.dataUrl,
        dirty: false,
      });
    }
  };

  if (!open) return null;

  const monacoTheme =
    settings.theme === 'light'
      ? 'vs'
      : settings.theme === 'oled-black'
      ? 'oled-black'
      : 'antigravity-dark';

  const renderTree = (nodes: FileNode[], depth = 0) =>
    nodes.map((n) => {
      const exp = expandedDirs.has(n.path);
      return (
        <div key={n.path}>
          <button
            onClick={() => {
              if (n.isDirectory) {
                setExpandedDirs((prev) => {
                  const next = new Set(prev);
                  if (next.has(n.path)) next.delete(n.path);
                  else next.add(n.path);
                  return next;
                });
              } else {
                loadFile(n.path);
              }
            }}
            className="w-full h-6 pr-2 flex items-center gap-1.5 text-[12px] hover:bg-ide-hover text-left rounded"
            style={{ paddingLeft: `${depth * 12 + 8}px` }}
          >
            {n.isDirectory ? (
              exp ? <ChevronDown className="w-3 h-3 text-ide-muted" /> : <ChevronRight className="w-3 h-3 text-ide-muted" />
            ) : (
              <span className="w-3" />
            )}
            {n.isDirectory ? (
              <FolderOpen className="w-3.5 h-3.5 text-ide-accent shrink-0" />
            ) : (
              <FileText className="w-3.5 h-3.5 text-ide-muted shrink-0" />
            )}
            <span className="truncate">{n.name}</span>
          </button>
          {n.isDirectory && exp && n.children && renderTree(n.children, depth + 1)}
        </div>
      );
    });

  const handleNewTabSubmit = () => {
    if (!activeTab || !newTabQuery.trim()) return;
    const q = newTabQuery.trim();
    setNewTabQuery('');
    if (q.startsWith('http://') || q.startsWith('https://') || q.includes('localhost')) {
      onReplaceTab(activeTab.id, { kind: 'browser', title: q.replace(/^https?:\/\//, '').slice(0, 24), url: q.startsWith('http') ? q : `http://${q}` });
      return;
    }
    onReplaceTab(activeTab.id, { kind: 'files', title: 'Files' });
  };

  return (
    <aside
      style={maximized ? undefined : { width }}
      className={`${
        maximized ? 'fixed inset-0 top-10 z-40' : 'h-full shrink-0 border-l border-ide-border'
      } bg-ide-editor flex flex-col overflow-hidden`}
    >
      {/* Tab Bar — exact match to ref_newtab.png */}
      <div className="h-10 bg-ide-bg border-b border-ide-border flex items-center justify-between px-2 shrink-0 gap-1">
        <div className="flex items-center gap-1 min-w-0 overflow-x-auto flex-1">
          {tabs.map((tab) => {
            const active = tab.id === activeTab?.id;
            return (
              <div
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`group h-7 px-2.5 rounded-lg flex items-center gap-1.5 text-[12px] cursor-pointer shrink-0 max-w-[170px] ${
                  active ? 'bg-ide-panel text-ide-text border border-ide-border' : 'text-ide-muted hover:bg-ide-hover hover:text-ide-text'
                }`}
              >
                <span className="truncate">{tab.title}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-ide-active"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
          <button
            onClick={onNewTab}
            className="w-7 h-7 rounded-lg hover:bg-ide-hover flex items-center justify-center text-ide-muted hover:text-ide-text shrink-0"
            title="New Tab (Ctrl+T)"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={onToggleMaximize}
            className="p-1.5 rounded-md hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            title="Maximize / Restore Pane (Ctrl+Shift+M)"
          >
            {maximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {!activeTab || activeTab.kind === 'newtab' ? (
          <div className="h-full w-full p-8 max-w-xl mx-auto flex flex-col gap-5 overflow-y-auto">
            <div className="flex items-center gap-2.5 h-10 px-3.5 rounded-xl bg-ide-panel border border-ide-accent/60">
              <Search className="w-4 h-4 text-ide-muted shrink-0" />
              <input
                autoFocus
                value={newTabQuery}
                onChange={(e) => setNewTabQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleNewTabSubmit()}
                placeholder={language === 'vi' ? 'Tìm kiếm hoặc nhập URL...' : 'Search or enter a URL'}
                className="flex-1 bg-transparent text-[13px] text-ide-text outline-none placeholder:text-ide-muted selectable"
              />
            </div>

            <div className="space-y-1">
              {[
                { icon: <FileDiff className="w-4 h-4 text-ide-muted" />, label: 'Review', kind: 'review' as const },
                { icon: <FileText className="w-4 h-4 text-ide-muted" />, label: 'Open File', kind: 'files' as const },
                { icon: <Terminal className="w-4 h-4 text-ide-muted" />, label: 'Terminal', kind: 'terminal' as const },
                { icon: <Globe className="w-4 h-4 text-ide-muted" />, label: 'Browser', kind: 'browser' as const },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() =>
                    activeTab &&
                    onReplaceTab(activeTab.id, {
                      kind: item.kind,
                      title: item.label,
                      url: item.kind === 'browser' ? settings.browserHomeUrl || previewUrl : undefined,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg hover:bg-ide-hover flex items-center gap-3 text-[13px] text-ide-text"
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            {artifacts.length > 0 && (
              <div className="space-y-1 pt-2 border-t border-ide-border">
                <div className="px-2 pb-1 text-[11.5px] font-medium text-ide-muted">
                  Artifacts <span className="opacity-70">{artifacts.length}</span>
                </div>
                {artifacts.slice(0, 6).map((art) => (
                  <button
                    key={art.id}
                    onClick={() =>
                      activeTab &&
                      onReplaceTab(activeTab.id, {
                        kind: 'artifact',
                        title: art.title.slice(0, 26),
                        artifact: art,
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg hover:bg-ide-hover flex items-center gap-2.5 text-[12.5px] text-ide-text/90"
                  >
                    {art.type === 'screenshot' ? (
                      <Camera className="w-3.5 h-3.5 text-ide-muted shrink-0" />
                    ) : art.type === 'summary' ? (
                      <BookOpen className="w-3.5 h-3.5 text-ide-muted shrink-0" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-ide-muted shrink-0" />
                    )}
                    <span className="truncate">{art.title}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : activeTab.kind === 'review' ? (
          <ReviewPane language={language} onAddLineComment={onAddLineComment} />
        ) : activeTab.kind === 'browser' ? (
          <IntegratedBrowser
            homeUrl={activeTab.url || settings.browserHomeUrl || previewUrl}
            language={language}
            onArtifactCreated={onArtifactCreated}
            onSendInspectionToAgent={onQuoteToChat}
          />
        ) : activeTab.kind === 'terminal' ? (
          <BottomPanel
            open
            height={1000}
            activeTab="terminal"
            onSelectTab={() => {}}
            language={language}
            workspaceRoot={workspaceRoot}
            defaultShell={settings.terminalShell}
            problems={[]}
            outputLines={[]}
            agentLogs={[]}
            onClearOutput={() => {}}
            onOpenFileAt={loadFile}
            onOpenBrowserUrl={(url) =>
              onReplaceTab(activeTab.id, { kind: 'browser', title: 'Browser', url })
            }
          />
        ) : activeTab.kind === 'artifact' && activeTab.artifact ? (
          <div className="h-full flex flex-col overflow-hidden selectable">
            <div className="px-4 py-2.5 border-b border-ide-border bg-ide-sidebar flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[13px] font-semibold truncate">{activeTab.artifact.title}</div>
                <div className="text-[11px] text-ide-muted truncate">{activeTab.artifact.summary}</div>
              </div>
              {activeTab.artifact.type === 'plan' && (
                <button
                  onClick={() => onProceedPlan(activeTab.artifact!)}
                  className="px-3 py-1 rounded-lg bg-ide-accent text-black text-[12px] font-semibold shrink-0"
                >
                  Proceed
                </button>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {activeTab.artifact.imageDataUrl && (
                <img
                  src={activeTab.artifact.imageDataUrl}
                  alt={activeTab.artifact.title}
                  className="max-w-full rounded-xl border border-ide-border mb-4"
                />
              )}
              <pre className="whitespace-pre-wrap text-[12.5px] font-mono leading-relaxed text-ide-text">
                {activeTab.artifact.content}
              </pre>
            </div>
          </div>
        ) : activeTab.kind === 'code' ? (
          <Editor
            height="100%"
            language={activeTab.codeLang || 'javascript'}
            theme={monacoTheme}
            value={activeTab.codeContent || ''}
            options={{
              readOnly: true,
              fontSize: settings.fontSize,
              minimap: { enabled: false },
              automaticLayout: true,
              scrollBeyondLastLine: false,
            }}
          />
        ) : (
          /* Files + Offline Monaco / PDF / Doc / Image viewer */
          <div className="h-full flex overflow-hidden">
            <div className="w-52 border-r border-ide-border bg-ide-sidebar flex flex-col shrink-0">
              <div className="h-9 px-2.5 border-b border-ide-border flex items-center justify-between text-[11px] text-ide-muted">
                <span className="truncate font-semibold uppercase">{basename(workspaceRoot) || 'Files'}</span>
                <button onClick={onPickFolder} className="p-1 hover:text-ide-text" title="Open folder">
                  <FolderOpen className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto py-1">{renderTree(fileTree)}</div>
            </div>

            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
              {!openFile ? (
                <div className="h-full flex items-center justify-center text-ide-muted text-[12px]">
                  {language === 'vi' ? 'Chọn một tệp bên trái để xem/sửa' : 'Select a file to view or edit'}
                </div>
              ) : (
                <>
                  <div className="h-9 px-3 border-b border-ide-border bg-ide-sidebar flex items-center justify-between text-[12px]">
                    <span className="truncate font-medium">
                      {openFile.name} {openFile.dirty && '•'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {openFile.kind === 'image' && (
                        <button
                          disabled={ocrLoading}
                          onClick={async () => {
                            setOcrLoading(true);
                            const r = await window.antigravity.fs.analyzeImageOcr(openFile.path);
                            setOcrLoading(false);
                            setOcrText(r.ok ? r.text || '' : r.error || 'Error');
                          }}
                          className="px-2 py-0.5 rounded bg-ide-panel border border-ide-border text-[11px] flex items-center gap-1 text-ide-accent"
                        >
                          {ocrLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Eye className="w-3 h-3" />}
                          Vision OCR
                        </button>
                      )}
                      {openFile.kind === 'doc' && (
                        <button
                          onClick={() => onQuoteToChat(`Analyze "${openFile.name}":\n\n${openFile.content.slice(0, 5000)}`)}
                          className="px-2 py-0.5 rounded bg-ide-accent text-black text-[11px] font-medium flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3" /> Quote
                        </button>
                      )}
                      {openFile.kind === 'text' && (
                        <button
                          onClick={async () => {
                            await window.antigravity.fs.writeFile(openFile.path, openFile.content);
                            setOpenFile((prev) => (prev ? { ...prev, dirty: false } : prev));
                          }}
                          className="p-1 rounded hover:bg-ide-hover text-ide-accent"
                          title="Save"
                        >
                          <Save className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {openFile.kind === 'image' && openFile.dataUrl ? (
                    <div className="flex-1 overflow-y-auto p-4 flex flex-col items-center gap-3 selectable">
                      <img src={openFile.dataUrl} alt={openFile.name} className="max-w-full max-h-[60vh] rounded-lg border border-ide-border" />
                      {ocrText && (
                        <div className="w-full p-3 rounded-xl bg-ide-panel border border-ide-border text-[12px] font-mono whitespace-pre-wrap">
                          {ocrText}
                        </div>
                      )}
                    </div>
                  ) : openFile.kind === 'doc' ? (
                    <div className="flex-1 overflow-y-auto p-4 selectable">
                      <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-ide-text">
                        {openFile.content}
                      </pre>
                    </div>
                  ) : (
                    <Editor
                      height="100%"
                      language={openFile.language}
                      theme={monacoTheme}
                      value={openFile.content}
                      onChange={(val) => setOpenFile((p) => (p ? { ...p, content: val ?? '', dirty: true } : p))}
                      options={{
                        fontSize: settings.fontSize,
                        minimap: { enabled: settings.minimap },
                        automaticLayout: true,
                        scrollBeyondLastLine: false,
                      }}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
