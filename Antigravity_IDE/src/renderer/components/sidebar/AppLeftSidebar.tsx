import React, { useState } from 'react';
import {
  Plus,
  Clock,
  LayoutGrid,
  SlidersHorizontal,
  Folder,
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
} from 'lucide-react';
import { AgentRecord, GpuStats, LangCode, ProjectRecord, ThemeId } from '@shared/types';
import { basename } from '../../stores/ideStore';

export type MainPage = 'chat' | 'automations' | 'plugins';

interface AppLeftSidebarProps {
  open: boolean;
  width: number;
  activePage: MainPage;
  onSelectPage: (p: MainPage) => void;
  projects: ProjectRecord[];
  activeProjectPath: string;
  onSelectProject: (rootPath: string) => void;
  onAddProjectFolder: () => void;
  conversations: AgentRecord[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: (projectPath?: string) => void;
  onPinConversation: (id: string) => void;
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

function relativeTime(ts: number): string {
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'now';
  const m = Math.floor(diffSec / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

export const AppLeftSidebar: React.FC<AppLeftSidebarProps> = ({
  open,
  width,
  activePage,
  onSelectPage,
  projects,
  activeProjectPath,
  onSelectProject,
  onAddProjectFolder,
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onPinConversation,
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

  if (!open) return null;

  const pinned = conversations.filter((c) => c.pinned);
  const regular = conversations.filter((c) => !c.pinned);

  const renderConvRow = (conv: AgentRecord) => {
    const isActive = activePage === 'chat' && conv.id === activeConversationId;
    const isWorking = ['working', 'planning', 'running_tools', 'reviewing'].includes(conv.state);
    const needsApproval = conv.state === 'waiting_approval';

    return (
      <div
        key={conv.id}
        className={`group relative rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
          isActive ? 'bg-ide-active text-ide-text' : 'text-ide-text/85 hover:bg-ide-hover'
        }`}
        onClick={() => {
          onSelectConversation(conv.id);
          onSelectPage('chat');
        }}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {isWorking && <Loader2 className="w-3 h-3 text-ide-accent animate-spin shrink-0" />}
          {needsApproval && <AlertCircle className="w-3 h-3 text-amber-400 shrink-0" />}
          {conv.pinned && !isWorking && !needsApproval && <Pin className="w-3 h-3 text-ide-muted shrink-0" />}
          <span className="text-[12.5px] truncate">{conv.name || 'New Conversation'}</span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[11px] text-ide-muted group-hover:hidden">
            {needsApproval ? (language === 'vi' ? 'Chờ duyệt' : 'Needs you') : relativeTime(conv.updatedAt)}
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setMenuId(menuId === conv.id ? null : conv.id);
            }}
            className="hidden group-hover:flex p-0.5 rounded hover:bg-ide-panel text-ide-muted hover:text-ide-text"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>

        {menuId === conv.id && (
          <div
            className="absolute right-1 top-8 z-50 w-40 bg-ide-panel border border-ide-border rounded-lg shadow-2xl py-1 text-[12px]"
            onClick={(e) => e.stopPropagation()}
          >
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
              className="w-full px-2.5 py-1.5 text-left hover:bg-ide-danger/15 text-ide-danger flex items-center gap-2"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {language === 'vi' ? 'Xóa' : 'Delete'}
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      style={{ width }}
      className="h-full shrink-0 bg-ide-sidebar border-r border-ide-border flex flex-col overflow-hidden"
      onClick={() => setMenuId(null)}
    >
      {/* Top Primary Actions — matching Antigravity App screenshot */}
      <div className="p-2.5 space-y-1 shrink-0">
        <button
          onClick={() => onNewConversation()}
          className="w-full h-9 px-3 rounded-xl bg-ide-panel border border-ide-border hover:bg-ide-hover shadow-sm flex items-center gap-2.5 text-[13px] font-medium text-ide-text transition-colors"
        >
          <Plus className="w-4 h-4 text-ide-text" />
          <span>{language === 'vi' ? 'Cuộc trò chuyện mới' : 'New Conversation'}</span>
        </button>

        <button
          onClick={() => onSelectPage('automations')}
          className={`w-full h-8 px-2.5 rounded-lg flex items-center gap-2.5 text-[12.5px] transition-colors ${
            activePage === 'automations' ? 'bg-ide-active text-ide-text font-medium' : 'text-ide-text/85 hover:bg-ide-hover'
          }`}
        >
          <Clock className="w-4 h-4 text-ide-muted" />
          <span>{language === 'vi' ? 'Tự động hóa' : 'Automations'}</span>
        </button>

        <button
          onClick={() => onSelectPage('plugins')}
          className={`w-full h-8 px-2.5 rounded-lg flex items-center gap-2.5 text-[12.5px] transition-colors ${
            activePage === 'plugins' ? 'bg-ide-active text-ide-text font-medium' : 'text-ide-text/85 hover:bg-ide-hover'
          }`}
        >
          <LayoutGrid className="w-4 h-4 text-ide-muted" />
          <span>{language === 'vi' ? 'Plugins & Kỹ năng' : 'Plugins'}</span>
        </button>
      </div>

      {/* Scrollable Projects & Conversations */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
        {/* Projects Section */}
        <div>
          <div className="px-2 mb-1 flex items-center justify-between text-[11.5px] font-medium text-ide-muted">
            <span>{language === 'vi' ? 'Dự án' : 'Projects'}</span>
            <button
              onClick={onAddProjectFolder}
              className="p-0.5 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
              title={language === 'vi' ? 'Mở / thêm thư mục dự án' : 'Add project folder'}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {projects.map((p) => {
              const active = p.rootPath.toLowerCase() === activeProjectPath.toLowerCase();
              return (
                <div
                  key={p.id}
                  onClick={() => onSelectProject(p.rootPath)}
                  className={`group px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 cursor-pointer text-[12.5px] ${
                    active ? 'bg-ide-active text-ide-text font-medium' : 'text-ide-text/80 hover:bg-ide-hover'
                  }`}
                  title={p.rootPath}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Folder className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-ide-accent' : 'text-ide-muted'}`} />
                    <span className="truncate">{p.name || basename(p.rootPath)}</span>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNewConversation(p.rootPath);
                    }}
                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-ide-panel text-ide-muted hover:text-ide-text"
                    title={language === 'vi' ? 'Tạo chat mới trong dự án này' : 'New conversation in project'}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
            {projects.length === 0 && (
              <button
                onClick={onAddProjectFolder}
                className="w-full px-2.5 py-1.5 rounded-lg border border-dashed border-ide-border hover:border-ide-accent text-[11.5px] text-ide-muted hover:text-ide-text text-left"
              >
                + {language === 'vi' ? 'Thêm thư mục dự án' : 'Open project folder'}
              </button>
            )}
          </div>
        </div>

        {/* Conversations Section */}
        <div>
          <div className="px-2 mb-1 flex items-center justify-between text-[11.5px] font-medium text-ide-muted">
            <span>{language === 'vi' ? 'Cuộc trò chuyện' : 'Conversations'}</span>
            <button
              onClick={() => onNewConversation()}
              className="p-0.5 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
              title={language === 'vi' ? 'Cuộc trò chuyện mới' : 'New Conversation'}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {pinned.map(renderConvRow)}
            {pinned.length > 0 && regular.length > 0 && <div className="h-px bg-ide-border/60 my-1.5 mx-2" />}
            {regular.map(renderConvRow)}
          </div>
        </div>
      </div>

      {/* Compact Footer Status Bar */}
      <div className="p-2 border-t border-ide-border bg-ide-bg/60 flex items-center justify-between gap-1 shrink-0 text-[11px]">
        <button
          onClick={onUnloadVram}
          className="flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-ide-hover text-ide-muted hover:text-ide-text min-w-0"
          title={gpu?.available ? `${gpu.name} • ${gpu.temperatureC}°C — Click to unload VRAM` : 'Local status'}
        >
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${ollamaOnline ? 'bg-emerald-500' : 'bg-ide-muted'}`} />
          {gpu?.available ? (
            <span className="truncate font-mono text-[10px] flex items-center gap-1">
              <Cpu className="w-3 h-3 text-emerald-500 shrink-0" />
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
            title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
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
