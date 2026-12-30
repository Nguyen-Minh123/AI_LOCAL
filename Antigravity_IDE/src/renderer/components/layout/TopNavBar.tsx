import React, { useState, useRef, useEffect } from 'react';
import {
  FolderOpen,
  Search,
  ChevronLeft,
  ChevronRight,
  PanelLeft,
  PanelBottom,
  PanelRight,
  Settings,
  Minus,
  Square,
  Copy,
  X,
  Globe,
  Layers,
  Bot,
  Cpu,
  ChevronDown,
  Trash2,
} from 'lucide-react';
import { GpuStats, LangCode } from '@shared/types';
import { basename } from '../../stores/ideStore';

interface TopNavBarProps {
  workspaceRoot: string;
  recentWorkspaces: string[];
  onPickFolder: () => void;
  onOpenRecent: (dir: string) => void;
  canGoBack: boolean;
  canGoForward: boolean;
  onGoBack: () => void;
  onGoForward: () => void;
  onOpenCommandPalette: () => void;
  activeModelName: string;
  ollamaOnline: boolean;
  gpu: GpuStats | null;
  onUnloadVram: () => void;
  leftOpen: boolean;
  bottomOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleBottom: () => void;
  onToggleRight: () => void;
  onOpenBrowserTab: () => void;
  onOpenArtifactsTab: () => void;
  onOpenAgentManagerTab: () => void;
  language: LangCode;
  onToggleLanguage: () => void;
  onOpenSettings: () => void;
  maximized: boolean;
}

export const TopNavBar: React.FC<TopNavBarProps> = ({
  workspaceRoot,
  recentWorkspaces,
  onPickFolder,
  onOpenRecent,
  canGoBack,
  canGoForward,
  onGoBack,
  onGoForward,
  onOpenCommandPalette,
  activeModelName,
  ollamaOnline,
  gpu,
  onUnloadVram,
  leftOpen,
  bottomOpen,
  rightOpen,
  onToggleLeft,
  onToggleBottom,
  onToggleRight,
  onOpenBrowserTab,
  onOpenArtifactsTab,
  onOpenAgentManagerTab,
  language,
  onToggleLanguage,
  onOpenSettings,
  maximized,
}) => {
  const [wsOpen, setWsOpen] = useState(false);
  const wsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wsRef.current && !wsRef.current.contains(e.target as Node)) setWsOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const vramGb = gpu?.available ? `${(gpu.vramUsedMb / 1024).toFixed(1)}/${(gpu.vramTotalMb / 1024).toFixed(0)}G` : '';

  return (
    <header className="titlebar-drag h-9 bg-ide-bg border-b border-ide-border flex items-center justify-between px-2 shrink-0 gap-2">
      {/* Left: Brand + Workspace Selector + Nav */}
      <div className="flex items-center gap-1.5 min-w-0 titlebar-no-drag">
        <div className="flex items-center gap-1.5 pr-1.5">
          <img src="./logo.svg" alt="MinhPhe" className="w-5 h-5 rounded" />
          <span className="text-[12px] font-semibold tracking-tight text-ide-text whitespace-nowrap">
            MinhPhe studio
          </span>
          <span
            className={`w-1.5 h-1.5 rounded-full ${ollamaOnline ? 'bg-ide-success' : 'bg-ide-muted'}`}
            title={ollamaOnline ? (language === 'vi' ? 'Sẵn sàng (Cục bộ)' : 'Ready (Local)') : 'Ollama offline'}
          />
        </div>

        <div className="relative" ref={wsRef}>
          <button
            onClick={() => setWsOpen((v) => !v)}
            className="flex items-center gap-1 px-2 py-1 rounded text-[12px] text-ide-text hover:bg-ide-hover border border-transparent hover:border-ide-border max-w-[180px]"
            title={workspaceRoot}
          >
            <FolderOpen className="w-3.5 h-3.5 text-ide-accent shrink-0" />
            <span className="truncate">{basename(workspaceRoot) || 'Workspace'}</span>
            <ChevronDown className="w-3 h-3 text-ide-muted shrink-0" />
          </button>
          {wsOpen && (
            <div className="absolute left-0 top-8 z-50 w-72 bg-ide-panel border border-ide-border rounded-md shadow-2xl py-1">
              <button
                onClick={() => {
                  setWsOpen(false);
                  onPickFolder();
                }}
                className="w-full px-3 py-1.5 text-left text-[12px] hover:bg-ide-hover flex items-center gap-2 text-ide-accent"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                {language === 'vi' ? 'Mở thư mục dự án...' : 'Open Project Folder...'}
              </button>
              {recentWorkspaces.length > 0 && (
                <>
                  <div className="h-px bg-ide-border my-1" />
                  <div className="px-3 py-0.5 text-[10px] uppercase tracking-wider text-ide-muted">
                    {language === 'vi' ? 'Gần đây' : 'Recent'}
                  </div>
                  {recentWorkspaces.map((dir) => (
                    <button
                      key={dir}
                      onClick={() => {
                        setWsOpen(false);
                        onOpenRecent(dir);
                      }}
                      className="w-full px-3 py-1.5 text-left text-[12px] hover:bg-ide-hover flex flex-col"
                    >
                      <span className="text-ide-text truncate">{basename(dir)}</span>
                      <span className="text-[10px] text-ide-muted truncate">{dir}</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-0.5 ml-0.5">
          <button
            onClick={onGoBack}
            disabled={!canGoBack}
            className="p-1 rounded hover:bg-ide-hover disabled:opacity-30 text-ide-muted hover:text-ide-text"
            title="Back"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onGoForward}
            disabled={!canGoForward}
            className="p-1 rounded hover:bg-ide-hover disabled:opacity-30 text-ide-muted hover:text-ide-text"
            title="Forward"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center: Command Palette Search Bar */}
      <button
        onClick={onOpenCommandPalette}
        className="titlebar-no-drag flex-1 max-w-md h-6 px-3 rounded bg-ide-panel border border-ide-border hover:border-ide-muted/50 flex items-center justify-center gap-2 text-[11px] text-ide-muted hover:text-ide-text transition-colors"
        title="Command Palette (Ctrl+P / Ctrl+Shift+P)"
      >
        <Search className="w-3 h-3" />
        <span className="truncate">
          {language === 'vi' ? 'Tìm tệp, lệnh hoặc mở nhanh...' : 'Search files, commands...'}
        </span>
        <kbd className="text-[10px] px-1 rounded bg-ide-bg border border-ide-border">Ctrl+P</kbd>
      </button>

      {/* Right: Model + GPU + Quick views + Layout toggles + Controls */}
      <div className="flex items-center gap-1 titlebar-no-drag shrink-0">
        {gpu?.available && (
          <button
            onClick={onUnloadVram}
            className="hidden xl:flex items-center gap-1 px-2 py-0.5 rounded bg-ide-panel border border-ide-border text-[10px] text-ide-muted hover:text-ide-text"
            title={`${gpu.name} • ${gpu.temperatureC}°C • ${gpu.utilizationPct}% — Click to free VRAM`}
          >
            <Cpu className="w-3 h-3 text-ide-success" />
            <span>{vramGb}</span>
            <Trash2 className="w-2.5 h-2.5 opacity-60" />
          </button>
        )}

        <div
          className="hidden lg:flex items-center gap-1 px-2 py-0.5 rounded bg-ide-panel border border-ide-border text-[11px] text-ide-text max-w-[140px]"
          title={activeModelName}
        >
          <span className="truncate">{activeModelName}</span>
        </div>

        <button
          onClick={onOpenAgentManagerTab}
          className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-accent"
          title={language === 'vi' ? 'Trung tâm Multi-Agent' : 'Multi-Agent Manager'}
        >
          <Bot className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onOpenBrowserTab}
          className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-accent"
          title={language === 'vi' ? 'Trình duyệt tích hợp' : 'Integrated Browser'}
        >
          <Globe className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onOpenArtifactsTab}
          className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-accent"
          title="Artifacts"
        >
          <Layers className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-ide-border mx-0.5" />

        <button
          onClick={onToggleLeft}
          className={`p-1 rounded hover:bg-ide-hover ${leftOpen ? 'text-ide-accent' : 'text-ide-muted'}`}
          title="Toggle Left Sidebar (Ctrl+B)"
        >
          <PanelLeft className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onToggleBottom}
          className={`p-1 rounded hover:bg-ide-hover ${bottomOpen ? 'text-ide-accent' : 'text-ide-muted'}`}
          title="Toggle Bottom Panel (Ctrl+`)"
        >
          <PanelBottom className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onToggleRight}
          className={`p-1 rounded hover:bg-ide-hover ${rightOpen ? 'text-ide-accent' : 'text-ide-muted'}`}
          title="Toggle AI Agent Panel"
        >
          <PanelRight className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onToggleLanguage}
          className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-ide-panel border border-ide-border hover:bg-ide-hover text-ide-text"
          title="Switch VI / EN"
        >
          {language.toUpperCase()}
        </button>
        <button
          onClick={onOpenSettings}
          className="p-1 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
          title={language === 'vi' ? 'Cài đặt' : 'Settings'}
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        {/* Window Controls */}
        <div className="flex items-center ml-1">
          <button
            onClick={() => window.antigravity.window.minimize()}
            className="w-8 h-7 flex items-center justify-center hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            title="Minimize"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => window.antigravity.window.maximize()}
            className="w-8 h-7 flex items-center justify-center hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            title={maximized ? 'Restore' : 'Maximize'}
          >
            {maximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
          </button>
          <button
            onClick={() => window.antigravity.window.close()}
            className="w-8 h-7 flex items-center justify-center hover:bg-ide-danger hover:text-white text-ide-muted"
            title="Close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};
