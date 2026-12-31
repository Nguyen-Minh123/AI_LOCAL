export type ThemeId = 'antigravity-dark' | 'oled-black' | 'light';
export type LangCode = 'vi' | 'en';
export type ProviderId = 'ollama' | 'gemini' | 'anthropic' | 'openai' | 'openai-compatible';
export type AgentMode = 'agent' | 'plan' | 'chat';
export type ExecutionPolicy = 'request-review' | 'auto' | 'turbo' | 'plan-only';
export type InterfaceLayout = 'software-engineering' | 'knowledge-work';

export interface ProjectRecord {
  id: string;
  name: string;
  rootPath: string;
  executionPolicy?: ExecutionPolicy;
  expanded?: boolean;
  createdAt: number;
  lastOpenedAt: number;
}

export interface AutomationRecord {
  id: string;
  name: string;
  prompt: string;
  projectPath: string;
  provider: ProviderId;
  model: string;
  intervalMinutes: number;
  enabled: boolean;
  reuseConversation: boolean;
  lastRunAt?: number;
  lastConversationId?: string;
  createdAt: number;
}

export interface DiffLineComment {
  id: string;
  filePath: string;
  lineNumber: number;
  lineContent: string;
  comment: string;
}

export interface SubagentSummary {
  id: string;
  role: string;
  task: string;
  model?: string;
  provider?: ProviderId;
  durationMs?: number;
  status: 'running' | 'completed' | 'failed';
  output: string;
  createdAt: number;
}

export type AgentState =
  | 'idle'
  | 'planning'
  | 'working'
  | 'waiting_approval'
  | 'running_tools'
  | 'reviewing'
  | 'completed'
  | 'failed'
  | 'paused';

export type ToolName =
  | 'read_file'
  | 'write_file'
  | 'edit_file'
  | 'delete_file'
  | 'list_directory'
  | 'search_files'
  | 'execute_terminal'
  | 'run_tests'
  | 'inspect_project'
  | 'open_browser'
  | 'capture_screenshot'
  | 'spawn_subagent';

export type ArtifactType =
  | 'plan'
  | 'summary'
  | 'diff'
  | 'screenshot'
  | 'browser_preview'
  | 'test_result'
  | 'doc'
  | 'report';

export interface ProviderCredentialStatus {
  provider: ProviderId;
  hasKey: boolean;
  masked: string;
  baseUrl?: string;
}

export interface ModelInfo {
  id: string;
  name: string;
  provider: ProviderId;
  category: string;
  descriptionVi: string;
  descriptionEn: string;
  supportsVision?: boolean;
  contextLength?: string;
  localInstalled?: boolean;
  sizeBytes?: number;
}

export interface ChatAttachment {
  id: string;
  name: string;
  path?: string;
  kind: 'image' | 'doc' | 'code';
  mimeType?: string;
  textContent?: string;
  dataUrl?: string;
  base64?: string;
  pages?: number | null;
  chars?: number;
}

export interface ToolCallRecord {
  id: string;
  tool: ToolName;
  args: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected' | 'running' | 'completed' | 'failed';
  output?: string;
  error?: string;
  startedAt: number;
  finishedAt?: number;
}

export interface FileDiffRecord {
  id: string;
  agentId: string;
  filePath: string;
  relativePath: string;
  action: 'create' | 'edit' | 'delete';
  beforeContent: string;
  afterContent: string;
  status: 'pending' | 'approved' | 'reverted';
  createdAt: number;
}

export interface AgentStep {
  id: string;
  title: string;
  status: 'pending' | 'in_progress' | 'done' | 'failed';
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  thinking?: string;
  attachments?: ChatAttachment[];
  toolCalls?: ToolCallRecord[];
  routedModels?: Array<{ model: string; provider: ProviderId; role: string }>;
  createdAt: number;
}

export interface PendingApproval {
  id: string;
  agentId: string;
  tool: ToolName;
  summary: string;
  detail: string;
  args: Record<string, unknown>;
  createdAt: number;
}

export interface AgentRecord {
  id: string;
  name: string;
  task: string;
  workspaceRoot: string;
  provider: ProviderId;
  model: string;
  mode: AgentMode;
  state: AgentState;
  steps: AgentStep[];
  messages: AgentMessage[];
  toolHistory: ToolCallRecord[];
  diffs: FileDiffRecord[];
  pendingApproval: PendingApproval | null;
  pinned?: boolean;
  parentConversationId?: string | null;
  executionPolicy?: ExecutionPolicy;
  subagents?: SubagentSummary[];
  turnDurationMs?: number;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AgentLogEntry {
  id: string;
  agentId: string;
  agentName: string;
  level: 'info' | 'warn' | 'error' | 'tool' | 'success';
  message: string;
  timestamp: number;
}

export interface FileLockInfo {
  filePath: string;
  agentId: string;
  agentName: string;
  acquiredAt: number;
}

export interface ArtifactRecord {
  id: string;
  agentId: string | null;
  workspaceRoot: string;
  type: ArtifactType;
  title: string;
  summary: string;
  content: string;
  filePath?: string;
  imageDataUrl?: string;
  status: 'draft' | 'ready' | 'approved' | 'rejected';
  createdAt: number;
}

export interface FileNode {
  name: string;
  path: string;
  relativePath: string;
  isDirectory: boolean;
  size: number;
  mtimeMs: number;
  ext: string;
  children?: FileNode[];
}

export interface ReadFileResult {
  ok: boolean;
  path: string;
  name: string;
  kind: 'text' | 'doc' | 'image' | 'binary';
  content: string;
  language: string;
  size: number;
  mimeType?: string;
  dataUrl?: string;
  pages?: number | null;
  truncated?: boolean;
  error?: string;
}

export interface SearchMatch {
  filePath: string;
  relativePath: string;
  line: number;
  column: number;
  preview: string;
}

export interface GitFileStatus {
  path: string;
  status: string;
  staged: boolean;
}

export interface GitDiffFile {
  path: string;
  status: 'M' | 'A' | 'U' | 'D' | 'R';
  staged: boolean;
  additions: number;
  deletions: number;
  hunks: string;
}

export interface GitStatusResult {
  isRepo: boolean;
  branch: string;
  ahead: number;
  behind: number;
  files: GitFileStatus[];
  error?: string;
}

export interface PortInfo {
  port: number;
  pid: number;
  address: string;
  processName: string;
  url: string;
}

export interface GpuStats {
  available: boolean;
  name: string;
  vramUsedMb: number;
  vramTotalMb: number;
  utilizationPct: number;
  temperatureC: number;
  powerW: number;
}

export interface ProblemItem {
  id: string;
  filePath: string;
  relativePath: string;
  line: number;
  column: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  source: string;
}

export interface SkillItem {
  id: string;
  name: string;
  descriptionVi: string;
  descriptionEn: string;
  prompt: string;
  enabled: boolean;
}

export interface AppSettings {
  theme: ThemeId;
  language: LangCode;
  fontSize: number;
  fontFamily: string;
  tabSize: number;
  wordWrap: 'on' | 'off';
  minimap: boolean;
  autoSave: boolean;
  terminalShell: 'powershell' | 'cmd';
  defaultProvider: ProviderId;
  defaultModel: string;
  openaiCompatBaseUrl: string;
  openaiCompatModel: string;
  browserHomeUrl: string;
  agentRequireApprovalForWrite: boolean;
  agentRequireApprovalForDelete: boolean;
  agentRequireApprovalForTerminal: boolean;
  agentMaxIterations: number;
  executionPolicy: ExecutionPolicy;
  interfaceLayout: InterfaceLayout;
  overviewOpenByDefault: boolean;
  commandAllowlist: string[];
  commandDenylist: string[];
  customRules: string;
  leftSidebarWidth: number;
  rightPanelWidth: number;
  bottomPanelHeight: number;
  lastWorkspace: string;
  skills: SkillItem[];
}

export interface ImageGenRequest {
  prompt: string;
  negativePrompt?: string;
  width?: number;
  height?: number;
  steps?: number;
  cfgScale?: number;
  seed?: number;
}

export interface ImageGenResult {
  ok: boolean;
  outputPath?: string;
  dataUrl?: string;
  durationMs?: number;
  error?: string;
}

export interface OpenBrowserEvent {
  url: string;
  agentId?: string;
}

export interface ScreenshotRequestEvent {
  requestId: string;
  url?: string;
  label?: string;
  agentId?: string;
}

export interface AntigravityAPI {
  // Window controls
  window: {
    minimize: () => Promise<void>;
    maximize: () => Promise<void>;
    close: () => Promise<void>;
    isMaximized: () => Promise<boolean>;
    onMaximizedChange: (cb: (maximized: boolean) => void) => () => void;
  };
  // Settings & Credentials
  settings: {
    getAll: () => Promise<AppSettings>;
    update: (partial: Partial<AppSettings>) => Promise<AppSettings>;
    listCredentials: () => Promise<ProviderCredentialStatus[]>;
    saveCredential: (provider: ProviderId, apiKey: string, baseUrl?: string) => Promise<ProviderCredentialStatus>;
    deleteCredential: (provider: ProviderId) => Promise<void>;
  };
  // Filesystem & Workspace
  fs: {
    pickFolder: () => Promise<string | null>;
    pickFiles: () => Promise<ChatAttachment[]>;
    getRecentWorkspaces: () => Promise<string[]>;
    openWorkspace: (dirPath: string) => Promise<{ ok: boolean; root: string; tree: FileNode[]; error?: string }>;
    getTree: (dirPath?: string) => Promise<FileNode[]>;
    readFile: (filePath: string) => Promise<ReadFileResult>;
    writeFile: (filePath: string, content: string) => Promise<{ ok: boolean; error?: string }>;
    createFile: (filePath: string, content?: string) => Promise<{ ok: boolean; error?: string }>;
    createDir: (dirPath: string) => Promise<{ ok: boolean; error?: string }>;
    rename: (oldPath: string, newPath: string) => Promise<{ ok: boolean; error?: string }>;
    move: (sourcePath: string, targetDir: string) => Promise<{ ok: boolean; newPath?: string; error?: string }>;
    copy: (sourcePath: string, targetDir: string) => Promise<{ ok: boolean; newPath?: string; error?: string }>;
    delete: (targetPath: string) => Promise<{ ok: boolean; error?: string }>;
    search: (query: string, opts?: { isRegex?: boolean; caseSensitive?: boolean }) => Promise<SearchMatch[]>;
    replaceAll: (query: string, replacement: string, opts?: { isRegex?: boolean; caseSensitive?: boolean }) => Promise<{ ok: boolean; filesChanged: number; replacements: number }>;
    analyzeImageOcr: (filePath: string, prompt?: string) => Promise<{ ok: boolean; text?: string; error?: string }>;
    revealInExplorer: (targetPath: string) => Promise<void>;
    detectScripts: () => Promise<Array<{ name: string; command: string; source: string }>>;
    onFsChanged: (cb: (event: { root: string; filename: string }) => void) => () => void;
  };
  // Projects
  projects: {
    list: () => Promise<ProjectRecord[]>;
    create: (rootPath: string, name?: string) => Promise<ProjectRecord>;
    update: (project: ProjectRecord) => Promise<ProjectRecord>;
    delete: (id: string) => Promise<void>;
  };
  // Automations
  automations: {
    list: () => Promise<AutomationRecord[]>;
    upsert: (record: Partial<AutomationRecord> & { name: string; prompt: string }) => Promise<AutomationRecord>;
    delete: (id: string) => Promise<void>;
    toggle: (id: string, enabled: boolean) => Promise<AutomationRecord | null>;
    runNow: (id: string) => Promise<{ ok: boolean; conversationId?: string; error?: string }>;
    onUpdated: (cb: (record: AutomationRecord) => void) => () => void;
  };
  // Git Source Control
  git: {
    status: () => Promise<GitStatusResult>;
    diff: (filePath?: string) => Promise<string>;
    detailedDiff: (mode?: 'uncommitted' | 'branch') => Promise<{ isRepo: boolean; branch: string; files: GitDiffFile[]; totalAdditions: number; totalDeletions: number }>;
    stageAll: () => Promise<{ ok: boolean; error?: string }>;
    stageFile: (relPath: string) => Promise<{ ok: boolean; error?: string }>;
    unstageFile: (relPath: string) => Promise<{ ok: boolean; error?: string }>;
    discardFile: (relPath: string, status?: string) => Promise<{ ok: boolean; error?: string }>;
    commit: (message: string) => Promise<{ ok: boolean; output?: string; error?: string }>;
    commitWithOptions: (message: string, opts?: { amend?: boolean; includeUnstaged?: boolean }) => Promise<{ ok: boolean; output?: string; error?: string }>;
    push: () => Promise<{ ok: boolean; output?: string; error?: string }>;
  };
  // Terminal & Ports
  terminal: {
    create: (opts?: { shell?: 'powershell' | 'cmd'; cwd?: string }) => Promise<{ sessionId: string; shell: string; cwd: string }>;
    write: (sessionId: string, data: string) => Promise<void>;
    kill: (sessionId: string) => Promise<void>;
    listPorts: () => Promise<PortInfo[]>;
    onData: (cb: (payload: { sessionId: string; data: string }) => void) => () => void;
    onExit: (cb: (payload: { sessionId: string; code: number | null }) => void) => () => void;
  };
  // AI Providers, GPU & Image Forge
  ai: {
    listModels: () => Promise<ModelInfo[]>;
    getStatus: () => Promise<{ ollamaOnline: boolean; modelCount: number; gpu: GpuStats; previewUrl: string }>;
    unloadVram: () => Promise<void>;
    generateImage: (req: ImageGenRequest) => Promise<ImageGenResult>;
    exportContinueConfig: () => Promise<{ ok: boolean; path?: string; error?: string }>;
  };
  // Multi-Agent Manager
  agents: {
    list: () => Promise<AgentRecord[]>;
    create: (input: { name?: string; task?: string; provider?: ProviderId; model?: string; mode?: AgentMode; executionPolicy?: ExecutionPolicy; workspaceRoot?: string }) => Promise<AgentRecord>;
    sendMessage: (agentId: string, content: string, opts?: { attachments?: ChatAttachment[]; provider?: ProviderId; model?: string; mode?: AgentMode; executionPolicy?: ExecutionPolicy }) => Promise<{ ok: boolean; error?: string }>;
    fork: (agentId: string, upToMessageIndex?: number) => Promise<AgentRecord | null>;
    rename: (agentId: string, title: string) => Promise<AgentRecord | null>;
    togglePin: (agentId: string) => Promise<AgentRecord | null>;
    pause: (agentId: string) => Promise<void>;
    resume: (agentId: string) => Promise<void>;
    stop: (agentId: string) => Promise<void>;
    delete: (agentId: string) => Promise<void>;
    resolveApproval: (approvalId: string, approved: boolean) => Promise<void>;
    applyDiffDecision: (diffId: string, decision: 'approve' | 'revert') => Promise<{ ok: boolean; error?: string }>;
    getLocks: () => Promise<FileLockInfo[]>;
    getLogs: (agentId?: string) => Promise<AgentLogEntry[]>;
    onUpdated: (cb: (agent: AgentRecord) => void) => () => void;
    onDeleted: (cb: (agentId: string) => void) => () => void;
    onLog: (cb: (entry: AgentLogEntry) => void) => () => void;
    onLocksChanged: (cb: (locks: FileLockInfo[]) => void) => () => void;
  };
  // Artifacts
  artifacts: {
    list: (workspaceRoot?: string) => Promise<ArtifactRecord[]>;
    updateStatus: (id: string, status: ArtifactRecord['status']) => Promise<ArtifactRecord | null>;
    delete: (id: string) => Promise<void>;
    onCreated: (cb: (artifact: ArtifactRecord) => void) => () => void;
  };
  // Browser integration
  browser: {
    getPreviewUrl: () => Promise<string>;
    captureScreenshot: (webContentsId: number, label?: string, agentId?: string) => Promise<ArtifactRecord | null>;
    submitScreenshotResult: (requestId: string, artifact: ArtifactRecord | null, error?: string) => Promise<void>;
    inspectPageDom: (webContentsId: number) => Promise<{ ok: boolean; title?: string; url?: string; textPreview?: string; errors?: string[]; error?: string }>;
    onOpenUrl: (cb: (evt: OpenBrowserEvent) => void) => () => void;
    onRequestScreenshot: (cb: (evt: ScreenshotRequestEvent) => void) => () => void;
  };
}

declare global {
  interface Window {
    antigravity: AntigravityAPI;
  }
}
