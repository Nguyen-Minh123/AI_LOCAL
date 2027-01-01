import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Search, MessageSquare, FileText, FolderOpen, Terminal, Globe, FileDiff, Settings, Clock, LayoutGrid } from 'lucide-react';
import { AgentRecord, FileNode, LangCode, ProjectRecord } from '@shared/types';

interface SearchItem {
  id: string;
  group: string;
  label: string;
  detail: string;
  icon: React.ReactNode;
  action: () => void;
}

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  conversations: AgentRecord[];
  projects: ProjectRecord[];
  fileTree: FileNode[];
  language: LangCode;
  onSelectConversation: (id: string) => void;
  onSelectProject: (path: string) => void;
  onOpenFile: (path: string) => void;
  actions: {
    newConversation: () => void;
    openFolder: () => void;
    openReview: () => void;
    openTerminal: () => void;
    openBrowser: () => void;
    openAutomations: () => void;
    openPlugins: () => void;
    openSettings: () => void;
  };
}

function flattenFiles(nodes: FileNode[], out: FileNode[] = []): FileNode[] {
  for (const n of nodes) {
    if (!n.isDirectory) out.push(n);
    if (n.children) flattenFiles(n.children, out);
  }
  return out;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  onClose,
  conversations,
  projects,
  fileTree,
  language,
  onSelectConversation,
  onSelectProject,
  onOpenFile,
  actions,
}) => {
  const [query, setQuery] = useState('');
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<SearchItem[]>(() => {
    const q = query.trim().toLowerCase();
    const pool: SearchItem[] = [
      { id: 'act-new', group: 'Actions', label: language === 'vi' ? 'Cuộc trò chuyện mới' : 'New Conversation', detail: 'Action', icon: <MessageSquare className="w-3.5 h-3.5 text-ide-text" />, action: actions.newConversation },
      { id: 'act-folder', group: 'Actions', label: language === 'vi' ? 'Mở thư mục dự án' : 'Open Project Folder', detail: 'Action', icon: <FolderOpen className="w-3.5 h-3.5 text-ide-text" />, action: actions.openFolder },
      { id: 'act-review', group: 'Actions', label: 'Review Changes', detail: 'Side Panel', icon: <FileDiff className="w-3.5 h-3.5 text-ide-text" />, action: actions.openReview },
      { id: 'act-term', group: 'Actions', label: 'Open Terminal', detail: 'Side Panel', icon: <Terminal className="w-3.5 h-3.5 text-ide-text" />, action: actions.openTerminal },
      { id: 'act-browser', group: 'Actions', label: 'Open Browser', detail: 'Side Panel', icon: <Globe className="w-3.5 h-3.5 text-ide-text" />, action: actions.openBrowser },
      { id: 'act-auto', group: 'Actions', label: 'Automations', detail: 'Page', icon: <Clock className="w-3.5 h-3.5 text-ide-text" />, action: actions.openAutomations },
      { id: 'act-plugins', group: 'Actions', label: 'Plugins & Skills', detail: 'Page', icon: <LayoutGrid className="w-3.5 h-3.5 text-ide-text" />, action: actions.openPlugins },
      { id: 'act-settings', group: 'Actions', label: language === 'vi' ? 'Cài đặt' : 'Settings', detail: 'Modal', icon: <Settings className="w-3.5 h-3.5 text-ide-text" />, action: actions.openSettings },
      ...conversations.map((c) => ({
        id: `c-${c.id}`,
        group: 'Conversations',
        label: c.name || 'Conversation',
        detail: c.task || `${c.messages.length} messages`,
        icon: <MessageSquare className="w-3.5 h-3.5 text-ide-muted" />,
        action: () => onSelectConversation(c.id),
      })),
      ...projects.map((p) => ({
        id: `p-${p.id}`,
        group: 'Projects',
        label: p.name,
        detail: p.rootPath,
        icon: <FolderOpen className="w-3.5 h-3.5 text-ide-muted" />,
        action: () => onSelectProject(p.rootPath),
      })),
      ...flattenFiles(fileTree).map((f) => ({
        id: `f-${f.path}`,
        group: 'Files',
        label: f.name,
        detail: f.relativePath,
        icon: <FileText className="w-3.5 h-3.5 text-ide-muted" />,
        action: () => onOpenFile(f.path),
      })),
    ];

    if (!q) return pool.slice(0, 24);
    return pool
      .filter((it) => it.label.toLowerCase().includes(q) || it.detail.toLowerCase().includes(q))
      .slice(0, 30);
  }, [query, conversations, projects, fileTree, language, actions, onSelectConversation, onSelectProject, onOpenFile]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[1px] flex items-start justify-center pt-20 p-4" onClick={onClose}>
      <div
        className="anim-pop w-full max-w-xl bg-ide-panel border border-ide-border rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-ide-border">
          <Search className="w-4 h-4 text-ide-muted shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setIdx((v) => Math.min(items.length - 1, v + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setIdx((v) => Math.max(0, v - 1));
              } else if (e.key === 'Enter' && items[idx]) {
                items[idx].action();
                onClose();
              }
            }}
            placeholder={
              language === 'vi'
                ? 'Tìm cuộc trò chuyện, tệp, dự án hoặc lệnh...'
                : 'Search conversations, files, projects, or commands...'
            }
            className="flex-1 bg-transparent text-[13.5px] text-ide-text outline-none placeholder:text-ide-muted"
          />
        </div>
        <div className="max-h-96 overflow-y-auto p-1.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-[12.5px] text-ide-muted">No results</div>
          ) : (
            items.map((it, i) => (
              <button
                key={it.id}
                onClick={() => {
                  it.action();
                  onClose();
                }}
                onMouseEnter={() => setIdx(i)}
                className={`w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-left text-[12.5px] ${
                  i === idx ? 'bg-ide-active text-ide-text' : 'hover:bg-ide-hover text-ide-text/90'
                }`}
              >
                {it.icon}
                <span className="font-medium truncate">{it.label}</span>
                <span className="ml-auto text-[11px] text-ide-muted truncate max-w-[200px]">{it.detail}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
