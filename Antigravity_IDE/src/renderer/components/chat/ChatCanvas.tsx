import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Plus,
  ChevronDown,
  ChevronRight,
  Lock,
  ShieldCheck,
  ShieldAlert,
  Info,
  Zap,
  ArrowUp,
  ArrowDown,
  Square,
  Copy,
  GitFork,
  FileText,
  BookOpen,
  FileDiff,
  Wrench,
  Check,
  X,
  AlertTriangle,
  Loader2,
  FolderOpen,
  Paperclip,
  Globe,
  Terminal,
  Sparkles,
  CheckCircle2,
  MessageSquare,
  Edit3,
  RotateCcw,
  Pause,
  Play,
  Circle,
  Quote,
} from 'lucide-react';
import {
  AgentRecord,
  ArtifactRecord,
  ChatAttachment,
  DiffLineComment,
  ExecutionPolicy,
  FileNode,
  LangCode,
  ModelInfo,
  ProviderId,
} from '@shared/types';
import { basename } from '../../utils/paths';
import { MarkdownView } from './MarkdownView';

const SLASH_COMMANDS = [
  { cmd: '/plan', descVi: 'Lập kế hoạch triển khai chi tiết trước khi sửa code', descEn: 'Create an implementation plan before editing' },
  { cmd: '/goal', descVi: 'Tự hành bền bỉ (tối đa 20 bước) & tự kiểm thử đến khi hoàn tất', descEn: 'Persistent autonomous execution with verification' },
  { cmd: '/compact', descVi: 'Tóm gọn lịch sử hội thoại dài để giải phóng bộ nhớ ngữ cảnh', descEn: 'Summarize older messages to free context window' },
  { cmd: '/clear', descVi: 'Xóa sạch tin nhắn trong cuộc hội thoại hiện tại', descEn: 'Clear messages in current conversation' },
  { cmd: '/review', descVi: 'Mở bảng Review xem diff Git hiện tại', descEn: 'Open Review pane for Git diffs' },
  { cmd: '/browser', descVi: 'Mở trình duyệt tích hợp kiểm tra web/app', descEn: 'Open built-in browser to inspect app' },
  { cmd: '/terminal', descVi: 'Mở Terminal PowerShell / CMD tích hợp', descEn: 'Open integrated PowerShell / CMD terminal' },
  { cmd: '/automation', descVi: 'Mở trang tạo lịch chạy tự động', descEn: 'Open Automations scheduler' },
  { cmd: '/fork', descVi: 'Nhân bản cuộc trò chuyện hiện tại', descEn: 'Fork current conversation' },
  { cmd: '/export', descVi: 'Xuất hội thoại hiện tại ra file Markdown (.md)', descEn: 'Export conversation to Markdown (.md)' },
  { cmd: '/image', descVi: 'Mở xưởng tạo ảnh offline DreamShaper 8', descEn: 'Open DreamShaper 8 image generator' },
];

const POLICY_LABELS: Record<ExecutionPolicy, { en: string; descVi: string; descEn: string }> = {
  'request-review': {
    en: 'Request Review',
    descVi: 'Hỏi duyệt trước khi chạy lệnh hoặc xóa file',
    descEn: 'Ask before risky terminal commands or deletes',
  },
  auto: {
    en: 'Auto',
    descVi: 'Tự chạy lệnh an toàn, chỉ hỏi với thao tác nguy hiểm',
    descEn: 'Auto-run safe steps, pause on destructive actions',
  },
  turbo: {
    en: 'Turbo',
    descVi: 'Chạy mọi lệnh không có hạn chế.',
    descEn: 'Run all commands without restrictions.',
  },
  'plan-only': {
    en: 'Plan Only',
    descVi: 'Chỉ lập kế hoạch, không sửa tệp trực tiếp',
    descEn: 'Draft Implementation Plan without editing files',
  },
};

const VALID_CLIENT_TOOLS = new Set([
  'read_file',
  'write_file',
  'edit_file',
  'delete_file',
  'list_directory',
  'search_files',
  'execute_terminal',
  'run_tests',
  'inspect_project',
  'open_browser',
  'capture_screenshot',
  'spawn_subagent',
]);

function sanitizeDisplayText(raw: string): string {
  let text = raw || '';
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
  text = text.replace(/<plan>[\s\S]*?<\/plan>/gi, '');
  text = text.replace(/<steps>[\s\S]*?<\/steps>/gi, '');
  text = text.replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '');
  text = text.replace(/```(?:json)?\s*\{\s*"tool"\s*:\s*"[a-z_]+"[\s\S]*?\}\s*```/gi, '');
  text = text.replace(/\{\s*"tool"\s*:\s*"([a-z_]+)"(?:\s*,\s*"args"\s*:\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})?\s*\}/gi, (full, tName) =>
    VALID_CLIENT_TOOLS.has(tName) ? '' : full
  );
  text = text.replace(/<\/?(?:think|plan|steps|tool_call)>/gi, '');
  return text.replace(/\n{3,}/g, '\n\n').trim();
}

function normalizePolicy(p?: string): ExecutionPolicy {
  if (p === 'always-proceed' || p === 'turbo') return 'turbo';
  if (p === 'auto') return 'auto';
  if (p === 'plan-only') return 'plan-only';
  return 'request-review';
}

function flattenFiles(nodes: FileNode[], out: FileNode[] = []): FileNode[] {
  for (const n of nodes) {
    if (!n.isDirectory) out.push(n);
    if (n.children) flattenFiles(n.children, out);
  }
  return out;
}

interface ChatCanvasProps {
  conversation: AgentRecord | null;
  conversations: AgentRecord[];
  artifacts: ArtifactRecord[];
  models: ModelInfo[];
  workspaceRoot: string;
  fileTree: FileNode[];
  language: LangCode;
  overviewSlot?: React.ReactNode;
  reviewComments: DiffLineComment[];
  onClearReviewComment: (id: string) => void;
  onSendMessage: (
    content: string,
    opts: {
      attachments: ChatAttachment[];
      provider: ProviderId;
      model: string;
      executionPolicy: ExecutionPolicy;
      goalMode?: boolean;
    }
  ) => void;
  onEditAndResend: (
    messageId: string,
    newContent: string,
    opts: { provider: ProviderId; model: string; executionPolicy: ExecutionPolicy }
  ) => void;
  onCompact: () => void;
  onClearMessages: () => void;
  onExportMarkdown: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onResolveApproval: (approvalId: string, approved: boolean) => void;
  onOpenArtifact: (art: ArtifactRecord) => void;
  onProceedPlan: (art: ArtifactRecord) => void;
  onOpenReview: () => void;
  onOpenFiles: () => void;
  onOpenTerminal: (initialCmd?: string) => void;
  onOpenBrowser: (url?: string) => void;
  onOpenAutomations: () => void;
  onOpenPlugins: () => void;
  onPickFolder: () => void;
  onForkAt: (msgIdx: number) => void;
  onOpenCodeSnippet: (code: string, lang: string) => void;
  onSaveCodeToFile: (code: string, lang: string) => void;
  onPreviewHtmlSnippet: (html: string) => void;
  defaultProvider: ProviderId;
  defaultModel: string;
  defaultPolicy: ExecutionPolicy;
  draftInjection?: string | null;
  onClearDraftInjection: () => void;
  compact?: boolean;
}

export const ChatCanvas: React.FC<ChatCanvasProps> = ({
  conversation,
  conversations,
  artifacts,
  models,
  workspaceRoot,
  fileTree,
  language,
  overviewSlot,
  reviewComments,
  onClearReviewComment,
  onSendMessage,
  onEditAndResend,
  onCompact,
  onClearMessages,
  onExportMarkdown,
  onPause,
  onResume,
  onStop,
  onResolveApproval,
  onOpenArtifact,
  onProceedPlan,
  onOpenReview,
  onOpenTerminal,
  onOpenBrowser,
  onOpenAutomations,
  onOpenPlugins,
  onPickFolder,
  onForkAt,
  onOpenCodeSnippet,
  onSaveCodeToFile,
  onPreviewHtmlSnippet,
  defaultProvider,
  defaultModel,
  defaultPolicy,
  draftInjection,
  onClearDraftInjection,
  compact = false,
}) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [provider, setProvider] = useState<ProviderId>(conversation?.provider || defaultProvider);
  const [model, setModel] = useState<string>(conversation?.model || defaultModel);
  const [policy, setPolicy] = useState<ExecutionPolicy>(normalizePolicy(conversation?.executionPolicy || defaultPolicy));

  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [policyMenuOpen, setPolicyMenuOpen] = useState(false);
  const [expandedWorked, setExpandedWorked] = useState<Set<string>>(new Set());
  const [stepsExpanded, setStepsExpanded] = useState(true);
  const [slashIdx, setSlashIdx] = useState(0);
  const [mentionIdx, setMentionIdx] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (conversation) {
      setProvider(conversation.provider);
      setModel(conversation.model);
      setPolicy(normalizePolicy(conversation.executionPolicy || defaultPolicy));
      setEditingMsgId(null);
    }
  }, [conversation?.id, defaultPolicy]);

  useEffect(() => {
    if (draftInjection) {
      setInput((prev) => (prev ? `${prev}\n\n${draftInjection}` : draftInjection));
      onClearDraftInjection();
      textareaRef.current?.focus();
    }
  }, [draftInjection, onClearDraftInjection]);

  // Smooth auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(168, Math.max(24, el.scrollHeight))}px`;
  }, [input]);

  const scrollToBottom = () => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [conversation?.messages.length, conversation?.state]);

  // Global Ctrl+L to quote any selected text into composer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
        const sel = window.getSelection()?.toString().trim();
        if (sel) {
          e.preventDefault();
          const quoted = sel
            .split('\n')
            .map((l) => `> ${l}`)
            .join('\n');
          setInput((prev) => (prev ? `${prev}\n\n${quoted}\n` : `${quoted}\n`));
          textareaRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const busy = Boolean(
    conversation &&
      ['working', 'planning', 'running_tools', 'waiting_approval', 'reviewing', 'paused'].includes(conversation.state)
  );
  const isPaused = conversation?.state === 'paused';

  const showSlash = input.startsWith('/') && !input.includes(' ');
  const slashMatches = useMemo(
    () =>
      showSlash
        ? SLASH_COMMANDS.filter((c) => c.cmd.toLowerCase().startsWith(input.toLowerCase()))
        : [],
    [input, showSlash]
  );

  const atMatch = useMemo(() => {
    const m = input.match(/(?:^|\s)@([^\s]*)$/);
    return m ? m[1] : null;
  }, [input]);
  const allFiles = useMemo(() => flattenFiles(fileTree), [fileTree]);
  const mentionMatches = useMemo(() => {
    if (atMatch === null) return [];
    const q = atMatch.toLowerCase();
    const fileItems = allFiles
      .filter((f) => f.name.toLowerCase().includes(q) || f.relativePath.toLowerCase().includes(q))
      .slice(0, 7)
      .map((f) => ({ kind: 'file' as const, label: f.name, detail: f.relativePath, insert: `@${f.relativePath}` }));
    const convItems = conversations
      .filter((c) => c.id !== conversation?.id && (c.name || '').toLowerCase().includes(q))
      .slice(0, 3)
      .map((c) => ({
        kind: 'conv' as const,
        label: c.name,
        detail: language === 'vi' ? 'Hội thoại trước' : 'Conversation',
        insert: `[Context from "${c.name}": ${c.task || ''}]`,
      }));
    return [...fileItems, ...convItems];
  }, [atMatch, allFiles, conversations, conversation?.id, language]);

  const closeMenus = () => {
    setPlusMenuOpen(false);
    setModelMenuOpen(false);
    setPolicyMenuOpen(false);
  };

  const handleAttach = async () => {
    closeMenus();
    const picked = await window.antigravity.fs.pickFiles();
    if (picked.length > 0) setAttachments((prev) => [...prev, ...picked]);
  };

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed && attachments.length === 0 && reviewComments.length === 0) return;

    if (trimmed === '/review') {
      setInput('');
      onOpenReview();
      return;
    }
    if (trimmed === '/browser') {
      setInput('');
      onOpenBrowser();
      return;
    }
    if (trimmed === '/terminal') {
      setInput('');
      onOpenTerminal();
      return;
    }
    if (trimmed === '/automation') {
      setInput('');
      onOpenAutomations();
      return;
    }
    if (trimmed === '/image') {
      setInput('');
      onOpenPlugins();
      return;
    }
    if (trimmed === '/compact') {
      setInput('');
      onCompact();
      return;
    }
    if (trimmed === '/clear') {
      setInput('');
      onClearMessages();
      return;
    }
    if (trimmed === '/export') {
      setInput('');
      onExportMarkdown();
      return;
    }
    if (trimmed === '/fork' && conversation) {
      setInput('');
      onForkAt(conversation.messages.length - 1);
      return;
    }

    let finalPrompt = trimmed;
    if (reviewComments.length > 0) {
      const commentBlock = reviewComments
        .map((c) => `- ${c.filePath} (line ${c.lineNumber}: \`${c.lineContent.trim()}\`): ${c.comment}`)
        .join('\n');
      finalPrompt = `[Inline Review Comments]\n${commentBlock}\n\n${finalPrompt || 'Please address these review comments.'}`;
      reviewComments.forEach((c) => onClearReviewComment(c.id));
    }

    let nextPolicy = policy;
    const isGoal = trimmed.toLowerCase().startsWith('/goal');
    if (trimmed.startsWith('/plan')) {
      nextPolicy = 'plan-only';
      finalPrompt = finalPrompt.replace(/^\/plan\s*/i, '') || 'Draft an implementation plan for this project.';
    }

    onSendMessage(finalPrompt, {
      attachments,
      provider,
      model,
      executionPolicy: nextPolicy,
      goalMode: isGoal,
    });
    setInput('');
    setAttachments([]);
    closeMenus();
  };

  const handleDropFiles = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;
    const loaded: ChatAttachment[] = [];
    for (const f of files) {
      const fp = (f as File & { path?: string }).path;
      if (fp) {
        const res = await window.antigravity.fs.readFile(fp);
        if (res.ok) {
          loaded.push({
            id: `drop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: res.name,
            path: res.path,
            kind: res.kind === 'image' ? 'image' : res.kind === 'doc' ? 'doc' : 'code',
            mimeType: res.mimeType,
            dataUrl: res.dataUrl,
            base64: res.dataUrl ? res.dataUrl.split(',')[1] : undefined,
            textContent: res.kind !== 'image' ? res.content.slice(0, 20000) : undefined,
          });
        }
      }
    }
    if (loaded.length > 0) setAttachments((prev) => [...prev, ...loaded]);
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData.items);
    for (const it of items) {
      if (it.type.startsWith('image/')) {
        const file = it.getAsFile();
        if (!file) continue;
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          setAttachments((prev) => [
            ...prev,
            {
              id: `paste-${Date.now()}`,
              name: `screenshot-${Date.now()}.png`,
              kind: 'image',
              mimeType: file.type,
              dataUrl,
              base64: dataUrl.split(',')[1] || '',
            },
          ]);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const toggleWorked = (id: string) => {
    setExpandedWorked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyMessage = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600);
  };

  const modelGroups = Array.from(new Set(models.map((m) => m.provider)));
  const activeModelObj = models.find((m) => m.id === model && m.provider === provider);
  const convMessages = conversation?.messages.filter((m) => m.role !== 'tool') || [];
  const rawConvArtifacts = artifacts.filter((a) => !conversation || !a.agentId || a.agentId === conversation.id);
  const seenPlan = new Set<string>();
  const convArtifacts = rawConvArtifacts.filter((a) => {
    if (a.type !== 'plan') return true;
    const key = a.agentId || 'global';
    if (seenPlan.has(key)) return false;
    seenPlan.add(key);
    return true;
  });

  const activeSteps = conversation?.steps || [];

  return (
    <div
      className="flex-1 flex min-w-0 h-full bg-ide-editor relative overflow-hidden"
      onClick={closeMenus}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={handleDropFiles}
    >
      {isDraggingFile && (
        <div className="absolute inset-0 z-50 bg-ide-text/5 border-2 border-dashed border-ide-text/50 flex items-center justify-center pointer-events-none">
          <div className="px-4 py-2 rounded-xl bg-ide-panel border border-ide-border text-[13px] font-medium">
            {language === 'vi' ? 'Thả tệp hoặc ảnh vào để đính kèm' : 'Drop files or images to attach'}
          </div>
        </div>
      )}

      {/* Center Scrollable Conversation Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            setShowScrollBottom(el.scrollHeight - el.scrollTop - el.clientHeight > 180);
          }}
          className="flex-1 overflow-y-auto px-5 pt-6 pb-8 selectable"
        >
          <div className={`${compact ? 'max-w-full' : 'max-w-3xl'} mx-auto space-y-6`}>
            {convMessages.length === 0 ? (
              <div className="anim-fade-up pt-14 pb-8 flex flex-col items-center text-center gap-4">
                <img src="./logo.svg" alt="MinhPhe" className="w-12 h-12 rounded-2xl shadow-md border border-ide-border" />
                <div>
                  <h1 className="text-[22px] font-semibold tracking-tight text-ide-text">
                    {language === 'vi' ? 'Bạn muốn xây dựng điều gì?' : 'What would you like to build?'}
                  </h1>
                  <p className="text-[13px] text-ide-muted mt-1">
                    {workspaceRoot
                      ? `${language === 'vi' ? 'Dự án đang mở:' : 'Active project:'} ${basename(workspaceRoot)}`
                      : language === 'vi'
                      ? 'Chọn thư mục dự án hoặc trò chuyện ngay (100% cục bộ)'
                      : 'Open a project folder or start chatting locally'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-xl mt-3">
                  {[
                    {
                      title: language === 'vi' ? 'Tạo game / web hoàn chỉnh' : 'Build a game or web app',
                      sub: language === 'vi' ? 'Tự tạo file thật & xem ngay trong Browser' : 'Create real files & preview in Browser',
                      prompt: language === 'vi'
                        ? 'Tạo cho tôi game Flappy Bird hoàn chỉnh bằng HTML, CSS, JavaScript trong thư mục dự án hiện tại rồi mở Browser kiểm tra.'
                        : 'Build a complete Flappy Bird game with HTML, CSS, and JS in the active project and open the Browser to preview it.',
                    },
                    {
                      title: language === 'vi' ? 'Chế độ tự hành bền bỉ (/goal)' : 'Persistent Goal Mode (/goal)',
                      sub: language === 'vi' ? 'Tự viết code, chạy kiểm thử & sửa lỗi' : 'Implement, run tests & self-verify',
                      prompt: language === 'vi'
                        ? '/goal Kiểm tra cấu trúc dự án, hoàn thiện tính năng và tự chạy kiểm thử xác minh không còn lỗi.'
                        : '/goal Inspect the project, complete the implementation, and run verification checks until clean.',
                    },
                    {
                      title: language === 'vi' ? 'Đọc & phân tích tài liệu lớn' : 'Analyze docs & images',
                      sub: language === 'vi' ? 'PDF, DOCX, XLSX, PPTX, ảnh UI/OCR' : 'PDF, DOCX, XLSX, PPTX, UI screenshots',
                      prompt: language === 'vi'
                        ? 'Hãy đọc và lập bảng tóm tắt chi tiết toàn bộ tài liệu, bảng biểu hoặc hình ảnh có trong thư mục dự án này.'
                        : 'Read and create a structured summary table of all documents, spreadsheets, and images in this project folder.',
                    },
                    {
                      title: language === 'vi' ? 'Review thay đổi Git' : 'Review Git changes',
                      sub: language === 'vi' ? 'Xem diff theo dòng, bình luận & Commit' : 'Inspect diffs, comment lines & commit',
                      prompt: '/review',
                    },
                  ].map((card) => (
                    <button
                      key={card.title}
                      onClick={() => {
                        if (card.prompt === '/review') onOpenReview();
                        else {
                          setInput(card.prompt);
                          textareaRef.current?.focus();
                        }
                      }}
                      className="p-3.5 rounded-xl bg-ide-panel border border-ide-border hover:border-ide-muted hover:bg-ide-hover text-left active:scale-[0.99]"
                    >
                      <div className="text-[12.5px] font-medium text-ide-text">{card.title}</div>
                      <div className="text-[11px] text-ide-muted mt-0.5">{card.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              convMessages.map((m, idx) => {
                if (m.role === 'user') {
                  const isEditing = editingMsgId === m.id;
                  return (
                    <div key={m.id} className="group flex flex-col items-end gap-1 anim-fade-up">
                      {isEditing ? (
                        <div className="w-full max-w-[85%] rounded-2xl p-3 bg-ide-panel border border-ide-text/40 space-y-2">
                          <textarea
                            autoFocus
                            rows={3}
                            value={editingDraft}
                            onChange={(e) => setEditingDraft(e.target.value)}
                            className="w-full bg-transparent text-[13.5px] text-ide-text outline-none resize-none leading-6 selectable"
                          />
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setEditingMsgId(null)}
                              className="px-2.5 py-1 rounded-lg bg-ide-bg border border-ide-border text-[11.5px] text-ide-muted hover:text-ide-text"
                            >
                              {language === 'vi' ? 'Hủy' : 'Cancel'}
                            </button>
                            <button
                              onClick={() => {
                                if (!editingDraft.trim()) return;
                                onEditAndResend(m.id, editingDraft.trim(), { provider, model, executionPolicy: policy });
                                setEditingMsgId(null);
                              }}
                              className="px-3 py-1 rounded-lg btn-primary text-[11.5px] font-semibold"
                            >
                              {language === 'vi' ? 'Gửi lại' : 'Save & Resend'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="max-w-[82%] rounded-2xl px-4 py-2.5 bg-ide-panel border border-ide-border text-[13.5px] leading-relaxed text-ide-text">
                            {m.attachments && m.attachments.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-2">
                                {m.attachments.map((att) => (
                                  <span
                                    key={att.id}
                                    className="px-2 py-0.5 rounded-md bg-ide-bg border border-ide-border text-[11px] text-ide-text flex items-center gap-1"
                                  >
                                    <Paperclip className="w-3 h-3 text-ide-muted" /> {att.name}
                                  </span>
                                ))}
                              </div>
                            )}
                            <div className="whitespace-pre-wrap">{m.content}</div>
                          </div>
                          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 text-ide-muted pr-1 transition-opacity">
                            <button
                              onClick={() => copyMessage(m.id, m.content)}
                              className="p-1 rounded hover:bg-ide-hover hover:text-ide-text"
                              title="Copy"
                            >
                              {copiedId === m.id ? <Check className="w-3 h-3 text-ide-text" /> : <Copy className="w-3 h-3" />}
                            </button>
                            {!busy && (
                              <button
                                onClick={() => {
                                  setEditingMsgId(m.id);
                                  setEditingDraft(m.content);
                                }}
                                className="p-1 rounded hover:bg-ide-hover hover:text-ide-text"
                                title={language === 'vi' ? 'Sửa & gửi lại từ lượt này' : 'Edit & resend from here'}
                              >
                                <Edit3 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                }

                // Assistant turn
                const cleanText = sanitizeDisplayText(m.content);
                const hasWork = Boolean(
                  m.thinking ||
                    (m.toolCalls && m.toolCalls.length > 0) ||
                    (m.routedModels && m.routedModels.length > 1)
                );
                const isExp = expandedWorked.has(m.id);
                const durationLabel =
                  conversation?.turnDurationMs && idx === convMessages.length - 1
                    ? `${Math.max(1, Math.round(conversation.turnDurationMs / 1000))}s`
                    : `${m.toolCalls?.length || m.routedModels?.length || 1} step(s)`;

                // Find preceding user message for 1-click Retry / Regenerate
                const prevUserMsg = [...convMessages.slice(0, idx)].reverse().find((x) => x.role === 'user');

                return (
                  <div key={m.id} className="space-y-2.5 anim-fade-up">
                    {m.routedModels && m.routedModels.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full btn-primary font-semibold flex items-center gap-1">
                          <Zap className="w-3 h-3 fill-current" />
                          Auto
                        </span>
                        {m.routedModels.map((rm, rIdx) => (
                          <span
                            key={`${rm.model}-${rIdx}`}
                            className="px-2 py-0.5 rounded-full bg-ide-panel border border-ide-border text-ide-muted flex items-center gap-1"
                            title={rm.role}
                          >
                            <span className="text-ide-text font-medium">{rm.model}</span>
                            <span className="opacity-70">· {rm.role}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {hasWork && (
                      <div>
                        <button
                          onClick={() => toggleWorked(m.id)}
                          className="flex items-center gap-1 text-[12px] text-ide-muted hover:text-ide-text"
                        >
                          <span>Worked for {durationLabel}</span>
                          {isExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                        {isExp && (
                          <div className="mt-2 pl-3 border-l border-ide-border space-y-2">
                            {m.thinking && (
                              <div className="text-[12px] text-ide-muted font-mono whitespace-pre-wrap bg-ide-panel rounded-lg p-2.5 border border-ide-border">
                                {m.thinking}
                              </div>
                            )}
                            {m.routedModels && m.routedModels.length > 1 && conversation?.subagents && conversation.subagents.length > 0 && (
                              <div className="space-y-1.5">
                                {conversation.subagents.map((sub) => (
                                  <div key={sub.id} className="rounded-lg border border-ide-border bg-ide-panel p-2 text-[11.5px]">
                                    <div className="flex items-center justify-between gap-2 font-mono">
                                      <span className="text-ide-text font-semibold">{sub.role}</span>
                                      <span className="text-[10px] text-ide-muted">
                                        {sub.model} {sub.durationMs ? `• ${(sub.durationMs / 1000).toFixed(1)}s` : ''} · {sub.status}
                                      </span>
                                    </div>
                                    {sub.output && (
                                      <pre className="mt-1 text-[10.5px] text-ide-muted whitespace-pre-wrap max-h-28 overflow-y-auto">
                                        {sub.output.slice(0, 600)}
                                      </pre>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                            {m.toolCalls?.map((tc) => (
                              <div key={tc.id} className="rounded-lg border border-ide-border bg-ide-panel p-2 text-[11.5px]">
                                <div className="flex items-center justify-between gap-2 font-mono">
                                  <span className="flex items-center gap-1.5 text-ide-text">
                                    <Wrench className="w-3 h-3 text-ide-muted" />
                                    {tc.tool}
                                  </span>
                                  <span className="text-[10px] uppercase text-ide-muted">
                                    {tc.status === 'running' ? (
                                      <Loader2 className="w-3 h-3 animate-spin text-ide-text" />
                                    ) : (
                                      tc.status
                                    )}
                                  </span>
                                </div>
                                {tc.output && (
                                  <pre className="mt-1.5 text-[10.5px] text-ide-muted whitespace-pre-wrap max-h-32 overflow-y-auto">
                                    {tc.output.slice(0, 800)}
                                  </pre>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {cleanText && (
                      <MarkdownView
                        content={cleanText}
                        onOpenCodeSnippet={onOpenCodeSnippet}
                        onSaveCodeToFile={onSaveCodeToFile}
                        onRunInTerminal={(cmd) => onOpenTerminal(cmd)}
                        onPreviewHtml={onPreviewHtmlSnippet}
                      />
                    )}

                    {cleanText && (
                      <div className="flex items-center gap-1.5 pt-0.5 text-ide-muted">
                        <button
                          onClick={() => copyMessage(m.id, cleanText)}
                          className="p-1 rounded hover:bg-ide-hover hover:text-ide-text"
                          title="Copy Markdown"
                        >
                          {copiedId === m.id ? <Check className="w-3.5 h-3.5 text-ide-text" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        {prevUserMsg && !busy && (
                          <button
                            onClick={() =>
                              onEditAndResend(prevUserMsg.id, prevUserMsg.content, {
                                provider,
                                model,
                                executionPolicy: policy,
                              })
                            }
                            className="p-1 rounded hover:bg-ide-hover hover:text-ide-text"
                            title={language === 'vi' ? 'Chạy lại lượt này' : 'Retry / Regenerate'}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => {
                            const snippet = cleanText.slice(0, 300).replace(/\n/g, ' ');
                            setInput((prev) => (prev ? `${prev}\n> ${snippet}\n` : `> ${snippet}\n`));
                            textareaRef.current?.focus();
                          }}
                          className="p-1 rounded hover:bg-ide-hover hover:text-ide-text"
                          title={language === 'vi' ? 'Trích dẫn vào ô nhập' : 'Quote into composer'}
                        >
                          <Quote className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onForkAt(idx)}
                          className="p-1 rounded hover:bg-ide-hover hover:text-ide-text"
                          title={language === 'vi' ? 'Fork từ lượt này' : 'Fork from this turn'}
                        >
                          <GitFork className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* Live Antigravity Steps Checklist */}
            {activeSteps.length > 0 && (
              <div className="rounded-xl border border-ide-border bg-ide-panel p-3 space-y-2">
                <button
                  onClick={() => setStepsExpanded((v) => !v)}
                  className="w-full flex items-center justify-between text-[12px] font-medium text-ide-text"
                >
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-ide-text" />
                    <span>
                      {language === 'vi' ? 'Tiến độ tác vụ' : 'Task Progress'} (
                      {activeSteps.filter((s) => s.status === 'done').length}/{activeSteps.length})
                    </span>
                  </span>
                  {stepsExpanded ? <ChevronDown className="w-3.5 h-3.5 text-ide-muted" /> : <ChevronRight className="w-3.5 h-3.5 text-ide-muted" />}
                </button>
                {stepsExpanded && (
                  <div className="space-y-1 pt-0.5">
                    {activeSteps.map((st) => (
                      <div key={st.id} className="flex items-center gap-2 text-[12px]">
                        {st.status === 'done' ? (
                          <Check className="w-3.5 h-3.5 text-ide-text shrink-0" />
                        ) : st.status === 'in_progress' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-ide-text shrink-0" />
                        ) : st.status === 'failed' ? (
                          <X className="w-3.5 h-3.5 text-ide-muted shrink-0" />
                        ) : (
                          <Circle className="w-3 h-3 text-ide-muted shrink-0" />
                        )}
                        <span className={st.status === 'done' ? 'text-ide-muted line-through' : 'text-ide-text'}>
                          {st.title}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Inline Artifact Cards */}
            {convMessages.length > 0 &&
              convArtifacts.slice(0, 3).map((art) => (
                <div
                  key={art.id}
                  onClick={() => onOpenArtifact(art)}
                  className="rounded-xl border border-ide-border bg-ide-panel hover:bg-ide-hover p-3.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-ide-text">
                      {art.type === 'summary' ? (
                        <BookOpen className="w-4 h-4 text-ide-muted" />
                      ) : (
                        <FileText className="w-4 h-4 text-ide-muted" />
                      )}
                      <span>{art.title}</span>
                    </div>
                    {art.type === 'plan' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onProceedPlan(art);
                        }}
                        className="px-3 py-1 rounded-lg btn-primary text-[11.5px] font-semibold"
                      >
                        Proceed
                      </button>
                    )}
                  </div>
                  <p className="text-[12px] text-ide-muted mt-1 line-clamp-2">{art.summary}</p>
                </div>
              ))}

            {/* Inline Files Changed Summary Card */}
            {conversation && conversation.diffs.length > 0 && (
              <div className="rounded-xl border border-ide-border bg-ide-panel px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[12.5px]">
                  <CheckCircle2 className="w-4 h-4 text-ide-text shrink-0" />
                  <span className="text-ide-text font-medium">
                    {Array.from(new Set(conversation.diffs.map((d) => d.relativePath))).length}{' '}
                    {language === 'vi' ? 'tệp đã thay đổi' : 'file(s) changed'}
                  </span>
                </div>
                <button
                  onClick={onOpenReview}
                  className="px-2.5 py-1 rounded-lg bg-ide-bg border border-ide-border hover:border-ide-muted text-[11.5px] text-ide-text flex items-center gap-1.5"
                >
                  <FileDiff className="w-3.5 h-3.5" />
                  Review
                </button>
              </div>
            )}

            {/* Inline Monochrome Permission Approval Card */}
            {conversation?.pendingApproval && (
              <div className="anim-pop rounded-xl border border-ide-text/40 bg-ide-panel p-3.5 space-y-2.5 shadow-lg">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-ide-text">
                  <AlertTriangle className="w-4 h-4" />
                  {language === 'vi' ? 'Cần phê duyệt công cụ:' : 'Approval required:'}{' '}
                  <code className="font-mono px-1.5 py-0.5 rounded bg-ide-bg border border-ide-border">
                    {conversation.pendingApproval.tool}
                  </code>
                </div>
                <pre className="p-2.5 rounded-lg bg-ide-codeBg border border-[#27272D] text-[11.5px] font-mono text-[#E6E6E6] overflow-x-auto max-h-36">
                  {conversation.pendingApproval.summary}
                </pre>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onResolveApproval(conversation.pendingApproval!.id, true)}
                    className="px-3.5 py-1.5 rounded-lg btn-primary text-[12px] font-semibold flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" /> {language === 'vi' ? 'Chấp thuận' : 'Approve'}
                  </button>
                  <button
                    onClick={() => onResolveApproval(conversation.pendingApproval!.id, false)}
                    className="px-3.5 py-1.5 rounded-lg bg-ide-bg border border-ide-border hover:bg-ide-hover text-ide-text text-[12px] font-medium flex items-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" /> {language === 'vi' ? 'Từ chối' : 'Reject'}
                  </button>
                </div>
              </div>
            )}

            {conversation?.error && (
              <div className="rounded-xl border border-ide-border bg-ide-panel p-3 text-[12px] text-ide-text flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-ide-muted shrink-0" />
                <span>{conversation.error}</span>
              </div>
            )}

            {busy && !conversation?.pendingApproval && (
              <div className="flex items-center gap-2.5 text-[12px] text-ide-muted">
                {isPaused ? (
                  <Pause className="w-3.5 h-3.5 text-ide-text" />
                ) : (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-ide-text" />
                )}
                <span>
                  {isPaused
                    ? language === 'vi' ? 'Đã tạm dừng' : 'Paused'
                    : conversation?.state === 'planning'
                    ? language === 'vi' ? 'Đang lập kế hoạch & phân luồng...' : 'Planning & routing...'
                    : conversation?.state === 'running_tools'
                    ? language === 'vi' ? 'Đang thực thi công cụ...' : 'Running tools...'
                    : language === 'vi' ? 'Đang xử lý...' : 'Thinking...'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Floating Scroll-to-Bottom Pill */}
        {showScrollBottom && (
          <button
            onClick={scrollToBottom}
            className="anim-pop absolute bottom-28 left-1/2 -translate-x-1/2 z-30 h-7 px-3 rounded-full bg-ide-panel border border-ide-border shadow-lg text-[11.5px] text-ide-text flex items-center gap-1.5 hover:bg-ide-hover"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            {language === 'vi' ? 'Xuống cuối' : 'Scroll to bottom'}
          </button>
        )}

        {/* Bottom Floating Rounded Monochrome Composer Pill */}
        <div className="px-5 pb-4 pt-1 shrink-0 relative">
          <div className={`${compact ? 'max-w-full' : 'max-w-3xl'} mx-auto relative`}>
            {showSlash && slashMatches.length > 0 && (
              <div className="anim-pop absolute bottom-full mb-2 left-0 w-96 bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1.5 z-40">
                {slashMatches.map((c, i) => (
                  <button
                    key={c.cmd}
                    onClick={() => {
                      setInput(`${c.cmd} `);
                      textareaRef.current?.focus();
                    }}
                    className={`w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 text-[12px] ${
                      i === slashIdx ? 'bg-ide-active text-ide-text' : 'hover:bg-ide-hover text-ide-text/90'
                    }`}
                  >
                    <span className="font-mono text-ide-text font-semibold">{c.cmd}</span>
                    <span className="text-[11px] text-ide-muted truncate">
                      {language === 'vi' ? c.descVi : c.descEn}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {atMatch !== null && mentionMatches.length > 0 && (
              <div className="anim-pop absolute bottom-full mb-2 left-0 w-80 bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1.5 z-40">
                <div className="px-3 py-0.5 text-[10px] uppercase tracking-wider text-ide-muted">
                  {language === 'vi' ? 'Đính kèm ngữ cảnh (@)' : 'Mention context (@)'}
                </div>
                {mentionMatches.map((item, i) => (
                  <button
                    key={`${item.kind}-${item.label}-${i}`}
                    onClick={() => {
                      setInput((prev) => prev.replace(/@[^\s]*$/, `${item.insert} `));
                      textareaRef.current?.focus();
                    }}
                    className={`w-full px-3 py-1.5 text-left flex items-center gap-2 text-[12px] ${
                      i === mentionIdx ? 'bg-ide-active' : 'hover:bg-ide-hover'
                    }`}
                  >
                    {item.kind === 'file' ? (
                      <FileText className="w-3.5 h-3.5 text-ide-muted shrink-0" />
                    ) : (
                      <MessageSquare className="w-3.5 h-3.5 text-ide-muted shrink-0" />
                    )}
                    <span className="truncate font-medium">{item.label}</span>
                    <span className="ml-auto text-[10.5px] text-ide-muted truncate max-w-[140px]">
                      {item.detail}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {(reviewComments.length > 0 || attachments.length > 0) && (
              <div className="flex flex-wrap gap-1.5 mb-2 px-1">
                {reviewComments.map((c) => (
                  <span
                    key={c.id}
                    className="px-2 py-0.5 rounded-lg bg-ide-panel border border-ide-border text-[11px] text-ide-text flex items-center gap-1"
                    title={c.comment}
                  >
                    <MessageSquare className="w-3 h-3 text-ide-muted" />
                    {basename(c.filePath)}:{c.lineNumber}
                    <button onClick={() => onClearReviewComment(c.id)}>
                      <X className="w-3 h-3 text-ide-muted hover:text-ide-text" />
                    </button>
                  </span>
                ))}
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="px-2 py-0.5 rounded-lg bg-ide-panel border border-ide-border text-[11px] text-ide-text flex items-center gap-1"
                  >
                    <Paperclip className="w-3 h-3 text-ide-muted" />
                    {att.name}
                    <button onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}>
                      <X className="w-3 h-3 text-ide-muted hover:text-ide-text" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="rounded-2xl bg-ide-panel border border-ide-border focus-within:border-ide-muted shadow-lg px-3.5 pt-3 pb-2.5">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onPaste={handlePaste}
                onChange={(e) => {
                  setInput(e.target.value);
                  setSlashIdx(0);
                  setMentionIdx(0);
                }}
                onKeyDown={(e) => {
                  if (showSlash && slashMatches.length > 0) {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setSlashIdx((i) => Math.min(slashMatches.length - 1, i + 1));
                      return;
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setSlashIdx((i) => Math.max(0, i - 1));
                      return;
                    }
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      setInput(`${slashMatches[slashIdx].cmd} `);
                      return;
                    }
                  }
                  if (atMatch !== null && mentionMatches.length > 0) {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setMentionIdx((i) => Math.min(mentionMatches.length - 1, i + 1));
                      return;
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setMentionIdx((i) => Math.max(0, i - 1));
                      return;
                    }
                    if (e.key === 'Tab') {
                      e.preventDefault();
                      setInput((prev) => prev.replace(/@[^\s]*$/, `${mentionMatches[mentionIdx].insert} `));
                      return;
                    }
                  }
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={
                  language === 'vi'
                    ? 'Hỏi bất cứ điều gì, @ đính kèm tệp, / chạy lệnh (Ctrl+L trích dẫn đoạn bôi đen)'
                    : 'Ask anything, @ to mention, / for commands (Ctrl+L to quote selection)'
                }
                className="w-full bg-transparent text-[13.5px] text-ide-text outline-none resize-none max-h-44 placeholder:text-ide-muted selectable leading-6"
              />

              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 relative">
                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setPlusMenuOpen((v) => !v);
                        setModelMenuOpen(false);
                        setPolicyMenuOpen(false);
                      }}
                      className="w-7 h-7 rounded-lg hover:bg-ide-hover flex items-center justify-center text-ide-muted hover:text-ide-text"
                      title="Attach or open"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    {plusMenuOpen && (
                      <div className="anim-pop absolute bottom-9 left-0 z-50 w-52 bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1 text-[12px]">
                        <button onClick={handleAttach} className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2">
                          <Paperclip className="w-3.5 h-3.5 text-ide-muted" />
                          {language === 'vi' ? 'Đính kèm tệp / ảnh' : 'Attach file or image'}
                        </button>
                        <button
                          onClick={() => {
                            closeMenus();
                            onPickFolder();
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-ide-muted" />
                          {language === 'vi' ? 'Mở thư mục dự án' : 'Open project folder'}
                        </button>
                        <div className="h-px bg-ide-border my-1" />
                        <button
                          onClick={() => {
                            closeMenus();
                            onOpenBrowser();
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
                        >
                          <Globe className="w-3.5 h-3.5 text-ide-muted" />
                          {language === 'vi' ? 'Mở Browser' : 'Open Browser'}
                        </button>
                        <button
                          onClick={() => {
                            closeMenus();
                            onOpenTerminal();
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center gap-2"
                        >
                          <Terminal className="w-3.5 h-3.5 text-ide-muted" />
                          {language === 'vi' ? 'Mở Terminal' : 'Open Terminal'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Monochrome Model Picker */}
                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setModelMenuOpen((v) => !v);
                        setPlusMenuOpen(false);
                        setPolicyMenuOpen(false);
                      }}
                      className="h-7 px-2 rounded-lg hover:bg-ide-hover flex items-center gap-1.5 text-[12px] text-ide-text/90"
                    >
                      {model === 'auto' && <Sparkles className="w-3.5 h-3.5 text-ide-text shrink-0" />}
                      <span className="truncate max-w-[170px] font-medium">
                        {model === 'auto' ? 'Auto (Multi-Model)' : activeModelObj?.name || model}
                      </span>
                      <ChevronDown className="w-3 h-3 text-ide-muted" />
                    </button>
                    {modelMenuOpen && (
                      <div className="anim-pop absolute bottom-9 left-0 z-50 w-80 max-h-96 overflow-y-auto bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1">
                        <button
                          onClick={() => {
                            setProvider('ollama');
                            setModel('auto');
                            setModelMenuOpen(false);
                          }}
                          className={`mx-1.5 my-1 w-[calc(100%-12px)] px-3 py-2.5 rounded-xl text-left border ${
                            model === 'auto'
                              ? 'bg-ide-active border-ide-text/40'
                              : 'bg-ide-bg/60 border-ide-border hover:bg-ide-hover'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ide-text">
                              <Sparkles className="w-3.5 h-3.5" />
                              {language === 'vi' ? 'Auto (Kết hợp đa mô hình)' : 'Auto (Multi-Model)'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-full btn-primary text-[9.5px] font-bold tracking-wide">
                              MULTI-AI
                            </span>
                          </div>
                          <div className="text-[10.5px] text-ide-muted mt-1 leading-snug">
                            {language === 'vi'
                              ? 'Tự chọn & chạy song song nhiều model chuyên biệt (Vision, Tài liệu, Kiến trúc, Lập trình) rồi tổng hợp kết quả.'
                              : 'Auto-routes & runs specialist models in parallel (Vision, Docs, Architect, Coder) and combines results.'}
                          </div>
                        </button>

                        {modelGroups.map((prov) => (
                          <div key={prov}>
                            <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-ide-muted font-semibold bg-ide-bg/60">
                              {prov === 'ollama' ? 'Local (RTX 5060 Offline)' : prov}
                            </div>
                            {models
                              .filter((m) => m.provider === prov && m.id !== 'auto')
                              .map((m) => (
                                <button
                                  key={`${m.provider}:${m.id}`}
                                  onClick={() => {
                                    setProvider(m.provider);
                                    setModel(m.id);
                                    setModelMenuOpen(false);
                                  }}
                                  className={`w-full px-3 py-1.5 text-left hover:bg-ide-hover flex items-center justify-between gap-2 ${
                                    m.id === model && m.provider === provider ? 'bg-ide-active' : ''
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <div className="text-[12px] font-medium text-ide-text truncate">{m.name}</div>
                                    <div className="text-[10px] text-ide-muted truncate">
                                      {language === 'vi' ? m.descriptionVi : m.descriptionEn}
                                    </div>
                                  </div>
                                  {m.provider === 'ollama' && (
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                        m.localInstalled ? 'bg-ide-text' : 'border border-ide-muted'
                                      }`}
                                    />
                                  )}
                                </button>
                              ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Execution Policy + Pause/Resume/Stop or Monochrome Send */}
                <div className="flex items-center gap-1.5 relative">
                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setPolicyMenuOpen((v) => !v);
                        setPlusMenuOpen(false);
                        setModelMenuOpen(false);
                      }}
                      className={`h-7 px-2 rounded-lg hover:bg-ide-hover flex items-center gap-1.5 text-[11.5px] ${
                        policy === 'turbo' ? 'text-ide-text font-semibold' : 'text-ide-muted hover:text-ide-text'
                      }`}
                    >
                      {policy === 'turbo' ? (
                        <ShieldAlert className="w-3.5 h-3.5" />
                      ) : policy === 'auto' ? (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      ) : policy === 'plan-only' ? (
                        <FileText className="w-3.5 h-3.5" />
                      ) : (
                        <Lock className="w-3 h-3" />
                      )}
                      <span className="hidden sm:inline">{POLICY_LABELS[policy].en}</span>
                      <ChevronDown className="w-3 h-3" />
                    </button>
                    {policyMenuOpen && (
                      <div className="anim-pop absolute bottom-9 right-0 z-50 w-80 bg-ide-panel border border-ide-border rounded-2xl shadow-2xl p-1.5 space-y-0.5">
                        {(Object.keys(POLICY_LABELS) as ExecutionPolicy[]).map((p) => {
                          const isDefault = p === normalizePolicy(defaultPolicy);
                          const isSelected = policy === p;
                          return (
                            <button
                              key={p}
                              onClick={() => {
                                setPolicy(p);
                                setPolicyMenuOpen(false);
                              }}
                              className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center gap-3 ${
                                isSelected ? 'bg-ide-active' : 'hover:bg-ide-hover'
                              }`}
                            >
                              <div className="shrink-0">
                                {p === 'turbo' ? (
                                  <ShieldAlert className="w-4 h-4 text-ide-text" />
                                ) : p === 'auto' ? (
                                  <ShieldCheck className="w-4 h-4 text-ide-text" />
                                ) : p === 'plan-only' ? (
                                  <FileText className="w-4 h-4 text-ide-text" />
                                ) : (
                                  <Lock className="w-4 h-4 text-ide-text" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-[13px] font-medium text-ide-text">
                                    {POLICY_LABELS[p].en}
                                  </span>
                                  {isDefault && (
                                    <span className="px-1.5 py-0.5 rounded-full bg-ide-bg border border-ide-border text-[10px] text-ide-muted flex items-center gap-1">
                                      From settings
                                      <Info className="w-2.5 h-2.5" />
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-ide-muted mt-0.5 leading-snug">
                                  {language === 'vi' ? POLICY_LABELS[p].descVi : POLICY_LABELS[p].descEn}
                                </div>
                              </div>
                              {isSelected && <Check className="w-4 h-4 text-ide-text shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {busy ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={isPaused ? onResume : onPause}
                        className="w-8 h-8 rounded-full bg-ide-bg border border-ide-border hover:bg-ide-hover text-ide-text flex items-center justify-center shrink-0"
                        title={isPaused ? 'Resume' : 'Pause'}
                      >
                        {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={onStop}
                        className="w-8 h-8 rounded-full btn-primary flex items-center justify-center shrink-0"
                        title={language === 'vi' ? 'Dừng' : 'Stop'}
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleSend}
                      className="w-8 h-8 rounded-full btn-primary flex items-center justify-center shrink-0 active:scale-95"
                      title={language === 'vi' ? 'Gửi (Enter)' : 'Send (Enter)'}
                    >
                      {input.trim() || attachments.length > 0 || reviewComments.length > 0 ? (
                        <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {overviewSlot}
    </div>
  );
};
