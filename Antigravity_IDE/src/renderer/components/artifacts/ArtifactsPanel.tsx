import React, { useState } from 'react';
import {
  FileText,
  Camera,
  GitCompare,
  FlaskConical,
  CheckCircle2,
  XCircle,
  Trash2,
  Layers,
  Play,
} from 'lucide-react';
import { ArtifactRecord, ArtifactType, LangCode } from '@shared/types';
import { formatTimeShort } from '../../stores/ideStore';

interface ArtifactsPanelProps {
  artifacts: ArtifactRecord[];
  language: LangCode;
  onUpdateStatus: (id: string, status: ArtifactRecord['status']) => void;
  onDelete: (id: string) => void;
  onProceedPlan: (art: ArtifactRecord) => void;
}

const FILTERS: Array<{ id: 'all' | ArtifactType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'plan', label: 'Plans' },
  { id: 'diff', label: 'Diffs' },
  { id: 'screenshot', label: 'Screenshots' },
  { id: 'test_result', label: 'Tests' },
  { id: 'summary', label: 'Summaries' },
];

export const ArtifactsPanel: React.FC<ArtifactsPanelProps> = ({
  artifacts,
  language,
  onUpdateStatus,
  onDelete,
  onProceedPlan,
}) => {
  const [filter, setFilter] = useState<'all' | ArtifactType>('all');
  const [selectedId, setSelectedId] = useState<string | null>(artifacts[0]?.id || null);

  const filtered = filter === 'all' ? artifacts : artifacts.filter((a) => a.type === filter);
  const selected = filtered.find((a) => a.id === selectedId) || filtered[0] || null;

  const iconFor = (type: ArtifactType) => {
    switch (type) {
      case 'screenshot':
      case 'browser_preview':
        return <Camera className="w-3.5 h-3.5 text-ide-accent" />;
      case 'diff':
        return <GitCompare className="w-3.5 h-3.5 text-ide-warning" />;
      case 'test_result':
        return <FlaskConical className="w-3.5 h-3.5 text-ide-success" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-ide-info" />;
    }
  };

  return (
    <div className="h-full w-full flex bg-ide-editor overflow-hidden">
      {/* Left List */}
      <div className="w-72 border-r border-ide-border bg-ide-sidebar flex flex-col shrink-0">
        <div className="p-2.5 border-b border-ide-border flex items-center gap-2">
          <Layers className="w-4 h-4 text-ide-accent" />
          <span className="text-[12px] font-semibold">Artifacts ({filtered.length})</span>
        </div>
        <div className="px-2 py-1.5 flex flex-wrap gap-1 border-b border-ide-border">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-2 py-0.5 rounded text-[10px] border ${
                filter === f.id
                  ? 'bg-ide-accent text-black border-ide-accent font-medium'
                  : 'bg-ide-panel border-ide-border text-ide-muted hover:text-ide-text'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {filtered.length === 0 ? (
            <div className="p-4 text-[11px] text-ide-muted text-center">
              {language === 'vi'
                ? 'Chưa có Artifact nào. Khi AI lập kế hoạch, sửa file, chạy test hoặc chụp ảnh trình duyệt, kết quả sẽ xuất hiện ở đây.'
                : 'No artifacts yet. Agent plans, diffs, test runs, and browser screenshots appear here.'}
            </div>
          ) : (
            filtered.map((a) => (
              <button
                key={a.id}
                onClick={() => setSelectedId(a.id)}
                className={`w-full text-left p-2 rounded border ${
                  selected?.id === a.id
                    ? 'bg-ide-panel border-ide-accent'
                    : 'bg-transparent border-transparent hover:bg-ide-hover'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {iconFor(a.type)}
                  <span className="text-[12px] font-medium truncate flex-1">{a.title}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-ide-muted">
                  <span className="uppercase">{a.type}</span>
                  <span>{formatTimeShort(a.createdAt)}</span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Detail Viewer */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden selectable">
        {!selected ? (
          <div className="h-full flex items-center justify-center text-ide-muted text-[12px]">
            {language === 'vi' ? 'Chọn một Artifact để xem chi tiết' : 'Select an artifact to inspect'}
          </div>
        ) : (
          <>
            <div className="px-4 py-2.5 border-b border-ide-border bg-ide-sidebar flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {iconFor(selected.type)}
                  <h3 className="text-[13px] font-semibold truncate">{selected.title}</h3>
                  <span className="px-1.5 py-0.5 rounded bg-ide-panel border border-ide-border text-[10px] uppercase text-ide-muted">
                    {selected.status}
                  </span>
                </div>
                <div className="text-[11px] text-ide-muted truncate mt-0.5">{selected.summary}</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {selected.type === 'plan' && (
                  <button
                    onClick={() => onProceedPlan(selected)}
                    className="px-2.5 py-1 rounded bg-ide-accent text-black font-medium text-[11px] flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" /> {language === 'vi' ? 'Thực thi Plan' : 'Proceed'}
                  </button>
                )}
                <button
                  onClick={() => onUpdateStatus(selected.id, 'approved')}
                  className="p-1.5 rounded bg-ide-panel border border-ide-border hover:border-ide-success text-ide-success"
                  title="Approve"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onUpdateStatus(selected.id, 'rejected')}
                  className="p-1.5 rounded bg-ide-panel border border-ide-border hover:border-ide-danger text-ide-danger"
                  title="Reject"
                >
                  <XCircle className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onDelete(selected.id)}
                  className="p-1.5 rounded bg-ide-panel border border-ide-border hover:border-ide-danger text-ide-muted hover:text-ide-danger"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {selected.imageDataUrl && (
                <img
                  src={selected.imageDataUrl}
                  alt={selected.title}
                  className="max-w-full rounded border border-ide-border mb-4"
                />
              )}
              <pre className="whitespace-pre-wrap text-[12px] font-mono text-ide-text leading-relaxed bg-ide-panel border border-ide-border rounded-md p-3">
                {selected.content}
              </pre>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
