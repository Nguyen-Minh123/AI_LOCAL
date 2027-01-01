import React, { useState } from 'react';
import {
  Plus,
  Clock,
  LayoutGrid,
  SlidersHorizontal,
  Folder,
  FolderOpen,
  MoreHorizontal,
  Pin,
  GitFork,
  Trash2,
  Settings,
  Sun,
  Moon,
  Cpu,
  Loader2,
  AlertCircle,
  Columns2,
  ChevronRight,
  ChevronDown,
  Zap,
  Edit3,
  ExternalLink,
  Check,
  ShieldAlert,
  Search,
  X,
} from 'lucide-react';
import {
  AgentRecord,
  ExecutionPolicy,
  GpuStats,
  LangCode,
  ProjectRecord,
  ThemeId,
} from '@shared/types';
import { basename, normPath, relativeTime } from '../../utils/paths';

export type MainPage = 'chat' | 'automations' | 'plugins';

interface AppLeftSidebarProps {
  open: boolean;
  width: number;
  activePage: MainPage;
  onSelectPage: (p: MainPage) => void;
  projects: ProjectRecord[];
  activeProjectPath: string;
  onSelectProject: (rootPath: string) => void;
  onOpenProjectFiles: (rootPath: string) => void;
  onAddProjectFolder: () => void;
  onUpdateProject: (project: ProjectRecord) => void;
  onDeleteProject: (id: string) => void;
  conversations: AgentRecord[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: (projectPath?: string) => void;
  onPinConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onForkConversation: (id: string) => void;
  onSplitConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  ollamaOnline: boolean;
  gpu: GpuStats | null;
  onUnloadVram: () => void;
  theme: ThemeId;
  onToggleTheme: () => void;
  language: LangCode;
  onToggleLanguage: () => void;
  onOpenSettings: () => void;
}

export const AppLeftSidebar: React.FC<AppLeftSidebarProps> = ({
  open,
  width,
  activePage,
  onSelectPage,
  projects,
  activeProjectPath,
  onSelectProject,
  onOpenProjectFiles,
  onAddProjectFolder,
  onUpdateProject,
  onDeleteProject,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onPinConversation,
  onRenameConversation,
  onForkConversation,
  onSplitConversation,
  onDeleteConversation,
  ollamaOnline,
  gpu,
  onUnloadVram,
  theme,
  onToggleTheme,
  language,
  onToggleLanguage,
  onOpenSettings,
}) => {
  const [menuId, setMenuId] = useState<string | null>(null);
  const [projMenuId, setProjMenuId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [filterQuery, setFilterQuery] = useState('');

  if (!open) return null;

  const q = filterQuery.trim().toLowerCase();
  const matchesConv = (c: AgentRecord) =>
    !q || (c.name || '').toLowerCase().includes(q) || (c.task || '').toLowerCase().includes(q);

  const projectRootSet = new Set(projects.map((p) => normPath(p.rootPath)));
  const standaloneConvs = conversations
    .filter((c) => !projectRootSet.has(normPath(c.workspaceRoot)) && matchesConv(c))
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });

  const commitRename = (id: string) => {
    const clean = renameDraft.trim();
    setRenamingId(null);
    if (clean) onRenameConversation(id, clean);
  };

  const renderConvRow = (conv: AgentRecord, nested = false) => {
    const isActive = activePage === 'chat' && conv.id === activeConversationId;
    const isWorking = ['working', 'planning', 'running_tools', 'reviewing'].includes(conv.state);
    const needsApproval = conv.state === 'waiting_approval';
    const isRenaming = renamingId === conv.id;

    return (
      <div
        key={conv.id}
        className={`group relative rounded-lg ${nested ? 'pl-5 pr-2 py-1.5' : 'px-2.5 py-2'} flex items-center justify-between gap-1.5 cursor-pointer ${
          isActive ? 'bg-ide-active text-ide-text font-medium' : 'text-ide-text/80 hover:bg-ide-hover hover:text-ide-text'
        }`}
        onClick={() => {
          if (isRenaming) return;
          onSelectConversation(conv.id);
          onSelectPage('chat');
        }}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {isWorking && <Loader2 className="w-3 h-3 text-ide-text animate-spin shrink-0" />}
          {needsApproval && <AlertCircle className="w-3 h-3 text-ide-text shrink-0" />}
          {conv.pinned && !isWorking && !needsApproval && (
            <Pin className="w-3 h-3 text-ide-text fill-current shrink-0" />
          )}
          {isRenaming ? (
            <input
              autoFocus
              value={renameDraft}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => setRenameDraft(e.target.value)}
              onBlur={() => commitRename(conv.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitRename(conv.id);
                if (e.key === 'Escape') setRenamingId(null);
              }}
              className="flex-1 min-w-0 h-5 px-1.5 rounded bg-ide-bg border border-ide-text/40 text-[12px] text-ide-text outline-none selectable"
            />
          ) : (
            <span className="text-[12.5px] truncate">{conv.name || 'New Conversation'}</span>
          )}
        </div>

        {!isRenaming && (
          <div className="flex items-center gap-0.5 shrink-0">
            <span className="text-[11px] text-ide-muted group-hover:hidden">
              {needsApproval ? (language === 'vi' ? 'Chờ' : 'Wait') : relativeTime(conv.updatedAt)}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPinConversation(conv.id);
              }}
              className={`hidden group-hover:flex p-0.5 rounded hover:bg-ide-panel ${
                conv.pinned ? 'text-ide-text' : 'text-ide-muted hover:text-ide-text'
              }`}
              title={conv.pinned ? (language === 'vi' ? 'Bỏ ghim' : 'Unpin') : language === 'vi' ? 'Ghim' : 'Pin'}
            >
              <Pin className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDeleteConversation(conv.id);
              }}
              className="hidden group-hover:flex p-0.5 rounded hover:bg-ide-panel text-ide-muted hover:text-ide-text"
              title={language === 'vi' ? 'Xóa cuộc hội thoại' : 'Delete conversation'}
            >
              <Trash2 className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setProjMenuId(null);
                setMenuId(menuId === conv.id ? null : conv.id);
              }}
              className="hidden group-hover:flex p-0.5 rounded hover:bg-ide-panel text-ide-muted hover:text-ide-text"
              title="More"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {menuId === conv.id && (
          <div
            className="anim-pop absolute right-1 top-8 z-50 w-44 bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1 text-[12px]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => {
                setMenuId(null);
                setRenameDraft(conv.name || '');
                setRenamingId(conv.id);
              }}
              className="w-full px-2.5 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {language === 'vi' ? 'Đổi tên' : 'Rename'}
            </button>
            <button
              onClick={() => {
                setMenuId(null);
                onPinConversation(conv.id);
              }}
              className="w-full px-2.5 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
            >
              <Pin className="w-3.5 h-3.5" />
              {conv.pinned ? (language === 'vi' ? 'Bỏ ghim' : 'Unpin') : language === 'vi' ? 'Ghim' : 'Pin'}
            </button>
            <button
              onClick={() => {
                setMenuId(null);
                onForkConversation(conv.id);
              }}
              className="w-full px-2.5 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
            >
              <GitFork className="w-3.5 h-3.5" /> Fork
            </button>
            <button
              onClick={() => {
                setMenuId(null);
                onSplitConversation(conv.id);
              }}
              className="w-full px-2.5 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
            >
              <Columns2 className="w-3.5 h-3.5" />
              {language === 'vi' ? 'Chia đôi phải' : 'Split Right'}
            </button>
            <div className="h-px bg-ide-border my-1" />
            <button
              onClick={() => {
                setMenuId(null);
                onDeleteConversation(conv.id);
              }}
              className="w-full px-2.5 py-1.5 text-left hover:bg-ide-hover text-ide-text flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5 text-ide-muted" />
              {language === 'vi' ? 'Xóa' : 'Delete'}
            </button>
          </div>
        )}
      </div>
    );
  };

  const policyOptions: Array<{ value: ExecutionPolicy | undefined; label: string; icon?: React.ReactNode }> = [
    { value: undefined, label: language === 'vi' ? 'Theo cài đặt chung' : 'Inherit Global' },
    { value: 'request-review', label: 'Request Review' },
    { value: 'auto', label: 'Auto' },
    { value: 'turbo', label: 'Turbo (Unrestricted)', icon: <ShieldAlert className="w-3 h-3 text-ide-text" /> },
  ];

  return (
    <aside
      style={{ width }}
      className="h-full shrink-0 bg-ide-sidebar border-r border-ide-border flex flex-col overflow-hidden"
      onClick={() => {
        setMenuId(null);
        setProjMenuId(null);
      }}
    >
      {/* Top Primary Actions */}
      <div className="p-2.5 space-y-1 shrink-0">
        <button
          onClick={() => onNewConversation(activeProjectPath || undefined)}
          className="w-full h-9 px-3 rounded-xl btn-primary shadow-sm flex items-center gap-2 text-[12.5px] font-semibold active:scale-[0.99]"
        >
          <Plus className="w-4 h-4 stroke-[2.2]" />
          <span>{language === 'vi' ? 'Cuộc trò chuyện mới' : 'New Conversation'}</span>
        </button>

        <button
          onClick={() => onSelectPage('automations')}
          className={`w-full h-8 px-2.5 rounded-lg flex items-center gap-2.5 text-[12.5px] ${
            activePage === 'automations' ? 'bg-ide-active text-ide-text font-medium' : 'text-ide-text/80 hover:bg-ide-hover hover:text-ide-text'
          }`}
        >
          <Clock className="w-4 h-4 text-ide-muted" />
          <span>{language === 'vi' ? 'Tự động hóa' : 'Automations'}</span>
        </button>

        <button
          onClick={() => onSelectPage('plugins')}
          className={`w-full h-8 px-2.5 rounded-lg flex items-center gap-2.5 text-[12.5px] ${
            activePage === 'plugins' ? 'bg-ide-active text-ide-text font-medium' : 'text-ide-text/80 hover:bg-ide-hover hover:text-ide-text'
          }`}
        >
          <LayoutGrid className="w-4 h-4 text-ide-muted" />
          <span>{language === 'vi' ? 'Plugins & Kỹ năng' : 'Plugins'}</span>
        </button>

        {/* Instant Sidebar Filter */}
        <div className="pt-1">
          <div className="h-7 px-2.5 rounded-lg bg-ide-bg border border-ide-border focus-within:border-ide-muted flex items-center gap-1.5">
            <Search className="w-3 h-3 text-ide-muted shrink-0" />
            <input
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder={language === 'vi' ? 'Lọc dự án / hội thoại...' : 'Filter projects & chats...'}
              className="flex-1 min-w-0 bg-transparent text-[11.5px] text-ide-text outline-none placeholder:text-ide-muted/80"
            />
            {filterQuery && (
              <button onClick={() => setFilterQuery('')} className="text-ide-muted hover:text-ide-text">
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Projects Tree & Standalone Conversations */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
        <div>
          <div className="px-2 mb-1 flex items-center justify-between text-[11.5px] font-medium text-ide-muted">
            <span>{language === 'vi' ? 'Dự án' : 'Projects'}</span>
            <button
              onClick={onAddProjectFolder}
              className="p-0.5 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
              title={language === 'vi' ? 'Thêm thư mục dự án' : 'Add project folder'}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1">
            {projects.map((p) => {
              const pNorm = normPath(p.rootPath);
              const isActiveProj = pNorm === normPath(activeProjectPath);
              const isExpanded = q ? true : p.expanded !== false;
              const projConvs = conversations
                .filter((c) => normPath(c.workspaceRoot) === pNorm && matchesConv(c))
                .sort((a, b) => {
                  if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
                  return b.updatedAt - a.updatedAt;
                });

              const projNameMatch = !q || (p.name || basename(p.rootPath)).toLowerCase().includes(q);
              if (q && !projNameMatch && projConvs.length === 0) return null;

              return (
                <div key={p.id} className="space-y-0.5">
                  <div
                    onClick={() => onSelectProject(p.rootPath)}
                    className={`group relative px-1.5 py-1.5 rounded-lg flex items-center justify-between gap-1 cursor-pointer text-[12.5px] ${
                      isActiveProj ? 'bg-ide-panel border border-ide-border text-ide-text font-medium' : 'text-ide-text/85 hover:bg-ide-hover'
                    }`}
                    title={p.rootPath}
                  >
                    <div className="flex items-center gap-1 min-w-0 flex-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateProject({ ...p, expanded: !isExpanded });
                        }}
                        className="p-0.5 rounded hover:bg-ide-active text-ide-muted shrink-0"
                        title={isExpanded ? 'Collapse' : 'Expand'}
                      >
                        {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                      </button>
                      {isExpanded ? (
                        <FolderOpen className={`w-3.5 h-3.5 shrink-0 ${isActiveProj ? 'text-ide-text' : 'text-ide-muted'}`} />
                      ) : (
                        <Folder className={`w-3.5 h-3.5 shrink-0 ${isActiveProj ? 'text-ide-text' : 'text-ide-muted'}`} />
                      )}
                      <span className="truncate ml-0.5">{p.name || basename(p.rootPath)}</span>
                      {p.executionPolicy === 'turbo' && (
                        <span
                          className="shrink-0 text-ide-text"
                          title="Turbo: Run all commands without restrictions"
                        >
                          <Zap className="w-3 h-3 fill-current" />
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <span className="text-[10px] text-ide-muted group-hover:hidden px-1">
                        {projConvs.length > 0 ? projConvs.length : ''}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isExpanded) onUpdateProject({ ...p, expanded: true });
                          onNewConversation(p.rootPath);
                        }}
                        className="hidden group-hover:flex p-0.5 rounded hover:bg-ide-active text-ide-muted hover:text-ide-text"
                        title={language === 'vi' ? 'Tạo hội thoại mới trong dự án' : 'New conversation in project'}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMenuId(null);
                          setProjMenuId(projMenuId === p.id ? null : p.id);
                        }}
                        className="hidden group-hover:flex p-0.5 rounded hover:bg-ide-active text-ide-muted hover:text-ide-text"
                        title={language === 'vi' ? 'Tùy chọn dự án' : 'Project settings'}
                      >
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {projMenuId === p.id && (
                      <div
                        className="anim-pop absolute right-1 top-8 z-50 w-56 bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1 text-[12px]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-ide-muted font-semibold">
                          {language === 'vi' ? 'Quyền thực thi dự án' : 'Project Permissions'}
                        </div>
                        {policyOptions.map((opt) => (
                          <button
                            key={opt.label}
                            onClick={() => {
                              onUpdateProject({ ...p, executionPolicy: opt.value });
                              setProjMenuId(null);
                            }}
                            className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center justify-between gap-2"
                          >
                            <span className="flex items-center gap-1.5">
                              {opt.icon}
                              {opt.label}
                            </span>
                            {p.executionPolicy === opt.value && <Check className="w-3 h-3 text-ide-text" />}
                          </button>
                        ))}
                        <div className="h-px bg-ide-border my-1" />
                        <button
                          onClick={() => {
                            setProjMenuId(null);
                            onOpenProjectFiles(p.rootPath);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-ide-muted" />
                          {language === 'vi' ? 'Mở danh sách tệp' : 'Open Files'}
                        </button>
                        <button
                          onClick={() => {
                            setProjMenuId(null);
                            window.antigravity.fs.revealInExplorer(p.rootPath);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-ide-muted" />
                          {language === 'vi' ? 'Mở trong Explorer' : 'Reveal in Explorer'}
                        </button>
                        <div className="h-px bg-ide-border my-1" />
                        <button
                          onClick={() => {
                            setProjMenuId(null);
                            onDeleteProject(p.id);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-ide-hover text-ide-text flex items-center gap-2"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-ide-muted" />
                          {language === 'vi' ? 'Gỡ dự án khỏi danh sách' : 'Remove Project'}
                        </button>
                      </div>
                    )}
                  </div>

                  {isExpanded && (
                    <div className="space-y-0.5 ml-2.5 border-l border-ide-border/70 pl-1">
                      {projConvs.length === 0 ? (
                        <button
                          onClick={() => onNewConversation(p.rootPath)}
                          className="w-full pl-5 pr-2 py-1 text-left text-[11px] text-ide-muted hover:text-ide-text rounded-md hover:bg-ide-hover/60"
                        >
                          + {language === 'vi' ? 'Bắt đầu hội thoại mới' : 'Start a conversation'}
                        </button>
                      ) : (
                        projConvs.map((c) => renderConvRow(c, true))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {projects.length === 0 && (
              <button
                onClick={onAddProjectFolder}
                className="w-full px-2.5 py-1.5 rounded-lg border border-dashed border-ide-border hover:border-ide-muted text-[11.5px] text-ide-muted hover:text-ide-text text-left"
              >
                + {language === 'vi' ? 'Thêm thư mục dự án' : 'Open project folder'}
              </button>
            )}
          </div>
        </div>

        {standaloneConvs.length > 0 && (
          <div>
            <div className="px-2 mb-1 flex items-center justify-between text-[11.5px] font-medium text-ide-muted">
              <span>{language === 'vi' ? 'Hội thoại ngoài dự án' : 'Conversations'}</span>
              <button
                onClick={() => onNewConversation('')}
                className="p-0.5 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
                title={language === 'vi' ? 'Cuộc trò chuyện mới' : 'New Conversation'}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-0.5">{standaloneConvs.map((c) => renderConvRow(c, false))}</div>
          </div>
        )}
      </div>

      {/* Monochrome Footer Status Bar */}
      <div className="p-2 border-t border-ide-border bg-ide-bg/70 flex items-center justify-between gap-1 shrink-0 text-[11px]">
        <button
          onClick={onUnloadVram}
          className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-ide-hover text-ide-muted hover:text-ide-text min-w-0"
          title={gpu?.available ? `${gpu.name} • ${gpu.temperatureC}°C — Click to unload VRAM` : 'Local status'}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              ollamaOnline ? 'bg-ide-text' : 'border border-ide-muted bg-transparent'
            }`}
          />
          {gpu?.available ? (
            <span className="truncate font-mono text-[10px] flex items-center gap-1">
              <Cpu className="w-3 h-3 text-ide-text shrink-0" />
              {(gpu.vramUsedMb / 1024).toFixed(1)}/{(gpu.vramTotalMb / 1024).toFixed(0)}G
            </span>
          ) : (
            <span className="truncate">{ollamaOnline ? (language === 'vi' ? 'Sẵn sàng' : 'Ready') : 'Offline'}</span>
          )}
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={onToggleLanguage}
            className="px-1.5 py-1 rounded hover:bg-ide-hover text-[10px] font-semibold text-ide-muted hover:text-ide-text"
            title="Switch VI / EN"
          >
            {language.toUpperCase()}
          </button>
          <button
            onClick={onToggleTheme}
            className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            title={theme === 'light' ? 'Switch to Black & White Dark' : 'Switch to White & Black Light'}
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onOpenSettings}
            className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            title={language === 'vi' ? 'Cài đặt' : 'Settings'}
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
};
