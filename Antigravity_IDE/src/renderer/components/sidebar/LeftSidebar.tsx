import React, { useState, useEffect, useCallback } from 'react';
import {
  Files,
  Search,
  GitBranch,
  Play,
  Blocks,
  Bot,
  FolderOpen,
  FolderPlus,
  FilePlus,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  FileText,
  Folder,
  Trash2,
  Edit3,
  ExternalLink,
  Copy,
  Image as ImageIcon,
  Loader2,
  Check,
  Upload,
} from 'lucide-react';
import {
  AppSettings,
  FileNode,
  GitStatusResult,
  LangCode,
  SearchMatch,
  SkillItem,
} from '@shared/types';
import { SidebarView, basename } from '../../stores/ideStore';

interface LeftSidebarProps {
  activeView: SidebarView;
  onSelectView: (v: SidebarView) => void;
  workspaceRoot: string;
  tree: FileNode[];
  onRefreshTree: () => void;
  onPickFolder: () => void;
  onOpenFile: (path: string) => void;
  onRunCommandInTerminal: (cmd: string) => void;
  onOpenBrowserUrl: (url: string) => void;
  onOpenAgentManagerTab: () => void;
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  language: LangCode;
  agentCountRunning: number;
  width: number;
  open: boolean;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeView,
  onSelectView,
  workspaceRoot,
  tree,
  onRefreshTree,
  onPickFolder,
  onOpenFile,
  onRunCommandInTerminal,
  onOpenBrowserUrl,
  onOpenAgentManagerTab,
  settings,
  onUpdateSettings,
  language,
  agentCountRunning,
  width,
  open,
}) => {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; node: FileNode } | null>(null);
  const [inlinePrompt, setInlinePrompt] = useState<{ kind: 'file' | 'dir' | 'rename'; baseDir: string; oldPath?: string; initial?: string } | null>(null);
  const [inlineValue, setInlineValue] = useState('');
  const [draggedPath, setDraggedPath] = useState<string | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [isRegex, setIsRegex] = useState(false);
  const [searchMatches, setSearchMatches] = useState<SearchMatch[]>([]);
  const [searchMsg, setSearchMsg] = useState('');

  // Git state
  const [gitStatus, setGitStatus] = useState<GitStatusResult | null>(null);
  const [commitMsg, setCommitMsg] = useState('');
  const [gitDiff, setGitDiff] = useState('');
  const [gitBusy, setGitBusy] = useState(false);
  const [gitNotice, setGitNotice] = useState('');

  // Run scripts
  const [scripts, setScripts] = useState<Array<{ name: string; command: string; source: string }>>([]);

  // Image Forge (DreamShaper 8)
  const [imgPrompt, setImgPrompt] = useState('');
  const [imgGenerating, setImgGenerating] = useState(false);
  const [imgResult, setImgResult] = useState<{ dataUrl?: string; outputPath?: string; error?: string; durationMs?: number } | null>(null);
  const [continueStatus, setContinueStatus] = useState('');

  useEffect(() => {
    const close = () => setCtxMenu(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const refreshGit = useCallback(async () => {
    if (!workspaceRoot) return;
    const st = await window.antigravity.git.status();
    setGitStatus(st);
  }, [workspaceRoot]);

  const refreshScripts = useCallback(async () => {
    if (!workspaceRoot) return;
    const list = await window.antigravity.fs.detectScripts();
    setScripts(list);
  }, [workspaceRoot]);

  useEffect(() => {
    if (activeView === 'git') refreshGit();
    if (activeView === 'run') refreshScripts();
  }, [activeView, refreshGit, refreshScripts]);

  const toggleDir = (p: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  const submitInline = async () => {
    if (!inlinePrompt || !inlineValue.trim()) {
      setInlinePrompt(null);
      return;
    }
    const name = inlineValue.trim();
    if (inlinePrompt.kind === 'file') {
      const target = `${inlinePrompt.baseDir}\\${name}`;
      await window.antigravity.fs.createFile(target, '');
      onRefreshTree();
      onOpenFile(target);
    } else if (inlinePrompt.kind === 'dir') {
      await window.antigravity.fs.createDir(`${inlinePrompt.baseDir}\\${name}`);
      onRefreshTree();
    } else if (inlinePrompt.kind === 'rename' && inlinePrompt.oldPath) {
      const parent = inlinePrompt.oldPath.replace(/[\\/][^\\/]+$/, '');
      await window.antigravity.fs.rename(inlinePrompt.oldPath, `${parent}\\${name}`);
      onRefreshTree();
    }
    setInlinePrompt(null);
    setInlineValue('');
  };

  const renderNode = (node: FileNode, depth = 0) => {
    const isExp = expanded.has(node.path);
    return (
      <div key={node.path}>
        <div
          draggable
          onDragStart={() => setDraggedPath(node.path)}
          onDragOver={(e) => {
            if (node.isDirectory) e.preventDefault();
          }}
          onDrop={async (e) => {
            e.preventDefault();
            if (!draggedPath || draggedPath === node.path || !node.isDirectory) return;
            await window.antigravity.fs.move(draggedPath, node.path);
            setDraggedPath(null);
            onRefreshTree();
          }}
          onClick={() => {
            if (node.isDirectory) toggleDir(node.path);
            else onOpenFile(node.path);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            setCtxMenu({ x: e.clientX, y: e.clientY, node });
          }}
          className="h-[24px] pr-2 flex items-center gap-1.5 text-[12px] text-ide-text/90 hover:bg-ide-hover cursor-pointer rounded-sm"
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          title={node.relativePath}
        >
          {node.isDirectory ? (
            <>
              {isExp ? <ChevronDown className="w-3.5 h-3.5 text-ide-muted shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-ide-muted shrink-0" />}
              <Folder className="w-3.5 h-3.5 text-ide-accent/90 shrink-0" />
            </>
          ) : (
            <>
              <span className="w-3.5 shrink-0" />
              <FileText className="w-3.5 h-3.5 text-ide-muted shrink-0" />
            </>
          )}
          <span className="truncate">{node.name}</span>
        </div>
        {node.isDirectory && isExp && node.children?.map((ch) => renderNode(ch, depth + 1))}
      </div>
    );
  };

  const runSearch = async () => {
    if (!searchQuery.trim()) return;
    const res = await window.antigravity.fs.search(searchQuery, { isRegex });
    setSearchMatches(res);
    setSearchMsg(`${res.length} ${language === 'vi' ? 'kết quả' : 'matches'}`);
  };

  const runReplaceAll = async () => {
    if (!searchQuery.trim()) return;
    const res = await window.antigravity.fs.replaceAll(searchQuery, replaceQuery, { isRegex });
    setSearchMsg(
      language === 'vi'
        ? `Đã thay ${res.replacements} vị trí trong ${res.filesChanged} tệp`
        : `Replaced ${res.replacements} occurrences in ${res.filesChanged} files`
    );
    onRefreshTree();
    runSearch();
  };

  const toggleSkill = (id: string) => {
    const next: SkillItem[] = settings.skills.map((s) => (s.id === id ? { ...s, enabled: !s.enabled } : s));
    onUpdateSettings({ skills: next });
  };

  const generateOfflineImage = async () => {
    if (!imgPrompt.trim()) return;
    setImgGenerating(true);
    setImgResult(null);
    const res = await window.antigravity.ai.generateImage({
      prompt: imgPrompt.trim(),
      width: 512,
      height: 512,
      steps: 20,
    });
    setImgGenerating(false);
    setImgResult(res);
  };

  const activityItems: Array<{ id: SidebarView; icon: React.ReactNode; title: string }> = [
    { id: 'explorer', icon: <Files className="w-[18px] h-[18px]" />, title: language === 'vi' ? 'Explorer' : 'Explorer' },
    { id: 'search', icon: <Search className="w-[18px] h-[18px]" />, title: language === 'vi' ? 'Tìm kiếm' : 'Search' },
    { id: 'git', icon: <GitBranch className="w-[18px] h-[18px]" />, title: 'Source Control (Git)' },
    { id: 'run', icon: <Play className="w-[18px] h-[18px]" />, title: language === 'vi' ? 'Chạy & Gỡ lỗi' : 'Run & Debug' },
    { id: 'extensions', icon: <Blocks className="w-[18px] h-[18px]" />, title: language === 'vi' ? 'Kỹ năng & Xưởng ảnh' : 'Extensions, Skills & Image Studio' },
    { id: 'agents', icon: <Bot className="w-[18px] h-[18px]" />, title: language === 'vi' ? 'Quản lý Multi-Agent' : 'Agent Manager' },
  ];

  return (
    <div className="flex h-full shrink-0 border-r border-ide-border bg-ide-sidebar">
      {/* Slim Activity Bar */}
      <div className="w-11 bg-ide-bg border-r border-ide-border flex flex-col items-center py-2 gap-1 shrink-0">
        {activityItems.map((it) => {
          const active = activeView === it.id && open;
          return (
            <button
              key={it.id}
              onClick={() => {
                if (it.id === 'agents') {
                  onOpenAgentManagerTab();
                  onSelectView('agents');
                } else {
                  onSelectView(it.id);
                }
              }}
              className={`relative w-8 h-8 rounded flex items-center justify-center transition-colors ${
                active ? 'text-ide-accent bg-ide-panel' : 'text-ide-muted hover:text-ide-text hover:bg-ide-hover'
              }`}
              title={it.title}
            >
              {active && <span className="absolute -left-1.5 top-1.5 bottom-1.5 w-0.5 bg-ide-accent rounded-r" />}
              {it.icon}
              {it.id === 'agents' && agentCountRunning > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-ide-accent text-black text-[9px] font-bold flex items-center justify-center">
                  {agentCountRunning}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Collapsible Drawer Content */}
      {open && (
        <div style={{ width }} className="h-full flex flex-col bg-ide-sidebar overflow-hidden">
          {activeView === 'explorer' && (
            <>
              <div className="h-9 px-3 border-b border-ide-border flex items-center justify-between shrink-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ide-muted truncate">
                  {basename(workspaceRoot) || 'Explorer'}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    onClick={onPickFolder}
                    className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
                    title={language === 'vi' ? 'Mở thư mục dự án' : 'Open Folder'}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setInlinePrompt({ kind: 'file', baseDir: workspaceRoot });
                      setInlineValue('');
                    }}
                    className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
                    title={language === 'vi' ? 'Tạo tệp' : 'New File'}
                  >
                    <FilePlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      setInlinePrompt({ kind: 'dir', baseDir: workspaceRoot });
                      setInlineValue('');
                    }}
                    className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
                    title={language === 'vi' ? 'Tạo thư mục' : 'New Folder'}
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={onRefreshTree}
                    className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
                    title={language === 'vi' ? 'Làm mới' : 'Refresh'}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {inlinePrompt && (
                <div className="p-2 border-b border-ide-border bg-ide-panel">
                  <input
                    autoFocus
                    value={inlineValue}
                    onChange={(e) => setInlineValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitInline();
                      if (e.key === 'Escape') setInlinePrompt(null);
                    }}
                    onBlur={submitInline}
                    placeholder={
                      inlinePrompt.kind === 'dir'
                        ? 'folder-name'
                        : inlinePrompt.kind === 'rename'
                        ? 'new-name'
                        : 'filename.ts'
                    }
                    className="w-full h-6 px-2 rounded bg-ide-bg border border-ide-accent text-[12px] text-ide-text outline-none selectable"
                  />
                </div>
              )}

              <div className="flex-1 overflow-y-auto py-1">
                {tree.length === 0 ? (
                  <div className="p-4 text-[12px] text-ide-muted text-center">
                    {language === 'vi'
                      ? 'Thư mục trống. Nhấn + để tạo tệp hoặc giao việc cho AI Agent.'
                      : 'Empty folder. Click + to create a file or ask an AI Agent.'}
                  </div>
                ) : (
                  tree.map((n) => renderNode(n, 0))
                )}
              </div>
            </>
          )}

          {activeView === 'search' && (
            <div className="h-full flex flex-col p-2.5 gap-2 overflow-hidden">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-ide-muted">
                {language === 'vi' ? 'Tìm & Thay thế' : 'Search & Replace'}
              </div>
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && runSearch()}
                placeholder={language === 'vi' ? 'Tìm trong dự án...' : 'Search across workspace...'}
                className="h-7 px-2 rounded bg-ide-bg border border-ide-border focus:border-ide-accent text-[12px] text-ide-text outline-none selectable"
              />
              <input
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                placeholder={language === 'vi' ? 'Thay thế bằng...' : 'Replace with...'}
                className="h-7 px-2 rounded bg-ide-bg border border-ide-border focus:border-ide-accent text-[12px] text-ide-text outline-none selectable"
              />
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <label className="flex items-center gap-1 text-ide-muted cursor-pointer">
                  <input type="checkbox" checked={isRegex} onChange={(e) => setIsRegex(e.target.checked)} />
                  Regex
                </label>
                <div className="flex gap-1">
                  <button onClick={runSearch} className="px-2 py-1 rounded bg-ide-panel border border-ide-border hover:border-ide-accent">
                    {language === 'vi' ? 'Tìm' : 'Find'}
                  </button>
                  <button onClick={runReplaceAll} className="px-2 py-1 rounded bg-ide-accent text-black font-medium">
                    {language === 'vi' ? 'Thay hết' : 'Replace'}
                  </button>
                </div>
              </div>
              {searchMsg && <div className="text-[11px] text-ide-accent">{searchMsg}</div>}
              <div className="flex-1 overflow-y-auto space-y-1">
                {searchMatches.map((m, i) => (
                  <button
                    key={`${m.filePath}-${m.line}-${i}`}
                    onClick={() => onOpenFile(m.filePath)}
                    className="w-full text-left p-1.5 rounded hover:bg-ide-hover border border-transparent hover:border-ide-border"
                  >
                    <div className="text-[11px] text-ide-accent truncate">
                      {m.relativePath}:{m.line}
                    </div>
                    <div className="text-[11px] text-ide-muted truncate font-mono">{m.preview}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeView === 'git' && (
            <div className="h-full flex flex-col p-2.5 gap-2 overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ide-muted">
                  Git {gitStatus?.branch ? `• ${gitStatus.branch}` : ''}
                </span>
                <button onClick={refreshGit} className="p-1 rounded hover:bg-ide-hover text-ide-muted">
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
              {!gitStatus?.isRepo ? (
                <div className="text-[12px] text-ide-muted p-2">
                  {language === 'vi'
                    ? 'Thư mục này chưa khởi tạo Git repository.'
                    : 'Not a git repository.'}
                </div>
              ) : (
                <>
                  <textarea
                    rows={2}
                    value={commitMsg}
                    onChange={(e) => setCommitMsg(e.target.value)}
                    placeholder={language === 'vi' ? 'Nội dung commit...' : 'Commit message...'}
                    className="p-2 rounded bg-ide-bg border border-ide-border text-[12px] text-ide-text outline-none resize-none selectable"
                  />
                  <div className="flex gap-1">
                    <button
                      disabled={gitBusy}
                      onClick={async () => {
                        setGitBusy(true);
                        await window.antigravity.git.stageAll();
                        const res = await window.antigravity.git.commit(commitMsg || 'Update from MinhPhe IDE');
                        setGitNotice(res.ok ? 'Committed!' : res.error || 'Commit failed');
                        if (res.ok) setCommitMsg('');
                        await refreshGit();
                        setGitBusy(false);
                      }}
                      className="flex-1 py-1 rounded bg-ide-accent text-black font-medium text-[11px]"
                    >
                      Stage & Commit
                    </button>
                    <button
                      disabled={gitBusy}
                      onClick={async () => {
                        setGitBusy(true);
                        const res = await window.antigravity.git.push();
                        setGitNotice(res.ok ? 'Pushed!' : res.error || 'Push failed');
                        setGitBusy(false);
                      }}
                      className="px-2.5 py-1 rounded bg-ide-panel border border-ide-border hover:border-ide-accent text-[11px] flex items-center gap-1"
                    >
                      <Upload className="w-3 h-3" /> Push
                    </button>
                  </div>
                  {gitNotice && <div className="text-[11px] text-ide-accent break-words">{gitNotice}</div>}
                  <div className="flex-1 overflow-y-auto space-y-1">
                    {gitStatus.files.length === 0 ? (
                      <div className="text-[11px] text-ide-muted flex items-center gap-1 p-1">
                        <Check className="w-3.5 h-3.5 text-ide-success" /> Working tree clean
                      </div>
                    ) : (
                      gitStatus.files.map((f) => (
                        <button
                          key={f.path}
                          onClick={async () => {
                            const d = await window.antigravity.git.diff(f.path);
                            setGitDiff(d);
                          }}
                          className="w-full flex items-center justify-between px-2 py-1 rounded hover:bg-ide-hover text-[11px]"
                        >
                          <span className="truncate text-ide-text">{f.path}</span>
                          <span className="text-ide-warning font-mono ml-2">{f.status}</span>
                        </button>
                      ))
                    )}
                    {gitDiff && (
                      <pre className="mt-2 p-2 rounded bg-ide-bg border border-ide-border text-[10px] font-mono overflow-x-auto max-h-48 selectable">
                        {gitDiff.slice(0, 4000)}
                      </pre>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {activeView === 'run' && (
            <div className="h-full flex flex-col p-2.5 gap-2 overflow-y-auto">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-ide-muted">
                {language === 'vi' ? 'Chạy nhanh dự án' : 'Run & Debug'}
              </div>
              {scripts.length === 0 ? (
                <div className="text-[12px] text-ide-muted p-2">
                  {language === 'vi'
                    ? 'Không phát hiện package.json, main.py hoặc index.html trong thư mục.'
                    : 'No package.json scripts, Python entrypoints, or index.html detected.'}
                </div>
              ) : (
                scripts.map((sc) => (
                  <button
                    key={sc.name}
                    onClick={() => {
                      if (sc.command === '__OPEN_BROWSER__') {
                        onOpenBrowserUrl(settings.browserHomeUrl || 'http://127.0.0.1:3099');
                      } else {
                        onRunCommandInTerminal(sc.command);
                      }
                    }}
                    className="w-full p-2 rounded bg-ide-panel border border-ide-border hover:border-ide-accent flex items-center gap-2 text-left"
                  >
                    <Play className="w-3.5 h-3.5 text-ide-success shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[12px] text-ide-text truncate">{sc.name}</div>
                      <div className="text-[10px] text-ide-muted truncate">{sc.source}</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}

          {activeView === 'extensions' && (
            <div className="h-full flex flex-col p-2.5 gap-3 overflow-y-auto">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ide-muted mb-1.5">
                  {language === 'vi' ? 'Kỹ năng AI (Skills)' : 'AI Skills'}
                </div>
                <div className="space-y-1.5">
                  {settings.skills.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-start gap-2 p-2 rounded bg-ide-panel border border-ide-border cursor-pointer hover:border-ide-muted/50"
                    >
                      <input
                        type="checkbox"
                        checked={s.enabled}
                        onChange={() => toggleSkill(s.id)}
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-ide-text">{s.name}</div>
                        <div className="text-[10px] text-ide-muted">
                          {language === 'vi' ? s.descriptionVi : s.descriptionEn}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ide-muted mb-1">
                  {language === 'vi' ? 'Quy tắc riêng (Rules)' : 'Custom Rules'}
                </div>
                <textarea
                  rows={3}
                  value={settings.customRules}
                  onChange={(e) => onUpdateSettings({ customRules: e.target.value })}
                  placeholder={language === 'vi' ? 'VD: Luôn dùng TypeScript, ưu tiên Tailwind...' : 'e.g. Always use TypeScript and Tailwind...'}
                  className="w-full p-2 rounded bg-ide-bg border border-ide-border text-[11px] text-ide-text outline-none resize-none selectable"
                />
              </div>

              <div className="border-t border-ide-border pt-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-ide-muted mb-1.5 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-ide-accent" />
                  DreamShaper 8 (Offline)
                </div>
                <textarea
                  rows={2}
                  value={imgPrompt}
                  onChange={(e) => setImgPrompt(e.target.value)}
                  placeholder="2D RPG crystal sword icon, glowing blue..."
                  className="w-full p-2 rounded bg-ide-bg border border-ide-border text-[11px] text-ide-text outline-none resize-none selectable"
                />
                <button
                  disabled={imgGenerating}
                  onClick={generateOfflineImage}
                  className="mt-1.5 w-full py-1.5 rounded bg-ide-accent text-black font-medium text-[11px] flex items-center justify-center gap-1.5"
                >
                  {imgGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                  {imgGenerating
                    ? language === 'vi' ? 'Đang tạo ảnh (Vulkan)...' : 'Generating...'
                    : language === 'vi' ? 'Tạo ảnh Offline' : 'Generate Image'}
                </button>
                {imgResult?.error && <div className="mt-1 text-[10px] text-ide-danger">{imgResult.error}</div>}
                {imgResult?.dataUrl && (
                  <div className="mt-2 space-y-1">
                    <img src={imgResult.dataUrl} alt="Generated" className="w-full rounded border border-ide-border" />
                    <div className="text-[10px] text-ide-muted truncate">
                      {Math.round((imgResult.durationMs || 0) / 1000)}s • {imgResult.outputPath}
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-ide-border pt-2.5">
                <button
                  onClick={async () => {
                    const res = await window.antigravity.ai.exportContinueConfig();
                    setContinueStatus(res.ok ? `VS Code Continue: ${res.path}` : res.error || 'Error');
                  }}
                  className="w-full py-1.5 rounded bg-ide-panel border border-ide-border hover:border-ide-accent text-[11px] text-ide-text"
                >
                  {language === 'vi' ? 'Cấu hình VS Code Continue' : 'VS Code Continue Config'}
                </button>
                {continueStatus && <div className="mt-1 text-[10px] text-ide-muted break-all">{continueStatus}</div>}
              </div>
            </div>
          )}

          {activeView === 'agents' && (
            <div className="p-3 text-[12px] text-ide-muted">
              {language === 'vi'
                ? 'Trung tâm Multi-Agent đang mở ở khung chính.'
                : 'Multi-Agent Manager is open in the main workspace.'}
            </div>
          )}
        </div>
      )}

      {/* Explorer Context Menu */}
      {ctxMenu && (
        <div
          className="fixed z-50 w-48 bg-ide-panel border border-ide-border rounded-md shadow-2xl py-1 text-[12px]"
          style={{ left: ctxMenu.x, top: ctxMenu.y }}
          onClick={(e) => e.stopPropagation()}
        >
          {ctxMenu.node.isDirectory && (
            <>
              <button
                onClick={() => {
                  setInlinePrompt({ kind: 'file', baseDir: ctxMenu.node.path });
                  setInlineValue('');
                  setCtxMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
              >
                <FilePlus className="w-3.5 h-3.5" /> {language === 'vi' ? 'Tạo tệp' : 'New File'}
              </button>
              <button
                onClick={() => {
                  setInlinePrompt({ kind: 'dir', baseDir: ctxMenu.node.path });
                  setInlineValue('');
                  setCtxMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
              >
                <FolderPlus className="w-3.5 h-3.5" /> {language === 'vi' ? 'Tạo thư mục' : 'New Folder'}
              </button>
            </>
          )}
          <button
            onClick={() => {
              setInlinePrompt({
                kind: 'rename',
                baseDir: '',
                oldPath: ctxMenu.node.path,
                initial: ctxMenu.node.name,
              });
              setInlineValue(ctxMenu.node.name);
              setCtxMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
          >
            <Edit3 className="w-3.5 h-3.5" /> {language === 'vi' ? 'Đổi tên' : 'Rename'}
          </button>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(ctxMenu.node.path);
              setCtxMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
          >
            <Copy className="w-3.5 h-3.5" /> {language === 'vi' ? 'Sao chép đường dẫn' : 'Copy Path'}
          </button>
          <button
            onClick={() => {
              window.antigravity.fs.revealInExplorer(ctxMenu.node.path);
              setCtxMenu(null);
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
          >
            <ExternalLink className="w-3.5 h-3.5" /> {language === 'vi' ? 'Mở trong Explorer' : 'Reveal in Explorer'}
          </button>
          <div className="h-px bg-ide-border my-1" />
          <button
            onClick={async () => {
              const target = ctxMenu.node.path;
              setCtxMenu(null);
              if (window.confirm(`Delete "${ctxMenu.node.name}"?`)) {
                await window.antigravity.fs.delete(target);
                onRefreshTree();
              }
            }}
            className="w-full px-3 py-1.5 text-left hover:bg-ide-danger/20 text-ide-danger flex items-center gap-2"
          >
            <Trash2 className="w-3.5 h-3.5" /> {language === 'vi' ? 'Xóa' : 'Delete'}
          </button>
        </div>
      )}
    </div>
  );
};
