import React, { useState } from 'react';
import {
  FileDiff,
  FolderOpen,
  Terminal,
  Globe,
  Puzzle,
  ChevronRight,
  MoreVertical,
  FileText,
  BookOpen,
  Camera,
  Bot,
  Check,
  Loader2,
} from 'lucide-react';
import { ArtifactRecord, InterfaceLayout, LangCode, SubagentSummary } from '@shared/types';

interface OverviewCardProps {
  open: boolean;
  layout: InterfaceLayout;
  language: LangCode;
  additions: number;
  deletions: number;
  artifacts: ArtifactRecord[];
  subagents: SubagentSummary[];
  modifiedFiles: string[];
  onOpenReview: () => void;
  onOpenFiles: () => void;
  onOpenTerminal: () => void;
  onOpenBrowser: () => void;
  onOpenPlugins: () => void;
  onOpenArtifact: (art: ArtifactRecord) => void;
  onOpenFile: (path: string) => void;
}

export const OverviewCard: React.FC<OverviewCardProps> = ({
  open,
  layout,
  language,
  additions,
  deletions,
  artifacts,
  subagents,
  modifiedFiles,
  onOpenReview,
  onOpenFiles,
  onOpenTerminal,
  onOpenBrowser,
  onOpenPlugins,
  onOpenArtifact,
  onOpenFile,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [showSubagents, setShowSubagents] = useState(true);
  const [showArtifacts, setShowArtifacts] = useState(true);
  const [showModified, setShowModified] = useState(false);

  if (!open) return null;

  const isKnowledge = layout === 'knowledge-work';

  const iconForArtifact = (art: ArtifactRecord) => {
    if (art.type === 'screenshot') return <Camera className="w-3.5 h-3.5 text-ide-muted shrink-0" />;
    if (art.type === 'summary') return <BookOpen className="w-3.5 h-3.5 text-ide-muted shrink-0" />;
    return <FileText className="w-3.5 h-3.5 text-ide-muted shrink-0" />;
  };

  return (
    <div className="overview-dock w-60 shrink-0 m-3 ml-0 rounded-xl bg-ide-panel border border-ide-border p-2.5 flex flex-col gap-1 self-start max-h-[calc(100%-24px)] overflow-y-auto">
      <div className="px-1.5 pb-1 flex items-center justify-between relative">
        <span className="text-[12px] font-medium text-ide-muted">Overview</span>
        {!isKnowledge && (
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="p-0.5 rounded hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            title="Customize sections"
          >
            <MoreVertical className="w-3.5 h-3.5" />
          </button>
        )}
        {menuOpen && (
          <div className="absolute right-0 top-6 z-40 w-44 bg-ide-panel border border-ide-border rounded-lg shadow-2xl py-1 text-[11.5px]">
            <button onClick={() => setShowSubagents((v) => !v)} className="w-full px-2.5 py-1.5 text-left hover:bg-ide-hover flex items-center justify-between">
              <span>Subagents</span>
              {showSubagents && <Check className="w-3 h-3 text-ide-accent" />}
            </button>
            <button onClick={() => setShowArtifacts((v) => !v)} className="w-full px-2.5 py-1.5 text-left hover:bg-ide-hover flex items-center justify-between">
              <span>Artifacts</span>
              {showArtifacts && <Check className="w-3 h-3 text-ide-accent" />}
            </button>
            <button onClick={() => setShowModified((v) => !v)} className="w-full px-2.5 py-1.5 text-left hover:bg-ide-hover flex items-center justify-between">
              <span>Modified Files</span>
              {showModified && <Check className="w-3 h-3 text-ide-accent" />}
            </button>
          </div>
        )}
      </div>

      {/* Top Launcher Rows — exact match to ref_overview.png */}
      <div className="space-y-0.5">
        {!isKnowledge && (
          <button
            onClick={onOpenReview}
            className="w-full px-2 py-1.5 rounded-lg hover:bg-ide-hover flex items-center justify-between text-[12.5px] text-ide-text"
          >
            <span className="flex items-center gap-2">
              <FileDiff className="w-3.5 h-3.5 text-ide-muted" />
              Review
            </span>
            {(additions > 0 || deletions > 0) && (
              <span className="text-[10.5px] font-mono">
                <span className="text-emerald-400">+{additions}</span>{' '}
                <span className="text-rose-400">-{deletions}</span>
              </span>
            )}
          </button>
        )}
        <button
          onClick={onOpenFiles}
          className="w-full px-2 py-1.5 rounded-lg hover:bg-ide-hover flex items-center gap-2 text-[12.5px] text-ide-text"
        >
          <FolderOpen className="w-3.5 h-3.5 text-ide-muted" />
          {isKnowledge ? 'Folders' : 'Files'}
        </button>
        {!isKnowledge && (
          <button
            onClick={onOpenTerminal}
            className="w-full px-2 py-1.5 rounded-lg hover:bg-ide-hover flex items-center gap-2 text-[12.5px] text-ide-text"
          >
            <Terminal className="w-3.5 h-3.5 text-ide-muted" />
            Terminal
          </button>
        )}
        <button
          onClick={onOpenBrowser}
          className="w-full px-2 py-1.5 rounded-lg hover:bg-ide-hover flex items-center gap-2 text-[12.5px] text-ide-text"
        >
          <Globe className="w-3.5 h-3.5 text-ide-muted" />
          Browser
        </button>
        <button
          onClick={onOpenPlugins}
          className="w-full px-2 py-1.5 rounded-lg hover:bg-ide-hover flex items-center justify-between text-[12.5px] text-ide-text"
        >
          <span className="flex items-center gap-2">
            <Puzzle className="w-3.5 h-3.5 text-ide-muted" />
            Plugins
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-ide-muted" />
        </button>
      </div>

      {/* Subagents */}
      {showSubagents && subagents.length > 0 && (
        <div className="pt-2 mt-1 border-t border-ide-border">
          <div className="px-2 pb-1 text-[11px] font-medium text-ide-muted flex items-center gap-1.5">
            <span>Subagents</span>
            <span className="text-[10px] opacity-75">{subagents.length}</span>
          </div>
          <div className="space-y-0.5">
            {subagents.slice(0, 4).map((s) => (
              <div key={s.id} className="px-2 py-1 rounded-md hover:bg-ide-hover flex items-center gap-2 text-[12px]">
                {s.status === 'running' ? (
                  <Loader2 className="w-3 h-3 animate-spin text-ide-accent shrink-0" />
                ) : (
                  <Bot className="w-3.5 h-3.5 text-ide-muted shrink-0" />
                )}
                <span className="truncate text-ide-text/90">{s.role}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Artifacts */}
      {showArtifacts && artifacts.length > 0 && (
        <div className="pt-2 mt-1 border-t border-ide-border">
          <div className="px-2 pb-1 text-[11px] font-medium text-ide-muted flex items-center gap-1.5">
            <span>Artifacts</span>
            <span className="text-[10px] opacity-75">{artifacts.length}</span>
          </div>
          <div className="space-y-0.5">
            {artifacts.slice(0, 5).map((art) => (
              <button
                key={art.id}
                onClick={() => onOpenArtifact(art)}
                className="w-full px-2 py-1.5 rounded-md hover:bg-ide-hover flex items-center gap-2 text-[12px] text-left text-ide-text/90"
              >
                {iconForArtifact(art)}
                <span className="truncate">{art.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Modified Files */}
      {showModified && modifiedFiles.length > 0 && (
        <div className="pt-2 mt-1 border-t border-ide-border">
          <div className="px-2 pb-1 text-[11px] font-medium text-ide-muted">
            {language === 'vi' ? 'Tệp đã sửa' : 'Modified Files'} {modifiedFiles.length}
          </div>
          <div className="space-y-0.5">
            {modifiedFiles.slice(0, 6).map((fp) => (
              <button
                key={fp}
                onClick={() => onOpenFile(fp)}
                className="w-full px-2 py-1 rounded-md hover:bg-ide-hover flex items-center gap-2 text-[11.5px] text-left text-ide-text/85"
              >
                <FileText className="w-3 h-3 text-ide-muted shrink-0" />
                <span className="truncate">{fp.split(/[\\/]/).pop()}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
