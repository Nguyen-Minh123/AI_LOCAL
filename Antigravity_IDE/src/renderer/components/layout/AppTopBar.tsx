import React, { useState, useRef, useEffect } from 'react';
import {
  PanelLeft,
  PanelRight,
  ChevronLeft,
  ChevronRight,
  Search,
  MoreVertical,
  LayoutList,
  Minus,
  Square,
  Copy,
  X,
  ChevronDown,
  GitFork,
  Trash2,
  Columns2,
  FolderOpen,
  Settings,
  Download,
  Minimize2,
} from 'lucide-react';
import { LangCode } from '@shared/types';
import { basename } from '../../utils/paths';

interface AppTopBarProps {
  projectPath: string;
  conversationTitle: string;
  sidebarOpen: boolean;
  overviewOpen: boolean;
  sidePanelOpen: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  maximized: boolean;
  language: LangCode;
  onToggleSidebar: () => void;
  onToggleOverview: () => void;
  onToggleSidePanel: () => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onOpenSearch: () => void;
  onOpenFolder: () => void;
  onRenameConversation: (title: string) => void;
  onForkConversation: () => void;
  onSplitRight: () => void;
  onCompactConversation: () => void;
  onExportConversation: () => void;
  onDeleteConversation: () => void;
  onOpenSettings: () => void;
  onNewConversation: () => void;
}

export const AppTopBar: React.FC<AppTopBarProps> = ({
  projectPath,
  conversationTitle,
  sidebarOpen,
  overviewOpen,
  sidePanelOpen,
  canGoBack,
  canGoForward,
  maximized,
  language,
  onToggleSidebar,
  onToggleOverview,
  onToggleSidePanel,
  onGoBack,
  onGoForward,
  onOpenSearch,
  onOpenFolder,
  onRenameConversation,
  onForkConversation,
  onSplitRight,
  onCompactConversation,
  onExportConversation,
  onDeleteConversation,
  onOpenSettings,
  onNewConversation,
}) => {
  const [appMenuOpen, setAppMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(conversationTitle);
  const appRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTitleDraft(conversationTitle);
  }, [conversationTitle]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (appRef.current && !appRef.current.contains(e.target as Node)) setAppMenuOpen(false);
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) setMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const commitTitle = () => {
    setEditingTitle(false);
    if (titleDraft.trim() && titleDraft.trim() !== conversationTitle) {
      onRenameConversation(titleDraft.trim());
    }
  };

  return (
    <header className="titlebar-drag h-10 bg-ide-bg border-b border-ide-border flex items-center justify-between px-2.5 shrink-0 gap-2">
      <div className="flex items-center gap-1 min-w-0 titlebar-no-drag">
        <div className="relative" ref={appRef}>
          <button
            onClick={() => setAppMenuOpen((v) => !v)}
            className="flex items-center gap-1 px-1.5 py-1 rounded-md hover:bg-ide-hover"
            title="MinhPhe studio"
          >
            <img src="./logo.svg" alt="MinhPhe" className="w-5 h-5 rounded-md" />
            <ChevronDown className="w-3 h-3 text-ide-muted" />
          </button>
          {appMenuOpen && (
            <div className="anim-pop absolute left-0 top-9 z-50 w-52 bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1 text-[12px]">
              <button
                onClick={() => {
                  setAppMenuOpen(false);
                  onNewConversation();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
              >
                {language === 'vi' ? 'Cuộc trò chuyện mới' : 'New Conversation'}
              </button>
              <button
                onClick={() => {
                  setAppMenuOpen(false);
                  onOpenFolder();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
              >
                <FolderOpen className="w-3.5 h-3.5 text-ide-muted" />
                {language === 'vi' ? 'Mở thư mục dự án...' : 'Open Project Folder...'}
              </button>
              <div className="h-px bg-ide-border my-1" />
              <button
                onClick={() => {
                  setAppMenuOpen(false);
                  onOpenSettings();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
              >
                <Settings className="w-3.5 h-3.5 text-ide-muted" />
                {language === 'vi' ? 'Cài đặt' : 'Settings'}
              </button>
            </div>
          )}
        </div>

        <button
          onClick={onToggleSidebar}
          className={`p-1.5 rounded-md hover:bg-ide-hover ${sidebarOpen ? 'text-ide-text' : 'text-ide-muted'}`}
          title="Toggle Sidebar (Ctrl+B)"
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          onClick={onGoBack}
          disabled={!canGoBack}
          className="p-1.5 rounded-md hover:bg-ide-hover text-ide-muted hover:text-ide-text disabled:opacity-30"
          title="Back"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          onClick={onGoForward}
          disabled={!canGoForward}
          className="p-1.5 rounded-md hover:bg-ide-hover text-ide-muted hover:text-ide-text disabled:opacity-30"
          title="Forward"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          onClick={onOpenSearch}
          className="p-1.5 rounded-md hover:bg-ide-hover text-ide-muted hover:text-ide-text"
          title="Search & Command Palette (Ctrl+K)"
        >
          <Search className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 ml-2 min-w-0 text-[12.5px]">
          <button
            onClick={onOpenFolder}
            className="text-ide-muted hover:text-ide-text truncate max-w-[160px]"
            title={projectPath}
          >
            {basename(projectPath) || (language === 'vi' ? 'Không có dự án' : 'No project')}
          </button>
          <span className="text-ide-muted/50">/</span>
          {editingTitle ? (
            <input
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle();
                if (e.key === 'Escape') {
                  setTitleDraft(conversationTitle);
                  setEditingTitle(false);
                }
              }}
              className="h-6 px-2 rounded bg-ide-panel border border-ide-text/40 text-[12.5px] text-ide-text outline-none selectable"
            />
          ) : (
            <button
              onClick={() => setEditingTitle(true)}
              className="text-ide-text font-medium truncate max-w-[320px] hover:underline decoration-ide-muted/40"
              title={language === 'vi' ? 'Nhấn để đổi tên' : 'Click to rename'}
            >
              {conversationTitle}
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0 titlebar-no-drag">
        <div className="relative" ref={moreRef}>
          <button
            onClick={() => setMoreMenuOpen((v) => !v)}
            className="p-1.5 rounded-md hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            title="More actions"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
          {moreMenuOpen && (
            <div className="anim-pop absolute right-0 top-9 z-50 w-56 bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1 text-[12px]">
              <button
                onClick={() => {
                  setMoreMenuOpen(false);
                  onSplitRight();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
              >
                <Columns2 className="w-3.5 h-3.5 text-ide-muted" />
                {language === 'vi' ? 'Chia đôi sang phải' : 'Split Right'}
              </button>
              <button
                onClick={() => {
                  setMoreMenuOpen(false);
                  onForkConversation();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
              >
                <GitFork className="w-3.5 h-3.5 text-ide-muted" />
                {language === 'vi' ? 'Nhân bản (Fork)' : 'Fork Conversation'}
              </button>
              <button
                onClick={() => {
                  setMoreMenuOpen(false);
                  onCompactConversation();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
              >
                <Minimize2 className="w-3.5 h-3.5 text-ide-muted" />
                {language === 'vi' ? 'Tóm gọn ngữ cảnh (/compact)' : 'Compact Context (/compact)'}
              </button>
              <button
                onClick={() => {
                  setMoreMenuOpen(false);
                  onExportConversation();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
              >
                <Download className="w-3.5 h-3.5 text-ide-muted" />
                {language === 'vi' ? 'Xuất file Markdown (.md)' : 'Export Markdown (.md)'}
              </button>
              <div className="h-px bg-ide-border my-1" />
              <button
                onClick={() => {
                  setMoreMenuOpen(false);
                  onDeleteConversation();
                }}
                className="w-full px-3 py-1.5 text-left hover:bg-ide-hover text-ide-text flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5 text-ide-muted" />
                {language === 'vi' ? 'Xóa cuộc trò chuyện' : 'Delete Conversation'}
              </button>
            </div>
          )}
        </div>

        <button
          onClick={onToggleOverview}
          className={`p-1.5 rounded-md hover:bg-ide-hover ${overviewOpen ? 'bg-ide-active text-ide-text' : 'text-ide-muted hover:text-ide-text'}`}
          title="Toggle Overview Panel (Ctrl+Alt+O)"
        >
          <LayoutList className="w-4 h-4" />
        </button>

        <button
          onClick={onToggleSidePanel}
          className={`p-1.5 rounded-md hover:bg-ide-hover ${sidePanelOpen ? 'bg-ide-active text-ide-text' : 'text-ide-muted hover:text-ide-text'}`}
          title="Toggle Side Panel (Ctrl+Shift+B)"
        >
          <PanelRight className="w-4 h-4" />
        </button>

        <div className="w-px h-4 bg-ide-border mx-1" />

        <button
          onClick={() => window.antigravity.window.minimize()}
          className="w-8 h-7 rounded flex items-center justify-center hover:bg-ide-hover text-ide-muted hover:text-ide-text"
          title="Minimize"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => window.antigravity.window.maximize()}
          className="w-8 h-7 rounded flex items-center justify-center hover:bg-ide-hover text-ide-muted hover:text-ide-text"
          title={maximized ? 'Restore' : 'Maximize'}
        >
          {maximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
        </button>
        <button
          onClick={() => window.antigravity.window.close()}
          className="w-8 h-7 rounded flex items-center justify-center hover:bg-ide-accent hover:text-ide-accentText text-ide-muted"
          title="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
