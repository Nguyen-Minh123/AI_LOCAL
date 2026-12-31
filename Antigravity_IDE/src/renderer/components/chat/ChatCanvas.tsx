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
  Square,
  Copy,
  ThumbsUp,
  ThumbsDown,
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
import { basename } from '../../stores/ideStore';

const SLASH_COMMANDS = [
  { cmd: '/plan', descVi: 'Lập kế hoạch triển khai chi tiết trước khi sửa code', descEn: 'Create an implementation plan before editing' },
  { cmd: '/review', descVi: 'Mở bảng Review xem diff Git hiện tại', descEn: 'Open Review pane for Git diffs' },
  { cmd: '/browser', descVi: 'Mở trình duyệt tích hợp kiểm tra web/app', descEn: 'Open built-in browser to inspect app' },
  { cmd: '/subagent', descVi: 'Giao subagent nghiên cứu độc lập', descEn: 'Delegate research to a subagent' },
  { cmd: '/automation', descVi: 'Mở trang tạo lịch chạy tự động', descEn: 'Open Automations scheduler' },
  { cmd: '/fork', descVi: 'Nhân bản cuộc trò chuyện hiện tại', descEn: 'Fork current conversation' },
  { cmd: '/image', descVi: 'Mở xưởng tạo ảnh offline DreamShaper 8', descEn: 'Open DreamShaper 8 image generator' },
];

const POLICY_LABELS: Record<ExecutionPolicy, { vi: string; en: string; descVi: string; descEn: string }> = {
  'request-review': {
    vi: 'Request Review',
    en: 'Request Review',
    descVi: 'Hỏi duyệt trước khi chạy lệnh hoặc xóa file',
    descEn: 'Ask before risky terminal commands or deletes',
  },
  auto: {
    vi: 'Auto',
    en: 'Auto',
    descVi: 'Tự chạy lệnh an toàn, chỉ hỏi với thao tác nguy hiểm',
    descEn: 'Auto-run safe steps, pause on destructive actions',
  },
  turbo: {
    vi: 'Turbo',
    en: 'Turbo',
    descVi: 'Chạy mọi lệnh không có hạn chế.',
    descEn: 'Run all commands without restrictions.',
  },
  'plan-only': {
    vi: 'Plan Only',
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

function renderFormattedText(
  text: string,
  onOpenCodeInSidePanel: (code: string, lang: string) => void
): React.ReactNode {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const inner = part.slice(3, -3);
      const nl = inner.indexOf('\n');
      const lang = nl !== -1 ? inner.slice(0, nl).trim() || 'text' : 'text';
      const code = nl !== -1 ? inner.slice(nl + 1) : inner;
      return (
        <div key={idx} className="my-2.5 rounded-xl border border-ide-border bg-ide-bg overflow-hidden">
          <div className="px-3 py-1.5 bg-ide-panel/80 border-b border-ide-border flex items-center justify-between text-[11px] text-ide-muted">
            <span className="font-mono uppercase">{lang}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onOpenCodeInSidePanel(code, lang)}
                className="hover:text-ide-accent transition-colors"
              >
                Open
              </button>
              <button
                onClick={() => navigator.clipboard?.writeText(code)}
                className="flex items-center gap-1 hover:text-ide-text transition-colors"
              >
                <Copy className="w-3 h-3" /> Copy
              </button>
            </div>
          </div>
          <pre className="p-3 overflow-x-auto text-[12.5px] font-mono leading-relaxed text-[#E6E6E6] selectable">
            {code}
          </pre>
        </div>
      );
    }

    // Inline code formatting
    const inlineParts = part.split(/(`[^`\n]+`)/g);
    return (
      <span key={idx} className="whitespace-pre-wrap">
        {inlineParts.map((ip, j) => {
          if (ip.startsWith('`') && ip.endsWith('`') && ip.length >= 2) {
            return (
              <code
                key={j}
                className="px-1.5 py-0.5 mx-0.5 rounded bg-ide-panel border border-ide-border font-mono text-[12px] text-ide-accent"
              >
                {ip.slice(1, -1)}
              </code>
            );
          }
          return <React.Fragment key={j}>{ip}</React.Fragment>;
        })}
      </span>
    );
  });
}

interface ChatCanvasProps {
  conversation: AgentRecord | null;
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
    }
  ) => void;
  onStop: () => void;
  onResolveApproval: (approvalId: string, approved: boolean) => void;
  onOpenArtifact: (art: ArtifactRecord) => void;
  onProceedPlan: (art: ArtifactRecord) => void;
  onOpenReview: () => void;
  onOpenFiles: () => void;
  onOpenTerminal: () => void;
  onOpenBrowser: () => void;
  onOpenAutomations: () => void;
  onOpenPlugins: () => void;
  onPickFolder: () => void;
  onForkAt: (msgIdx: number) => void;
  onOpenCodeSnippet: (code: string, lang: string) => void;
  defaultProvider: ProviderId;
  defaultModel: string;
  defaultPolicy: ExecutionPolicy;
  draftInjection?: string | null;
  onClearDraftInjection: () => void;
  compact?: boolean;
}

export const ChatCanvas: React.FC<ChatCanvasProps> = ({
  conversation,
  artifacts,
  models,
  workspaceRoot,
  fileTree,
  language,
  overviewSlot,
  reviewComments,
  onClearReviewComment,
  onSendMessage,
  onStop,
  onResolveApproval,
  onOpenArtifact,
  onProceedPlan,
  onOpenReview,
  onOpenFiles,
  onOpenTerminal,
  onOpenBrowser,
  onOpenAutomations,
  onOpenPlugins,
  onPickFolder,
  onForkAt,
  onOpenCodeSnippet,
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
  const [slashIdx, setSlashIdx] = useState(0);
  const [mentionIdx, setMentionIdx] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (conversation) {
      setProvider(conversation.provider);
      setModel(conversation.model);
      setPolicy(normalizePolicy(conversation.executionPolicy || defaultPolicy));
    }
  }, [conversation?.id, defaultPolicy]);

  useEffect(() => {
    if (draftInjection) {
      setInput((prev) => (prev ? `${prev}\n\n${draftInjection}` : draftInjection));
      onClearDraftInjection();
      textareaRef.current?.focus();
    }
  }, [draftInjection, onClearDraftInjection]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [conversation?.messages.length, conversation?.state]);

  const busy = Boolean(
    conversation &&
      ['working', 'planning', 'running_tools', 'waiting_approval', 'reviewing'].includes(conversation.state)
  );

  // Detect "/" slash popover or "@" mention popover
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
    return allFiles
      .filter((f) => f.name.toLowerCase().includes(q) || f.relativePath.toLowerCase().includes(q))
      .slice(0, 8);
  }, [atMatch, allFiles]);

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

    // Direct local slash commands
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
    if (trimmed.startsWith('/plan')) nextPolicy = 'plan-only';

    onSendMessage(finalPrompt, {
      attachments,
      provider,
      model,
      executionPolicy: nextPolicy,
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

  const modelGroups = Array.from(new Set(models.map((m) => m.provider)));
  const activeModelObj = models.find((m) => m.id === model && m.provider === provider);
  const convMessages = conversation?.messages.filter((m) => m.role !== 'tool') || [];
  // Deduplicate plan artifacts visually (show only the newest plan per conversation)
  const rawConvArtifacts = artifacts.filter((a) => !conversation || !a.agentId || a.agentId === conversation.id);
  const seenPlan = new Set<string>();
  const convArtifacts = rawConvArtifacts.filter((a) => {
    if (a.type !== 'plan') return true;
    const key = a.agentId || 'global';
    if (seenPlan.has(key)) return false;
    seenPlan.add(key);
    return true;
  });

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
        <div className="absolute inset-0 z-50 bg-ide-accent/10 border-2 border-dashed border-ide-accent flex items-center justify-center pointer-events-none">
          <div className="px-4 py-2 rounded-xl bg-ide-panel border border-ide-accent text-[13px] font-medium">
            {language === 'vi' ? 'Thả tệp hoặc ảnh vào để đính kèm' : 'Drop files or images to attach'}
          </div>
        </div>
      )}

      {/* Center Scrollable Conversation Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 pt-6 pb-8 selectable">
          <div className={`${compact ? 'max-w-full' : 'max-w-3xl'} mx-auto space-y-6`}>
            {convMessages.length === 0 ? (
              <div className="pt-14 pb-8 flex flex-col items-center text-center gap-4">
                <img src="./logo.svg" alt="MinhPhe" className="w-12 h-12 rounded-2xl shadow-lg" />
                <div>
                  <h1 className="text-[22px] font-semibold tracking-tight text-ide-text">
                    {language === 'vi' ? 'Bạn muốn xây dựng điều gì?' : 'What would you like to build?'}
                  </h1>
                  <p className="text-[13px] text-ide-muted mt-1">
                    {workspaceRoot
                      ? `${language === 'vi' ? 'Đang kết nối dự án:' : 'Project:'} ${basename(workspaceRoot)}`
                      : language === 'vi'
                      ? 'Chọn thư mục dự án hoặc bắt đầu trò chuyện ngay (100% cục bộ)'
                      : 'Open a project folder or start chatting locally'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-xl mt-3">
                  {[
                    {
                      title: language === 'vi' ? 'Tạo game / web hoàn chỉnh' : 'Build a game or web app',
                      sub: language === 'vi' ? 'Tự tạo file & xem ngay trong Browser' : 'Create real files & preview in Browser',
                      prompt: language === 'vi'
                        ? 'Tạo cho tôi game Flappy Bird hoàn chỉnh bằng HTML, CSS, JavaScript trong thư mục dự án hiện tại rồi mở Browser kiểm tra.'
                        : 'Build a complete Flappy Bird game with HTML, CSS, and JS in the active project and open the Browser to preview it.',
                    },
                    {
                      title: language === 'vi' ? 'Lập kế hoạch kiến trúc' : 'Draft an implementation plan',
                      sub: language === 'vi' ? 'Phân tích dự án trước khi sửa code' : 'Analyze workspace before modifying code',
                      prompt: language === 'vi'
                        ? '/plan Hãy kiểm tra cấu trúc thư mục dự án này và lập kế hoạch triển khai chi tiết.'
                        : '/plan Inspect the project structure and draft a detailed implementation plan.',
                    },
                    {
                      title: language === 'vi' ? 'Đọc & phân tích tài liệu' : 'Analyze docs & images',
                      sub: language === 'vi' ? 'PDF, DOCX, XLSX, PPTX, ảnh UI/lỗi' : 'PDF, DOCX, XLSX, PPTX, UI screenshots',
                      prompt: language === 'vi'
                        ? 'Hãy liệt kê và tóm tắt các tệp tài liệu hoặc mã nguồn quan trọng có trong thư mục dự án hiện tại.'
                        : 'List and summarize the important source or document files in the current project folder.',
                    },
                    {
                      title: language === 'vi' ? 'Review thay đổi Git' : 'Review Git changes',
                      sub: language === 'vi' ? 'Xem diff xanh/đỏ, bình luận dòng & Commit' : 'Inspect diffs, comment lines & commit',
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
                      className="p-3.5 rounded-xl bg-ide-panel border border-ide-border hover:border-ide-muted/60 hover:bg-ide-hover text-left transition-colors"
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
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-[82%] rounded-2xl px-4 py-2.5 bg-ide-panel border border-ide-border text-[13.5px] leading-relaxed text-ide-text">
                        {m.attachments && m.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-2">
                            {m.attachments.map((att) => (
                              <span
                                key={att.id}
                                className="px-2 py-0.5 rounded-md bg-ide-bg border border-ide-border text-[11px] text-ide-accent flex items-center gap-1"
                              >
                                <Paperclip className="w-3 h-3" /> {att.name}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="whitespace-pre-wrap">{m.content}</div>
                      </div>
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

                return (
                  <div key={m.id} className="space-y-2.5">
                    {/* Auto Multi-Model Collaboration Pill */}
                    {m.routedModels && m.routedModels.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full bg-ide-accent/15 border border-ide-accent/35 text-ide-accent font-medium flex items-center gap-1">
                          <Zap className="w-3 h-3" />
                          Auto
                        </span>
                        {m.routedModels.map((rm, rIdx) => (
                          <span
                            key={`${rm.model}-${rIdx}`}
                            className="px-2 py-0.5 rounded-full bg-ide-panel border border-ide-border text-ide-muted flex items-center gap-1"
                            title={rm.role}
                          >
                            <span className="text-ide-text/90 font-medium">{rm.model}</span>
                            <span className="opacity-65">· {rm.role}</span>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Collapsible Worked for Xs › accordion */}
                    {hasWork && (
                      <div>
                        <button
                          onClick={() => toggleWorked(m.id)}
                          className="flex items-center gap-1 text-[12px] text-ide-muted hover:text-ide-text transition-colors"
                        >
                          <span>Worked for {durationLabel}</span>
                          {isExp ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                        {isExp && (
                          <div className="mt-2 pl-3 border-l border-ide-border space-y-2">
                            {m.thinking && (
                              <div className="text-[12px] text-ide-muted font-mono whitespace-pre-wrap bg-ide-panel/60 rounded-lg p-2.5">
                                {m.thinking}
                              </div>
                            )}
                            {m.routedModels && m.routedModels.length > 1 && conversation?.subagents && conversation.subagents.length > 0 && (
                              <div className="space-y-1.5">
                                {conversation.subagents.map((sub) => (
                                  <div key={sub.id} className="rounded-lg border border-ide-border bg-ide-panel/70 p-2 text-[11.5px]">
                                    <div className="flex items-center justify-between gap-2 font-mono">
                                      <span className="text-ide-accent font-medium">{sub.role}</span>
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
                              <div key={tc.id} className="rounded-lg border border-ide-border bg-ide-panel/70 p-2 text-[11.5px]">
                                <div className="flex items-center justify-between gap-2 font-mono">
                                  <span className="flex items-center gap-1.5 text-ide-text">
                                    <Wrench className="w-3 h-3 text-ide-accent" />
                                    {tc.tool}
                                  </span>
                                  <span className="text-[10px] uppercase text-ide-muted">
                                    {tc.status === 'running' ? (
                                      <Loader2 className="w-3 h-3 animate-spin text-ide-accent" />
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

                    {/* Assistant Response */}
                    {cleanText && (
                      <div className="text-[13.5px] leading-7 text-ide-text">
                        {renderFormattedText(cleanText, onOpenCodeSnippet)}
                      </div>
                    )}

                    {/* Turn action row */}
                    {cleanText && (
                      <div className="flex items-center gap-2 pt-0.5 text-ide-muted">
                        <button
                          onClick={() => navigator.clipboard?.writeText(cleanText)}
                          className="p-1 rounded hover:bg-ide-hover hover:text-ide-text"
                          title="Copy"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button className="p-1 rounded hover:bg-ide-hover hover:text-ide-text" title="Good response">
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button className="p-1 rounded hover:bg-ide-hover hover:text-ide-text" title="Bad response">
                          <ThumbsDown className="w-3.5 h-3.5" />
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

            {/* Inline Artifact Cards (Plans & Walkthroughs) — matching ref_overview.png */}
            {convMessages.length > 0 && convArtifacts.slice(0, 3).map((art) => (
              <div
                key={art.id}
                onClick={() => onOpenArtifact(art)}
                className="rounded-xl border border-ide-border bg-ide-panel/60 hover:bg-ide-hover p-3.5 cursor-pointer transition-colors"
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
                      className="px-2.5 py-1 rounded-lg bg-ide-accent text-black text-[11.5px] font-semibold hover:opacity-90"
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
              <div className="rounded-xl border border-ide-border bg-ide-panel/70 px-3.5 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[12.5px]">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-ide-text font-medium">
                    {Array.from(new Set(conversation.diffs.map((d) => d.relativePath))).length}{' '}
                    {language === 'vi' ? 'tệp đã thay đổi' : 'file(s) changed'}
                  </span>
                </div>
                <button
                  onClick={onOpenReview}
                  className="px-2.5 py-1 rounded-lg bg-ide-bg border border-ide-border hover:border-ide-accent text-[11.5px] text-ide-text flex items-center gap-1.5"
                >
                  <FileDiff className="w-3.5 h-3.5 text-ide-accent" />
                  Review
                </button>
              </div>
            )}

            {/* Inline Permission Approval Card */}
            {conversation?.pendingApproval && (
              <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-[12.5px] font-semibold text-amber-400">
                  <AlertTriangle className="w-4 h-4" />
                  {language === 'vi' ? 'Cần phê duyệt công cụ:' : 'Approval required:'}{' '}
                  <code className="font-mono">{conversation.pendingApproval.tool}</code>
                </div>
                <pre className="p-2.5 rounded-lg bg-ide-bg border border-ide-border text-[11.5px] font-mono text-ide-text overflow-x-auto max-h-36">
                  {conversation.pendingApproval.summary}
                </pre>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => onResolveApproval(conversation.pendingApproval!.id, true)}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-black text-[12px] font-semibold flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" /> {language === 'vi' ? 'Chấp thuận' : 'Approve'}
                  </button>
                  <button
                    onClick={() => onResolveApproval(conversation.pendingApproval!.id, false)}
                    className="px-3.5 py-1.5 rounded-lg bg-ide-panel border border-ide-border hover:border-rose-500 text-rose-400 text-[12px] font-semibold flex items-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" /> {language === 'vi' ? 'Từ chối' : 'Reject'}
                  </button>
                </div>
              </div>
            )}

            {conversation?.error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-[12px] text-rose-300">
                {conversation.error}
              </div>
            )}

            {busy && !conversation?.pendingApproval && (
              <div className="flex items-center gap-2 text-[12px] text-ide-muted">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-ide-accent" />
                <span>
                  {conversation?.state === 'planning'
                    ? language === 'vi' ? 'Đang lập kế hoạch...' : 'Planning...'
                    : conversation?.state === 'running_tools'
                    ? language === 'vi' ? 'Đang thực thi công cụ...' : 'Running tools...'
                    : language === 'vi' ? 'Đang suy nghĩ...' : 'Thinking...'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Floating Rounded Composer Pill — exact match to ref_overview.png */}
        <div className="px-5 pb-4 pt-1 shrink-0 relative">
          <div className={`${compact ? 'max-w-full' : 'max-w-3xl'} mx-auto relative`}>
            {/* Slash "/" Popover */}
            {showSlash && slashMatches.length > 0 && (
              <div className="absolute bottom-full mb-2 left-0 w-80 bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1.5 z-40">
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
                    <span className="font-mono text-ide-accent font-medium">{c.cmd}</span>
                    <span className="text-[11px] text-ide-muted truncate">
                      {language === 'vi' ? c.descVi : c.descEn}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* "@" Mention Popover */}
            {atMatch !== null && mentionMatches.length > 0 && (
              <div className="absolute bottom-full mb-2 left-0 w-80 bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1.5 z-40">
                <div className="px-3 py-0.5 text-[10px] uppercase tracking-wider text-ide-muted">
                  {language === 'vi' ? 'Đính kèm tệp' : 'Mention file'}
                </div>
                {mentionMatches.map((f, i) => (
                  <button
                    key={f.path}
                    onClick={() => {
                      setInput((prev) => prev.replace(/@[^\s]*$/, `@${f.relativePath} `));
                      textareaRef.current?.focus();
                    }}
                    className={`w-full px-3 py-1.5 text-left flex items-center gap-2 text-[12px] ${
                      i === mentionIdx ? 'bg-ide-active' : 'hover:bg-ide-hover'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 text-ide-muted shrink-0" />
                    <span className="truncate font-medium">{f.name}</span>
                    <span className="ml-auto text-[10.5px] text-ide-muted truncate max-w-[140px]">
                      {f.relativePath}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Chips above composer: review comments + attachments */}
            {(reviewComments.length > 0 || attachments.length > 0) && (
              <div className="flex flex-wrap gap-1.5 mb-2 px-1">
                {reviewComments.map((c) => (
                  <span
                    key={c.id}
                    className="px-2 py-0.5 rounded-lg bg-ide-panel border border-ide-accent/50 text-[11px] text-ide-accent flex items-center gap-1"
                    title={c.comment}
                  >
                    <MessageSquare className="w-3 h-3" />
                    {basename(c.filePath)}:{c.lineNumber}
                    <button onClick={() => onClearReviewComment(c.id)}>
                      <X className="w-3 h-3 text-ide-muted hover:text-ide-danger" />
                    </button>
                  </span>
                ))}
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="px-2 py-0.5 rounded-lg bg-ide-panel border border-ide-border text-[11px] text-ide-text flex items-center gap-1"
                  >
                    <Paperclip className="w-3 h-3 text-ide-accent" />
                    {att.name}
                    <button onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}>
                      <X className="w-3 h-3 text-ide-muted hover:text-ide-danger" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Composer Container */}
            <div className="rounded-2xl bg-ide-panel border border-ide-border focus-within:border-ide-muted/60 shadow-lg px-3.5 pt-3 pb-2.5">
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
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={
                  language === 'vi'
                    ? 'Hỏi bất cứ điều gì, @ để đính kèm, / để chạy lệnh'
                    : 'Ask anything, @ to mention, / for actions'
                }
                className="w-full bg-transparent text-[13.5px] text-ide-text outline-none resize-none max-h-40 placeholder:text-ide-muted selectable leading-6"
              />

              {/* Bottom Controls Row inside Composer */}
              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 relative">
                  {/* "+" Menu */}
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
                      <div className="absolute bottom-9 left-0 z-50 w-52 bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1 text-[12px]">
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

                  {/* Model Picker */}
                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setModelMenuOpen((v) => !v);
                        setPlusMenuOpen(false);
                        setPolicyMenuOpen(false);
                      }}
                      className="h-7 px-2 rounded-lg hover:bg-ide-hover flex items-center gap-1.5 text-[12px] text-ide-text/90"
                    >
                      {model === 'auto' && <Sparkles className="w-3.5 h-3.5 text-ide-accent shrink-0" />}
                      <span className="truncate max-w-[170px] font-medium">
                        {model === 'auto'
                          ? 'Auto (Multi-Model)'
                          : activeModelObj?.name || model}
                      </span>
                      <ChevronDown className="w-3 h-3 text-ide-muted" />
                    </button>
                    {modelMenuOpen && (
                      <div className="absolute bottom-9 left-0 z-50 w-80 max-h-96 overflow-y-auto bg-ide-panel border border-ide-border rounded-xl shadow-2xl py-1">
                        {/* Featured Auto Multi-Model Card */}
                        <button
                          onClick={() => {
                            setProvider('ollama');
                            setModel('auto');
                            setModelMenuOpen(false);
                          }}
                          className={`mx-1.5 my-1 w-[calc(100%-12px)] px-3 py-2.5 rounded-xl text-left border transition-colors ${
                            model === 'auto'
                              ? 'bg-ide-accent/15 border-ide-accent/50'
                              : 'bg-ide-bg/60 border-ide-border hover:bg-ide-hover'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ide-text">
                              <Sparkles className="w-3.5 h-3.5 text-ide-accent" />
                              {language === 'vi' ? 'Auto (Kết hợp đa mô hình)' : 'Auto (Multi-Model)'}
                            </span>
                            <span className="px-1.5 py-0.5 rounded-full bg-ide-accent/20 text-ide-accent text-[9.5px] font-bold tracking-wide">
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
                            <div className="px-3 py-1 text-[10px] uppercase tracking-wider text-ide-muted font-semibold bg-ide-bg/50">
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
                                        m.localInstalled ? 'bg-emerald-500' : 'bg-ide-muted/40'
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

                {/* Right: Execution Policy (Antigravity Turbo UI!) + Circular White Send/Stop */}
                <div className="flex items-center gap-2 relative">
                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setPolicyMenuOpen((v) => !v);
                        setPlusMenuOpen(false);
                        setModelMenuOpen(false);
                      }}
                      className={`h-7 px-2 rounded-lg hover:bg-ide-hover flex items-center gap-1.5 text-[11.5px] ${
                        policy === 'turbo' ? 'text-amber-400 font-medium' : 'text-ide-muted hover:text-ide-text'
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
                      <div className="absolute bottom-9 right-0 z-50 w-80 bg-ide-panel border border-ide-border rounded-2xl shadow-2xl p-1.5 space-y-0.5">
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
                              className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center gap-3 transition-colors ${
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
                    <button
                      onClick={onStop}
                      className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center hover:opacity-90 shrink-0"
                      title={language === 'vi' ? 'Dừng' : 'Stop'}
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                    </button>
                  ) : (
                    <button
                      onClick={handleSend}
                      className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center hover:opacity-90 shrink-0 transition-transform active:scale-95"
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

      {/* Optional Floating Overview Card on the right of the chat canvas */}
      {overviewSlot}
    </div>
  );
};
