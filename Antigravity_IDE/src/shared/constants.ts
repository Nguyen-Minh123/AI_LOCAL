import { AppSettings, ModelInfo, ProviderId, SkillItem } from './types';

export const APP_ROOT = 'D:\\AI_Models';
export const ELECTRON_DATA_DIR = `${APP_ROOT}\\System\\ElectronData`;
export const SCREENSHOTS_DIR = `${ELECTRON_DATA_DIR}\\screenshots`;
export const SQLITE_DB_PATH = `${APP_ROOT}\\System\\antigravity_ide.sqlite`;
export const OLLAMA_EXE = `${APP_ROOT}\\Runtime\\ollama\\ollama.exe`;
export const OLLAMA_MODELS_DIR = `${APP_ROOT}\\Kho_Du_Lieu_Models`;
export const OLLAMA_HOST = '127.0.0.1:11434';
export const OLLAMA_URL = `http://${OLLAMA_HOST}`;
export const SD_CLI_EXE = `${APP_ROOT}\\Runtime\\sd_vulkan\\sd-cli.exe`;
export const DREAMSHAPER_MODEL = `${APP_ROOT}\\Kho_Du_Lieu_Models\\DreamShaper_8_pruned.safetensors`;
export const SD_OUTPUT_DIR = `${APP_ROOT}\\Projects\\Generated_Images`;
export const PARSE_DOC_PY = `${APP_ROOT}\\Antigravity_IDE\\tools\\parse_doc.py`;
export const CONTINUE_CONFIG_PATH = `${APP_ROOT}\\Antigravity_IDE\\config\\cau_hinh_vscode_continue.json`;
export const PREVIEW_PORT = 3099;
export const PREVIEW_URL = `http://127.0.0.1:${PREVIEW_PORT}`;

export const AUTO_MODEL_INFO: ModelInfo = {
  id: 'auto',
  name: 'Auto (Multi-Model)',
  provider: 'ollama',
  category: 'Auto Orchestrator',
  descriptionVi: 'Tự chọn & kết hợp nhiều model chuyên biệt song song để xử lý nhanh hơn',
  descriptionEn: 'Auto-selects & coordinates multiple specialist models in parallel',
  supportsVision: true,
  contextLength: 'Multi',
  localInstalled: true,
};

export const LOCAL_MODEL_CATALOG: ModelInfo[] = [
  AUTO_MODEL_INFO,
  {
    id: 'qwen2.5-coder:7b',
    name: 'Qwen 2.5 Coder 7B',
    provider: 'ollama',
    category: 'Coding',
    descriptionVi: 'Lập trình đa năng nhanh, tối ưu RTX 5060',
    descriptionEn: 'Fast general coding, optimized for RTX 5060',
    contextLength: '16K',
  },
  {
    id: 'coder-game-2d3d:7b',
    name: 'Game 2D/3D (16K)',
    provider: 'ollama',
    category: 'Coding',
    descriptionVi: 'Chuyên Canvas, Three.js, Unity, Godot 16K ctx',
    descriptionEn: 'Specialized for Canvas, Three.js, Unity, Godot (16K ctx)',
    contextLength: '16K',
  },
  {
    id: 'coder-web-app:7b',
    name: 'Web & App (16K)',
    provider: 'ollama',
    category: 'Coding',
    descriptionVi: 'Chuyên React, TypeScript, Next.js, Node.js, Tailwind',
    descriptionEn: 'Specialized for React, TypeScript, Next.js, Node.js',
    contextLength: '16K',
  },
  {
    id: 'qwen2.5-coder:14b',
    name: 'Architect 14B',
    provider: 'ollama',
    category: 'Coding',
    descriptionVi: 'Kiến trúc sư dự án lớn, suy luận sâu (RAM+VRAM)',
    descriptionEn: 'Senior architect for large projects & refactors',
    contextLength: '16K',
  },
  {
    id: 'deepseek-r1:8b',
    name: 'DeepSeek-R1 8B',
    provider: 'ollama',
    category: 'Reasoning',
    descriptionVi: 'Phân tích thuật toán, suy luận chuỗi, debug khó',
    descriptionEn: 'Deep reasoning, algorithm analysis & hard debugging',
    contextLength: '16K',
  },
  {
    id: 'qwen3.5:4b',
    name: 'Qwen 3.5 Vision',
    provider: 'ollama',
    category: 'Vision',
    descriptionVi: 'Đọc ảnh UI, chụp màn hình lỗi, OCR tài liệu',
    descriptionEn: 'Reads UI screenshots, error photos & OCR documents',
    supportsVision: true,
    contextLength: '16K',
  },
  {
    id: 'gemma4:e4b',
    name: 'Gemma 4 E4B',
    provider: 'ollama',
    category: 'General',
    descriptionVi: 'Đa năng, tiếng Việt tự nhiên, tóm tắt tài liệu',
    descriptionEn: 'Versatile multilingual assistant & summarizer',
    contextLength: '16K',
  },
  {
    id: 'qwen2.5-coder:1.5b',
    name: 'Coder 1.5B Fast',
    provider: 'ollama',
    category: 'Fast',
    descriptionVi: 'Siêu nhanh cho autocomplete và tác vụ nhỏ',
    descriptionEn: 'Ultra-fast autocomplete and quick edits',
    contextLength: '16K',
  },
];

export const CLOUD_MODEL_CATALOG: ModelInfo[] = [
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    provider: 'gemini',
    category: 'Cloud',
    descriptionVi: 'Mô hình lập trình & agent cao cấp từ Google',
    descriptionEn: 'Google flagship coding & reasoning model',
    supportsVision: true,
    contextLength: '1M',
  },
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'gemini',
    category: 'Cloud',
    descriptionVi: 'Nhanh, tiết kiệm cho tác vụ hàng ngày',
    descriptionEn: 'Fast, low-latency model for daily tasks',
    supportsVision: true,
    contextLength: '1M',
  },
  {
    id: 'claude-sonnet-4-20250514',
    name: 'Claude Sonnet 4',
    provider: 'anthropic',
    category: 'Cloud',
    descriptionVi: 'Anthropic Claude tối ưu sửa mã và kiến trúc',
    descriptionEn: 'Anthropic Claude optimized for code edits',
    supportsVision: true,
    contextLength: '200K',
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'openai',
    category: 'Cloud',
    descriptionVi: 'OpenAI đa phương thức tốc độ cao',
    descriptionEn: 'OpenAI fast multimodal flagship',
    supportsVision: true,
    contextLength: '128K',
  },
  {
    id: 'o3-mini',
    name: 'o3-mini',
    provider: 'openai',
    category: 'Cloud',
    descriptionVi: 'OpenAI suy luận lập trình gọn nhẹ',
    descriptionEn: 'OpenAI compact coding reasoning model',
    contextLength: '200K',
  },
];

export const PROVIDER_META: Record<ProviderId, { label: string; badge: string; needsKey: boolean; defaultBaseUrl?: string }> = {
  ollama: { label: 'Ollama (Local)', badge: 'LOCAL', needsKey: false, defaultBaseUrl: OLLAMA_URL },
  gemini: { label: 'Google Gemini', badge: 'API', needsKey: true, defaultBaseUrl: 'https://generativelanguage.googleapis.com' },
  anthropic: { label: 'Anthropic Claude', badge: 'API', needsKey: true, defaultBaseUrl: 'https://api.anthropic.com' },
  openai: { label: 'OpenAI', badge: 'API', needsKey: true, defaultBaseUrl: 'https://api.openai.com/v1' },
  'openai-compatible': { label: 'OpenAI-Compatible', badge: 'CUSTOM', needsKey: true, defaultBaseUrl: 'http://127.0.0.1:8000/v1' },
};

export const DEFAULT_SKILLS: SkillItem[] = [
  {
    id: 'clean-ts',
    name: 'Clean TypeScript & React',
    descriptionVi: 'Ưu tiên TypeScript chặt chẽ, component nhỏ gọn, xử lý đủ trạng thái loading/error.',
    descriptionEn: 'Prefer strict TypeScript, small reusable components, and complete loading/error states.',
    prompt: 'Always write strict, clean TypeScript and modular React components with proper error and empty states. Avoid any placeholder logic or dead buttons.',
    enabled: true,
  },
  {
    id: 'game-dev-opt',
    name: 'Game Dev 2D/3D Optimization',
    descriptionVi: 'Dùng requestAnimationFrame, delta-time, tránh rác GC trong game loop.',
    descriptionEn: 'Use requestAnimationFrame, delta-time physics, and zero-allocation game loops.',
    prompt: 'For games, use smooth requestAnimationFrame loops with clamped delta time, responsive canvas sizing, keyboard/mouse controls, and clean state resets.',
    enabled: true,
  },
  {
    id: 'verify-before-done',
    name: 'Verify Before Done',
    descriptionVi: 'Luôn chạy build/test hoặc mở trình duyệt kiểm tra trước khi báo hoàn thành.',
    descriptionEn: 'Always run build/tests or inspect in the integrated browser before declaring completion.',
    prompt: 'After modifying code, verify by running relevant checks via execute_terminal or run_tests and report real results.',
    enabled: true,
  },
  {
    id: 'vietnamese-docs',
    name: 'Vietnamese Technical Explanations',
    descriptionVi: 'Giải thích ngắn gọn, rõ ràng bằng tiếng Việt trừ khi người dùng viết tiếng Anh.',
    descriptionEn: 'Match the user language (concise Vietnamese or English technical explanations).',
    prompt: 'Respond concisely in the same language as the user message (Vietnamese by default). Keep code identifiers in English.',
    enabled: true,
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'antigravity-dark',
  language: 'vi',
  fontSize: 13,
  fontFamily: '"Cascadia Code", "JetBrains Mono", Consolas, monospace',
  minimap: false,
  terminalShell: 'powershell',
  defaultProvider: 'ollama',
  defaultModel: 'auto',
  openaiCompatBaseUrl: 'http://127.0.0.1:8000/v1',
  openaiCompatModel: 'gpt-4o-mini',
  browserHomeUrl: PREVIEW_URL,
  agentRequireApprovalForWrite: false,
  agentRequireApprovalForDelete: true,
  agentRequireApprovalForTerminal: true,
  agentMaxIterations: 12,
  executionPolicy: 'request-review',
  interfaceLayout: 'software-engineering',
  overviewOpenByDefault: true,
  commandAllowlist: ['Get-ChildItem', 'ls', 'dir', 'cat', 'type', 'node --version', 'npm --version', 'git status', 'git diff', 'git log'],
  commandDenylist: ['rm -rf', 'Remove-Item -Recurse -Force', 'format ', 'del /s', 'git push --force', 'git reset --hard'],
  customRules: '',
  lastWorkspace: `${APP_ROOT}\\Projects`,
  skills: DEFAULT_SKILLS,
};
