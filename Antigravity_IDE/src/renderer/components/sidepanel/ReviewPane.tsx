import React, { useEffect, useState, useCallback } from 'react';
import {
  ChevronDown,
  Plus,
  Minus,
  RotateCcw,
  Check,
  MessageSquare,
  Upload,
  RefreshCw,
} from 'lucide-react';
import { DiffLineComment, GitDiffFile, LangCode } from '@shared/types';
import { basename } from '../../stores/ideStore';

interface ReviewPaneProps {
  language: LangCode;
  onAddLineComment: (comment: DiffLineComment) => void;
}

const STATUS_BADGE_COLOR: Record<string, string> = {
  M: 'text-amber-400',
  A: 'text-emerald-400',
  U: 'text-emerald-400',
  D: 'text-rose-400',
  R: 'text-sky-400',
};

export const ReviewPane: React.FC<ReviewPaneProps> = ({ language, onAddLineComment }) => {
  const [mode, setMode] = useState<'uncommitted' | 'branch'>('uncommitted');
  const [isRepo, setIsRepo] = useState(true);
  const [branch, setBranch] = useState('');
  const [files, setFiles] = useState<GitDiffFile[]>([]);
  const [totalAdd, setTotalAdd] = useState(0);
  const [totalDel, setTotalDel] = useState(0);
  const [loading, setLoading] = useState(false);

  const [commitOpen, setCommitOpen] = useState(false);
  const [commitMsg, setCommitMsg] = useState('');
  const [includeUnstaged, setIncludeUnstaged] = useState(true);
  const [notice, setNotice] = useState('');

  const [commentTarget, setCommentTarget] = useState<{ filePath: string; lineNumber: number; lineContent: string } | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await window.antigravity.git.detailedDiff(mode);
      setIsRepo(res.isRepo);
      setBranch(res.branch);
      setFiles(res.files);
      setTotalAdd(res.totalAdditions);
      setTotalDel(res.totalDeletions);
    } finally {
      setLoading(false);
    }
  }, [mode]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const staged = files.filter((f) => f.staged);
  const unstaged = files.filter((f) => !f.staged);

  const submitCommit = async (amend = false) => {
    const res = await window.antigravity.git.commitWithOptions(commitMsg, {
      amend,
      includeUnstaged: includeUnstaged || staged.length === 0,
    });
    if (res.ok) {
      setCommitMsg('');
      setCommitOpen(false);
      setNotice(language === 'vi' ? 'Đã Commit thành công!' : 'Committed!');
      await refresh();
    } else {
      setNotice(res.error || 'Commit failed');
    }
    setTimeout(() => setNotice(''), 3000);
  };

  const renderHunkLines = (file: GitDiffFile) => {
    const rawLines = file.hunks.split(/\r?\n/);
    let lineNo = 0;
    return rawLines.map((line, i) => {
      if (line.startsWith('@@')) {
        const m = line.match(/\+(\d+)/);
        if (m) lineNo = Number(m[1]) - 1;
        return (
          <div key={i} className="px-3 py-0.5 bg-ide-panel/60 text-ide-muted text-[11px] font-mono">
            {line}
          </div>
        );
      }
      if (line.startsWith('---') || line.startsWith('+++') || line.startsWith('diff ') || line.startsWith('index ')) {
        return null;
      }
      const isAdd = line.startsWith('+');
      const isDel = line.startsWith('-');
      if (!isDel) lineNo++;
      const currentLine = lineNo;
      const isCommenting =
        commentTarget?.filePath === file.path && commentTarget?.lineNumber === currentLine;

      return (
        <div key={i}>
          <div
            className={`group flex items-start font-mono text-[12px] leading-5 px-2 ${
              isAdd
                ? 'bg-emerald-500/15 text-emerald-200'
                : isDel
                ? 'bg-rose-500/15 text-rose-200'
                : 'text-ide-text/85 hover:bg-ide-hover/40'
            }`}
          >
            <button
              onClick={() => {
                setCommentTarget({ filePath: file.path, lineNumber: currentLine, lineContent: line.slice(1) });
                setCommentDraft('');
              }}
              className="opacity-0 group-hover:opacity-100 w-4 h-5 flex items-center justify-center text-ide-accent hover:bg-ide-accent/20 rounded mr-1 shrink-0"
              title="Add line comment"
            >
              +
            </button>
            <span className="w-8 text-right pr-2 text-ide-muted/70 select-none shrink-0 text-[11px]">
              {isDel ? '' : currentLine}
            </span>
            <span className="whitespace-pre-wrap break-all flex-1">{line}</span>
          </div>
          {isCommenting && (
            <div className="p-2 bg-ide-panel border-y border-ide-accent/50 flex flex-col gap-1.5">
              <div className="text-[11px] text-ide-accent flex items-center gap-1">
                <MessageSquare className="w-3 h-3" /> Comment on {basename(file.path)}:{currentLine}
              </div>
              <textarea
                autoFocus
                rows={2}
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder={language === 'vi' ? 'Ghi chú để gửi cho Agent...' : 'Feedback to attach to next prompt...'}
                className="w-full p-2 rounded bg-ide-bg border border-ide-border text-[12px] outline-none resize-none selectable"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  onClick={() => setCommentTarget(null)}
                  className="px-2.5 py-1 rounded bg-ide-bg border border-ide-border text-[11px]"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (!commentDraft.trim()) return;
                    onAddLineComment({
                      id: `cmt-${Date.now()}`,
                      filePath: file.path,
                      lineNumber: currentLine,
                      lineContent: commentTarget.lineContent,
                      comment: commentDraft.trim(),
                    });
                    setCommentTarget(null);
                    setCommentDraft('');
                  }}
                  className="px-2.5 py-1 rounded bg-ide-accent text-black font-medium text-[11px]"
                >
                  Add Comment
                </button>
              </div>
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="h-full w-full flex flex-col bg-ide-editor overflow-hidden">
      {/* Top Review Toolbar — exact match to ref_review.png */}
      <div className="h-11 px-3 border-b border-ide-border bg-ide-sidebar flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-[13px] font-semibold text-ide-text">Review</span>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'uncommitted' | 'branch')}
            className="h-7 px-2 rounded-lg bg-ide-panel border border-ide-border text-[12px] text-ide-text outline-none"
          >
            <option value="uncommitted">Uncommitted</option>
            <option value="branch">Branch</option>
          </select>
          <span className="text-[11.5px] font-mono">
            <span className="text-emerald-400">+{totalAdd}</span>{' '}
            <span className="text-rose-400">-{totalDel}</span>
          </span>
          {notice && <span className="text-[11px] text-ide-accent truncate">{notice}</span>}
        </div>

        <div className="flex items-center gap-1.5 relative">
          <button
            onClick={refresh}
            className="p-1.5 rounded-lg hover:bg-ide-hover text-ide-muted hover:text-ide-text"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {isRepo && (
            <div className="flex rounded-full overflow-hidden bg-blue-500 text-white">
              <button
                onClick={() => setCommitOpen((v) => !v)}
                className="px-3.5 h-7 text-[12px] font-medium hover:bg-blue-600"
              >
                Commit
              </button>
              <button
                onClick={async () => {
                  const res = await window.antigravity.git.push();
                  setNotice(res.ok ? 'Pushed!' : res.error || 'Push failed');
                  setTimeout(() => setNotice(''), 3000);
                }}
                className="px-2 h-7 border-l border-blue-400/50 hover:bg-blue-600 flex items-center"
                title="Push to origin"
              >
                <Upload className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {commitOpen && (
            <div className="absolute right-0 top-10 z-50 w-72 bg-ide-panel border border-ide-border rounded-xl shadow-2xl p-3 space-y-2.5">
              <div className="text-[12px] font-semibold">
                Commit {files.length} change(s) to <span className="text-ide-accent">{branch || 'HEAD'}</span>
              </div>
              <label className="flex items-center gap-2 text-[11.5px] text-ide-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeUnstaged}
                  onChange={(e) => setIncludeUnstaged(e.target.checked)}
                />
                Include unstaged changes
              </label>
              <textarea
                rows={2}
                value={commitMsg}
                onChange={(e) => setCommitMsg(e.target.value)}
                placeholder="Describe your changes..."
                className="w-full p-2 rounded-lg bg-ide-bg border border-ide-border text-[12px] outline-none resize-none selectable"
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  onClick={() => setCommitOpen(false)}
                  className="px-2.5 py-1 rounded-lg bg-ide-bg border border-ide-border text-[11.5px]"
                >
                  Cancel
                </button>
                <button
                  onClick={() => submitCommit(true)}
                  className="px-2.5 py-1 rounded-lg bg-ide-bg border border-ide-border text-[11.5px]"
                >
                  Amend
                </button>
                <button
                  onClick={() => submitCommit(false)}
                  className="px-3 py-1 rounded-lg bg-blue-500 text-white text-[11.5px] font-medium"
                >
                  Commit
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {!isRepo ? (
        <div className="flex-1 flex items-center justify-center text-ide-muted text-[13px]">
          {language === 'vi'
            ? 'Thư mục dự án này chưa khởi tạo Git repository.'
            : 'This project folder is not a Git repository.'}
        </div>
      ) : files.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-ide-muted text-[13px] gap-2">
          <Check className="w-6 h-6 text-emerald-400" />
          <span>{language === 'vi' ? 'Không có thay đổi nào chưa commit.' : 'Working tree is clean.'}</span>
        </div>
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Diff Stream */}
          <div className="flex-1 overflow-y-auto divide-y divide-ide-border selectable">
            {files.map((file, idx) => (
              <div key={`${file.path}-${file.staged}-${idx}`} id={`diff-${idx}`}>
                <div className="px-3 py-2 bg-ide-sidebar/90 flex items-center justify-between gap-2 sticky top-0 z-10 border-b border-ide-border">
                  <div className="flex items-center gap-2 min-w-0 text-[12px]">
                    <span className={`font-mono font-bold ${STATUS_BADGE_COLOR[file.status] || 'text-ide-muted'}`}>
                      {file.status}
                    </span>
                    <span className="font-medium text-ide-text truncate">{basename(file.path)}</span>
                    <span className="text-[11px] text-ide-muted truncate">{file.path}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[11px]">
                    {file.staged && (
                      <span className="px-1.5 py-0.5 rounded bg-ide-panel border border-ide-border text-[10px] text-ide-muted">
                        Staged
                      </span>
                    )}
                    <span className="font-mono">
                      <span className="text-emerald-400">+{file.additions}</span>{' '}
                      <span className="text-rose-400">-{file.deletions}</span>
                    </span>
                  </div>
                </div>
                <div className="bg-ide-editor">{renderHunkLines(file)}</div>
              </div>
            ))}
          </div>

          {/* Right File List Sidebar */}
          <div className="w-56 border-l border-ide-border bg-ide-sidebar p-2 overflow-y-auto shrink-0 space-y-3">
            {staged.length > 0 && (
              <div>
                <div className="px-1.5 mb-1 text-[11px] font-medium text-ide-muted">Staged Changes</div>
                {staged.map((f) => (
                  <div
                    key={`st-${f.path}`}
                    className="group px-2 py-1 rounded-md hover:bg-ide-hover flex items-center justify-between gap-1 text-[11.5px]"
                  >
                    <span className="truncate flex-1">{basename(f.path)}</span>
                    <button
                      onClick={async () => {
                        await window.antigravity.git.unstageFile(f.path);
                        refresh();
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-amber-400"
                      title="Unstage"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className={`font-mono font-bold ${STATUS_BADGE_COLOR[f.status]}`}>{f.status}</span>
                  </div>
                ))}
              </div>
            )}
            {unstaged.length > 0 && (
              <div>
                <div className="px-1.5 mb-1 text-[11px] font-medium text-ide-muted">Changes</div>
                {unstaged.map((f) => (
                  <div
                    key={`un-${f.path}`}
                    className="group px-2 py-1 rounded-md hover:bg-ide-hover flex items-center justify-between gap-1 text-[11.5px]"
                  >
                    <span className="truncate flex-1">{basename(f.path)}</span>
                    <button
                      onClick={async () => {
                        await window.antigravity.git.stageFile(f.path);
                        refresh();
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-emerald-400"
                      title="Stage"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    <button
                      onClick={async () => {
                        await window.antigravity.git.discardFile(f.path, f.status);
                        refresh();
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-rose-400"
                      title="Discard"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                    <span className={`font-mono font-bold ${STATUS_BADGE_COLOR[f.status]}`}>{f.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
