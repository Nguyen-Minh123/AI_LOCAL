import React, { useState, useMemo, useEffect, useRef } from 'react';
import { FileText, Terminal, Search, FolderOpen, Globe, Layers, Bot, Settings } from 'lucide-react';
import { FileNode, LangCode } from '@shared/types';

interface PaletteItem {
  id: string;
  label: string;
  detail: string;
  kind: 'file' | 'command';
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  tree: FileNode[];
  language: LangCode;
  onOpenFile: (path: string) => void;
  commands: {
    openFolder: () => void;
    toggleTerminal: () => void;
    openBrowser: () => void;
    openArtifacts: () => void;
    openAgentManager: () => void;
    openSettings: () => void;
    newAgent: () => void;
  };
}

function flattenFiles(nodes: FileNode[], out: FileNode[] = []): FileNode[] {
  for (const n of nodes) {
    if (!n.isDirectory) out.push(n);
    if (n.children) flattenFiles(n.children, out);
  }
  return out;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  tree,
  language,
  onOpenFile,
  commands,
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

  const items = useMemo<PaletteItem[]>(() => {
    const cmdItems: PaletteItem[] = [
      { id: 'cmd-open-folder', label: language === 'vi' ? 'Mở thư mục dự án' : 'Open Project Folder', detail: 'Command', kind: 'command', action: commands.openFolder },
      { id: 'cmd-new-agent', label: language === 'vi' ? 'Tạo AI Agent mới' : 'New AI Agent', detail: 'Command', kind: 'command', action: commands.newAgent },
      { id: 'cmd-agent-mgr', label: language === 'vi' ? 'Mở Quản lý Agent' : 'Open Agent Manager', detail: 'Command', kind: 'command', action: commands.openAgentManager },
      { id: 'cmd-browser', label: language === 'vi' ? 'Mở Trình duyệt tích hợp' : 'Open Integrated Browser', detail: 'Command', kind: 'command', action: commands.openBrowser },
      { id: 'cmd-artifacts', label: language === 'vi' ? 'Mở Artifacts' : 'Open Artifacts', detail: 'Command', kind: 'command', action: commands.openArtifacts },
      { id: 'cmd-terminal', label: language === 'vi' ? 'Ẩn/Hiện Terminal' : 'Toggle Terminal', detail: 'Command', kind: 'command', action: commands.toggleTerminal },
      { id: 'cmd-settings', label: language === 'vi' ? 'Mở Cài đặt' : 'Open Settings', detail: 'Command', kind: 'command', action: commands.openSettings },
    ];
    const files = flattenFiles(tree).map<PaletteItem>((f) => ({
      id: `f-${f.path}`,
      label: f.name,
      detail: f.relativePath,
      kind: 'file',
      action: () => onOpenFile(f.path),
    }));

    const q = query.trim().toLowerCase();
    const isCmd = q.startsWith('>');
    const needle = isCmd ? q.slice(1).trim() : q;
    const pool = isCmd ? cmdItems : [...files, ...cmdItems];
    if (!needle) return pool.slice(0, 30);
    return pool
      .filter((it) => it.label.toLowerCase().includes(needle) || it.detail.toLowerCase().includes(needle))
      .slice(0, 30);
  }, [query, tree, language, commands, onOpenFile]);

  if (!open) return null;

  const iconFor = (it: PaletteItem) => {
    if (it.kind === 'file') return <FileText className="w-3.5 h-3.5 text-ide-muted shrink-0" />;
    if (it.id.includes('folder')) return <FolderOpen className="w-3.5 h-3.5 text-ide-accent shrink-0" />;
    if (it.id.includes('terminal')) return <Terminal className="w-3.5 h-3.5 text-ide-accent shrink-0" />;
    if (it.id.includes('browser')) return <Globe className="w-3.5 h-3.5 text-ide-accent shrink-0" />;
    if (it.id.includes('artifact')) return <Layers className="w-3.5 h-3.5 text-ide-accent shrink-0" />;
    if (it.id.includes('agent')) return <Bot className="w-3.5 h-3.5 text-ide-accent shrink-0" />;
    return <Settings className="w-3.5 h-3.5 text-ide-accent shrink-0" />;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-16" onClick={onClose}>
      <div
        className="w-full max-w-xl bg-ide-panel border border-ide-border rounded-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-ide-border">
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
            placeholder={language === 'vi' ? 'Gõ tên tệp hoặc > để chạy lệnh...' : 'Type filename or > for commands...'}
            className="flex-1 bg-transparent text-[13px] text-ide-text outline-none placeholder:text-ide-muted"
          />
        </div>
        <div className="max-h-80 overflow-y-auto py-1">
          {items.length === 0 ? (
            <div className="px-4 py-6 text-center text-[12px] text-ide-muted">
              {language === 'vi' ? 'Không tìm thấy kết quả' : 'No matching files or commands'}
            </div>
          ) : (
            items.map((it, i) => (
              <button
                key={it.id}
                onClick={() => {
                  it.action();
                  onClose();
                }}
                onMouseEnter={() => setIdx(i)}
                className={`w-full px-3 py-1.5 flex items-center gap-2.5 text-left text-[12px] ${
                  i === idx ? 'bg-ide-active text-ide-text' : 'text-ide-text/90 hover:bg-ide-hover'
                }`}
              >
                {iconFor(it)}
                <span className="font-medium truncate">{it.label}</span>
                <span className="ml-auto text-[11px] text-ide-muted truncate max-w-[260px]">{it.detail}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
