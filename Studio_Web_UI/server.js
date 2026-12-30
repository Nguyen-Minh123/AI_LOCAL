const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, execFile, exec } = require('child_process');

const PORT = 3080;
const HOST = '127.0.0.1';
const ROOT_DIR = path.resolve(__dirname, '..');
const OLLAMA_HOST = '127.0.0.1';
const OLLAMA_PORT = 11434;

const SD_CLI = path.join(ROOT_DIR, 'Runtime', 'sd_vulkan', 'sd-cli.exe');
const OLLAMA_EXE = path.join(ROOT_DIR, 'Runtime', 'ollama', 'ollama.exe');
const SD_MODEL_DIR = path.join(ROOT_DIR, '04_Mo_Hinh_Tao_Hinh_Anh_Game_Web');
const IMG_OUT_DIR = path.join(SD_MODEL_DIR, 'Output_Images');
const HISTORY_FILE = path.join(ROOT_DIR, 'System', 'studio_conversations.json');
const WORKSPACE_STATE_FILE = path.join(ROOT_DIR, 'System', 'workspace_state.json');
const AG_STORE_FILE = path.join(ROOT_DIR, 'System', 'antigravity_store.json');
const DEFAULT_PROJECTS_DIR = path.join(ROOT_DIR, 'Projects');

const fileUndoStack = new Map();
const smartReadCache = new Map(); // key: fullPath -> { mtimeMs, result }

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp']);
const DOC_EXTS = new Set(['.pdf', '.docx', '.xlsx', '.xlsm', '.pptx', '.odt', '.ods', '.odp', '.zip']);

function parseFileWithPython(fullPath, origName) {
  return new Promise((resolve) => {
    const parserPy = path.join(__dirname, 'parse_doc.py');
    execFile('python.exe', ['-X', 'utf8', parserPy, fullPath, origName], {
      timeout: 30000,
      maxBuffer: 10 * 1024 * 1024,
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', TEMP: path.join(ROOT_DIR, 'System', 'Temp'), TMP: path.join(ROOT_DIR, 'System', 'Temp') }
    }, (err, stdout, stderr) => {
      if (err && !stdout) return resolve({ ok: false, error: stderr || err.message });
      try { resolve(JSON.parse(stdout.trim())); }
      catch (e) { resolve({ ok: false, error: stderr || e.message }); }
    });
  });
}

async function analyzeImageWithLocalVision(fullPath, origName) {
  const b64 = fs.readFileSync(fullPath).toString('base64');
  const prompt = 'Hãy đọc toàn bộ chữ viết (OCR chính xác tiếng Việt/Anh), số liệu, bảng biểu và mô tả ngắn gọn nội dung quan trọng có trong bức ảnh này để phục vụ việc phân tích và trích xuất dữ liệu.';
  const res = await ollamaRequest('/api/chat', 'POST', {
    model: 'qwen3.5:4b',
    stream: false,
    messages: [{ role: 'user', content: prompt, images: [b64] }]
  });
  const txt = (res.data && res.data.message && res.data.message.content) ? res.data.message.content.trim() : '';
  if (!txt) throw new Error('Mô hình Vision chưa trả về nội dung (kiểm tra Ollama đang chạy)');
  return txt;
}

async function smartReadWorkspaceItem(relPath, options = {}) {
  const full = resolveWorkspaceFile(relPath);
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
    return { ok: false, path: relPath, error: 'Không tìm thấy tệp' };
  }
  const st = fs.statSync(full);
  const ext = path.extname(full).toLowerCase();
  const cached = smartReadCache.get(full);
  if (cached && cached.mtimeMs === st.mtimeMs && (!options.ocrImage || cached.result.ocrDone)) {
    return cached.result;
  }

  let result;
  if (IMAGE_EXTS.has(ext)) {
    if (options.ocrImage) {
      try {
        const ocrText = await analyzeImageWithLocalVision(full, path.basename(full));
        result = { ok: true, path: relPath, kind: 'image', type: ext.slice(1).toUpperCase(), size: st.size, ocrDone: true, text: ocrText, serveUrl: '/api/workspace/serve/' + encodeURI(relPath) };
      } catch (e) {
        result = { ok: true, path: relPath, kind: 'image', type: ext.slice(1).toUpperCase(), size: st.size, ocrDone: false, text: `[Lỗi đọc ảnh Vision: ${e.message}]`, serveUrl: '/api/workspace/serve/' + encodeURI(relPath) };
      }
    } else {
      result = { ok: true, path: relPath, kind: 'image', type: ext.slice(1).toUpperCase(), size: st.size, ocrDone: false, text: '', serveUrl: '/api/workspace/serve/' + encodeURI(relPath) };
    }
  } else if (DOC_EXTS.has(ext)) {
    const parsed = await parseFileWithPython(full, path.basename(full));
    if (parsed.ok) {
      result = { ok: true, path: relPath, kind: 'document', type: parsed.type, pages: parsed.pages, chars: parsed.chars, truncated: parsed.truncated, text: parsed.text };
    } else {
      result = { ok: false, path: relPath, kind: 'document', error: parsed.error || 'Lỗi trích xuất tài liệu' };
    }
  } else {
    if (st.size > 1024 * 1024) {
      const parsed = await parseFileWithPython(full, path.basename(full));
      result = parsed.ok
        ? { ok: true, path: relPath, kind: 'text', type: ext.slice(1).toUpperCase() || 'FILE', chars: parsed.chars, text: parsed.text }
        : { ok: false, path: relPath, error: parsed.error };
    } else {
      const content = fs.readFileSync(full, 'utf8');
      result = { ok: true, path: relPath, kind: 'text', type: ext.slice(1).toUpperCase() || 'TEXT', chars: content.length, text: content };
    }
  }

  if (result.ok) smartReadCache.set(full, { mtimeMs: st.mtimeMs, result });
  return result;
}

const DEFAULT_AG_STORE = {
  rules: '',
  enabledSkills: ['clean-architecture'],
  artifacts: [],
  automations: [
    {
      id: 'auto_review',
      title: 'Review Code & Tối ưu FPS / Hiệu năng dự án',
      prompt: 'Hãy kiểm tra danh sách file và nội dung dự án hiện tại, phát hiện bug tiềm ẩn, điểm nghẽn hiệu năng/FPS và đề xuất cải tiến ngắn gọn.',
      model: 'qwen2.5-coder:7b',
      intervalMin: 0,
      enabled: true,
      lastRun: null,
      lastResult: ''
    },
    {
      id: 'auto_todo',
      title: 'Tổng hợp Tiến độ & Việc cần làm (Task Roadmap)',
      prompt: 'Phân tích cấu trúc dự án hiện tại và lập danh sách Checklist các tính năng đã có + các bước tiếp theo nên phát triển.',
      model: 'deepseek-r1:8b',
      intervalMin: 0,
      enabled: true,
      lastRun: null,
      lastResult: ''
    }
  ]
};

function loadAgStore() {
  try {
    if (fs.existsSync(AG_STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AG_STORE_FILE, 'utf8'));
      return { ...DEFAULT_AG_STORE, ...parsed };
    }
  } catch (_) {}
  return JSON.parse(JSON.stringify(DEFAULT_AG_STORE));
}

function saveAgStore(data) {
  fs.mkdirSync(path.dirname(AG_STORE_FILE), { recursive: true });
  fs.writeFileSync(AG_STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

if (!fs.existsSync(IMG_OUT_DIR)) fs.mkdirSync(IMG_OUT_DIR, { recursive: true });
if (!fs.existsSync(DEFAULT_PROJECTS_DIR)) fs.mkdirSync(DEFAULT_PROJECTS_DIR, { recursive: true });

const ISOLATED_ENV = {
  ...process.env,
  USERPROFILE: path.join(ROOT_DIR, 'System', 'Home'),
  HOMEDRIVE: 'D:',
  HOMEPATH: '\\AI_Models\\System\\Home',
  LOCALAPPDATA: path.join(ROOT_DIR, 'System', 'Home', 'AppData', 'Local'),
  APPDATA: path.join(ROOT_DIR, 'System', 'Home', 'AppData', 'Roaming'),
  TEMP: path.join(ROOT_DIR, 'System', 'Temp'),
  TMP: path.join(ROOT_DIR, 'System', 'Temp'),
  OLLAMA_MODELS: path.join(ROOT_DIR, 'Kho_Du_Lieu_Models'),
  OLLAMA_HOST: `${OLLAMA_HOST}:${OLLAMA_PORT}`
};

let ollamaSpawning = false;
let ollamaChild = null;
let shuttingDown = false;

function ensureOllamaRunning() {
  if (shuttingDown || ollamaSpawning || !fs.existsSync(OLLAMA_EXE)) return;
  const req = http.get({ hostname: OLLAMA_HOST, port: OLLAMA_PORT, path: '/api/version', timeout: 1500 }, (res) => {
    res.resume();
  });
  req.on('error', () => {
    if (shuttingDown || ollamaSpawning) return;
    ollamaSpawning = true;
    console.log('[MinhPhe studio] Dang khoi chay Ollama Portable tu D:\\AI_Models...');
    ollamaChild = spawn(OLLAMA_EXE, ['serve'], {
      cwd: path.dirname(OLLAMA_EXE),
      env: ISOLATED_ENV,
      detached: false,
      stdio: 'ignore',
      windowsHide: true
    });
    ollamaChild.on('exit', () => { ollamaSpawning = false; ollamaChild = null; });
    setTimeout(() => { ollamaSpawning = false; }, 4000);
  });
}
ensureOllamaRunning();
const ollamaWatchInterval = setInterval(ensureOllamaRunning, 8000);

const MODEL_CATALOG = [
  {
    id: 'qwen2.5-coder:7b',
    category: 'coding',
    badge: 'Lập trình • Nhanh (GPU)',
    name: 'Qwen 2.5 Coder 7B (Chuyên gia Code Đa năng)',
    desc: 'Chạy 100% trên RTX 5060 cực nhanh. Giỏi viết code Web, App, Game, Python, C#, JS/TS, SQL.'
  },
  {
    id: 'coder-game-2d3d:7b',
    category: 'coding',
    badge: 'Game 2D/3D • 16K Context',
    name: 'Chuyên gia Làm Game 2D & 3D (Unity / Godot / Unreal / WebGL)',
    desc: 'Tinh chỉnh chuyên sâu cho lập trình Game 2D/3D: C# Unity, GDScript Godot 4, C++ Unreal, Shader, ECS & tối ưu FPS.'
  },
  {
    id: 'coder-web-app:7b',
    category: 'coding',
    badge: 'Web & App • 16K Context',
    name: 'Chuyên gia Full-Stack Web & Mobile App',
    desc: 'Tinh chỉnh chuyên sâu cho dự án Web (React/Next.js/Node) & App (Flutter/React Native/Desktop), thiết kế API & Database.'
  },
  {
    id: 'qwen2.5-coder:14b',
    category: 'coding',
    badge: 'Kiến trúc sư 14B • Dự án lớn',
    name: 'Qwen 2.5 Coder 14B (Kiến trúc sư Dự án lớn)',
    desc: 'Mô hình 14 tỷ tham số (kết hợp RTX 5060 + 32GB RAM). Chuyên giải quyết module lớn, kiến trúc phức tạp, refactor sâu.'
  },
  {
    id: 'deepseek-r1:8b',
    category: 'reasoning',
    badge: 'Phân tích & Suy luận sâu',
    name: 'DeepSeek-R1 8B (Suy luận từng bước & Toán 3D/Thuật toán)',
    desc: 'Tự suy nghĩ từng bước trước khi trả lời. Rất mạnh khi phân tích hệ thống lớn, tìm bug hóc búa, toán vector 3D & vật lý game.'
  },
  {
    id: 'qwen3.5:4b',
    category: 'vision',
    badge: 'Đọc Ảnh UI/Lỗi • Đa năng',
    name: 'Qwen 3.5 Multimodal 4B (Đọc Hình Ảnh, Giao diện UI & Chat)',
    desc: 'Gửi ảnh chụp màn hình lỗi, bản vẽ wireframe UI để AI đọc hiểu và chuyển thành code HTML/CSS/App. Hỗ trợ suy luận.'
  },
  {
    id: 'gemma4:e4b',
    category: 'vision',
    badge: 'Đa phương thức • Google',
    name: 'Google Gemma 4 E4B (Trợ lý Đa năng, Đọc Ảnh & Lên ý tưởng)',
    desc: 'Mô hình thế hệ mới của Google: đọc ảnh, viết tài liệu thiết kế Game (GDD), đặc tả dự án (PRD), dịch thuật & hỏi đáp tiếng Việt.'
  },
  {
    id: 'qwen2.5-coder:1.5b',
    category: 'rag',
    badge: 'Autocomplete siêu tốc',
    name: 'Qwen 2.5 Coder 1.5B (Gợi ý code tức thì cho VS Code)',
    desc: 'Phản hồi < 0.1 giây. Dùng làm AI tự động điền code (Tab-Autocomplete) khi gắn vào VS Code.'
  }
];

/* Workspace State & Safety Sandbox */
let workspaceState = { active: DEFAULT_PROJECTS_DIR, recent: [DEFAULT_PROJECTS_DIR] };
try {
  if (fs.existsSync(WORKSPACE_STATE_FILE)) {
    const loaded = JSON.parse(fs.readFileSync(WORKSPACE_STATE_FILE, 'utf8'));
    if (loaded.active && fs.existsSync(loaded.active)) workspaceState = loaded;
  }
} catch (_) {}

function saveWorkspaceState() {
  try { fs.writeFileSync(WORKSPACE_STATE_FILE, JSON.stringify(workspaceState, null, 2), 'utf8'); } catch (_) {}
}

function isSafeWorkspaceDir(dirPath) {
  const norm = path.resolve(dirPath).toLowerCase();
  const blocked = [
    'c:\\', 'c:\\windows', 'c:\\program files', 'c:\\program files (x86)', 'c:\\programdata',
    path.join(ROOT_DIR, 'runtime').toLowerCase(),
    path.join(ROOT_DIR, 'kho_du_lieu_models').toLowerCase(),
    path.join(ROOT_DIR, 'system').toLowerCase()
  ];
  for (const b of blocked) {
    if (norm === b || (b !== 'c:\\' && norm.startsWith(b + '\\'))) return false;
  }
  return true;
}

function resolveWorkspaceFile(relPath) {
  const cleanRel = String(relPath || '').replace(/^[/\\]+/, '');
  const full = path.resolve(workspaceState.active, cleanRel);
  const base = path.resolve(workspaceState.active);
  if (full !== base && !full.toLowerCase().startsWith(base.toLowerCase() + path.sep)) {
    throw new Error('Đường dẫn nằm ngoài thư mục Workspace đang mở!');
  }
  return full;
}

const IGNORED_DIRS = new Set(['node_modules', '.git', '.vs', 'bin', 'obj', 'Library', 'Temp', 'dist', 'build', '__pycache__', '.next', 'Kho_Du_Lieu_Models', 'Runtime', 'System']);

function scanWorkspaceTree(dir, relBase = '', out = [], limit = 450) {
  if (out.length >= limit || !fs.existsSync(dir)) return out;
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  entries.sort((a, b) => (b.isDirectory() - a.isDirectory()) || a.name.localeCompare(b.name));
  for (const ent of entries) {
    if (out.length >= limit) break;
    if (ent.isDirectory() && IGNORED_DIRS.has(ent.name)) continue;
    const rel = relBase ? `${relBase}/${ent.name}` : ent.name;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push({ path: rel, name: ent.name, type: 'dir' });
      scanWorkspaceTree(full, rel, out, limit);
    } else {
      let size = 0;
      try { size = fs.statSync(full).size; } catch (_) {}
      out.push({ path: rel, name: ent.name, type: 'file', size });
    }
  }
  return out;
}

function listDefaultProjects() {
  if (!fs.existsSync(DEFAULT_PROJECTS_DIR)) return [];
  return fs.readdirSync(DEFAULT_PROJECTS_DIR, { withFileTypes: true })
    .filter(e => e.isDirectory())
    .map(e => ({ name: e.name, path: path.join(DEFAULT_PROJECTS_DIR, e.name) }));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function findSdModels() {
  if (!fs.existsSync(SD_MODEL_DIR)) return [];
  return fs.readdirSync(SD_MODEL_DIR)
    .filter(f => /\.(safetensors|ckpt|gguf)$/i.test(f))
    .map(f => ({
      filename: f,
      fullPath: path.join(SD_MODEL_DIR, f),
      sizeMB: Math.round(fs.statSync(path.join(SD_MODEL_DIR, f)).size / (1024 * 1024))
    }));
}

function ollamaRequest(apiPath, method = 'GET', bodyObj = null) {
  return new Promise((resolve, reject) => {
    const payload = bodyObj ? Buffer.from(JSON.stringify(bodyObj), 'utf8') : null;
    const req = http.request({
      hostname: OLLAMA_HOST,
      port: OLLAMA_PORT,
      path: apiPath,
      method,
      headers: payload ? {
        'Content-Type': 'application/json',
        'Content-Length': payload.length
      } : {}
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, data: JSON.parse(data || '{}') }); }
        catch { resolve({ status: res.statusCode, data: { raw: data } }); }
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function unloadRunningOllamaModels() {
  try {
    const ps = await ollamaRequest('/api/ps', 'GET');
    if (ps.data && Array.isArray(ps.data.models)) {
      for (const m of ps.data.models) {
        await ollamaRequest('/api/generate', 'POST', { model: m.name, keep_alive: 0 });
      }
    }
  } catch (_) {}
}

let sdBusy = false;
let gpuCache = { ts: 0, data: null };

function getGpuStats() {
  return new Promise((resolve) => {
    const now = Date.now();
    if (gpuCache.data && now - gpuCache.ts < 2500) {
      resolve(gpuCache.data);
      return;
    }
    execFile(
      'nvidia-smi',
      ['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw', '--format=csv,noheader,nounits'],
      { timeout: 2000, windowsHide: true },
      (err, stdout) => {
        if (err || !stdout) { resolve({ available: false }); return; }
        const line = stdout.trim().split('\n')[0] || '';
        const parts = line.split(',').map(s => s.trim());
        if (parts.length < 6) { resolve({ available: false }); return; }
        const data = {
          available: true,
          name: parts[0],
          utilPct: Number(parts[1]) || 0,
          memUsedMB: Number(parts[2]) || 0,
          memTotalMB: Number(parts[3]) || 8151,
          tempC: Number(parts[4]) || 0,
          powerW: Number(parts[5]) || 0
        };
        gpuCache = { ts: Date.now(), data };
        resolve(data);
      }
    );
  });
}

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm'
};

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${HOST}:${PORT}`);
  const pathname = urlObj.pathname;

  // Serve UI, Brand Icons & PWA Standalone Manifest
  if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
    return;
  }
  if (req.method === 'GET' && pathname === '/logo.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
    fs.createReadStream(path.join(__dirname, 'logo.svg')).pipe(res);
    return;
  }
  if (req.method === 'GET' && pathname === '/icon-256.png') {
    res.writeHead(200, { 'Content-Type': 'image/png' });
    fs.createReadStream(path.join(__dirname, 'icon-256.png')).pipe(res);
    return;
  }
  if (req.method === 'GET' && pathname === '/minhphe.ico') {
    res.writeHead(200, { 'Content-Type': 'image/x-icon' });
    fs.createReadStream(path.join(__dirname, 'minhphe.ico')).pipe(res);
    return;
  }
  if (req.method === 'GET' && pathname === '/manifest.json') {
    sendJson(res, 200, {
      name: 'MinhPhe studio',
      short_name: 'MinhPhe',
      start_url: '/',
      display: 'standalone',
      background_color: '#000000',
      theme_color: '#000000',
      icons: [
        { src: '/icon-256.png', sizes: '256x256', type: 'image/png' },
        { src: '/logo.svg', sizes: 'any', type: 'image/svg+xml' }
      ]
    });
    return;
  }

  // Graceful Shutdown (called automatically when MinhPhe_Studio.exe window closes)
  if (req.method === 'POST' && pathname === '/api/shutdown') {
    shuttingDown = true;
    clearInterval(ollamaWatchInterval);
    sendJson(res, 200, { ok: true, message: 'Shutting down AI processes and freeing VRAM...' });
    setTimeout(() => {
      if (ollamaChild) { try { ollamaChild.kill('SIGTERM'); } catch (_) {} }
      exec('taskkill /F /IM ollama.exe /IM ollama_llama_server.exe /IM sd-cli.exe', { windowsHide: true }, () => {
        server.close(() => process.exit(0));
        setTimeout(() => process.exit(0), 500);
      });
    }, 100);
    return;
  }

  // Serve generated images
  if (req.method === 'GET' && pathname.startsWith('/generated/')) {
    const fileName = path.basename(decodeURIComponent(pathname.replace('/generated/', '')));
    const filePath = path.join(IMG_OUT_DIR, fileName);
    if (fs.existsSync(filePath)) {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404); res.end('Not found');
    }
    return;
  }

  // Serve active workspace files statically for Multi-File Web & 2D/3D Game Live Preview
  if (req.method === 'GET' && pathname.startsWith('/api/workspace/serve/')) {
    try {
      const rel = decodeURIComponent(pathname.replace('/api/workspace/serve/', '')) || 'index.html';
      const target = resolveWorkspaceFile(rel);
      if (fs.existsSync(target) && fs.statSync(target).isFile()) {
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        fs.createReadStream(target).pipe(res);
      } else {
        res.writeHead(404); res.end('File not found in workspace');
      }
    } catch (e) {
      res.writeHead(403); res.end(e.message);
    }
    return;
  }

  // Workspace Info
  if (req.method === 'GET' && pathname === '/api/workspace/info') {
    if (!fs.existsSync(workspaceState.active)) workspaceState.active = DEFAULT_PROJECTS_DIR;
    sendJson(res, 200, {
      workspace: workspaceState.active,
      recent: workspaceState.recent.filter(p => fs.existsSync(p)),
      projects: listDefaultProjects(),
      defaultProjectsDir: DEFAULT_PROJECTS_DIR
    });
    return;
  }

  // Open or Create Workspace Folder
  if (req.method === 'POST' && pathname === '/api/workspace/open') {
    try {
      const body = await readJsonBody(req);
      let targetDir = '';
      if (body.createName) {
        const safeName = String(body.createName).replace(/[<>:"/\\|?*]+/g, '_').trim();
        if (!safeName) return sendJson(res, 400, { error: 'Tên dự án không hợp lệ' });
        targetDir = path.join(DEFAULT_PROJECTS_DIR, safeName);
        fs.mkdirSync(targetDir, { recursive: true });
      } else if (body.path) {
        targetDir = path.resolve(String(body.path));
        if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
          return sendJson(res, 404, { error: 'Thư mục không tồn tại: ' + targetDir });
        }
      } else {
        return sendJson(res, 400, { error: 'Thiếu đường dẫn hoặc tên dự án' });
      }
      if (!isSafeWorkspaceDir(targetDir)) {
        return sendJson(res, 403, { error: 'Không cho phép mở thư mục hệ thống để đảm bảo an toàn!' });
      }
      workspaceState.active = targetDir;
      workspaceState.recent = [targetDir, ...workspaceState.recent.filter(p => p.toLowerCase() !== targetDir.toLowerCase())].slice(0, 8);
      saveWorkspaceState();
      sendJson(res, 200, { ok: true, workspace: targetDir, recent: workspaceState.recent, projects: listDefaultProjects() });
    } catch (e) {
      sendJson(res, 500, { error: e.message });
    }
    return;
  }

  // Browse filesystem drives & subdirectories for built-in Visual Folder Picker Modal
  if (req.method === 'GET' && pathname === '/api/fs/list') {
    try {
      const rawDir = (urlObj.searchParams.get('dir') || '').trim();
      const drives = [];
      for (const letter of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
        const drv = `${letter}:\\`;
        try { if (fs.existsSync(drv)) drives.push(drv); } catch (_) {}
      }
      if (!rawDir) {
        return sendJson(res, 200, { current: '', parent: '', drives, folders: drives.map(d => ({ name: d, path: d })) });
      }
      const target = path.resolve(rawDir);
      if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
        return sendJson(res, 404, { error: 'Thư mục không tồn tại: ' + target, drives });
      }
      let entries = [];
      try { entries = fs.readdirSync(target, { withFileTypes: true }); } catch (e) {
        return sendJson(res, 403, { error: 'Không có quyền đọc thư mục này', current: target, parent: path.dirname(target), drives, folders: [] });
      }
      const folders = entries
        .filter(e => e.isDirectory() && !e.name.startsWith('$') && e.name !== 'System Volume Information')
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(e => ({ name: e.name, path: path.join(target, e.name) }));
      const parent = path.dirname(target);
      sendJson(res, 200, {
        current: target,
        parent: parent === target ? '' : parent,
        drives,
        folders,
        canOpen: isSafeWorkspaceDir(target)
      });
    } catch (e) {
      sendJson(res, 500, { error: e.message });
    }
    return;
  }

  // Native Modern Windows File Explorer Folder Picker (always-on-top, crisp HiDPI, full UTF-8 Vietnamese)
  if (req.method === 'POST' && pathname === '/api/workspace/browse') {
    const pickerPy = path.join(__dirname, 'pick_folder.py');
    const initialDir = fs.existsSync(workspaceState.active) ? workspaceState.active : DEFAULT_PROJECTS_DIR;
    execFile('python.exe', ['-X', 'utf8', pickerPy, initialDir], {
      timeout: 120000,
      windowsHide: true,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    }, (err, stdout) => {
      const picked = (stdout || '').trim();
      if (!picked) return sendJson(res, 200, { cancelled: true });
      if (!isSafeWorkspaceDir(picked)) return sendJson(res, 403, { error: 'Không cho phép mở thư mục hệ thống!' });
      workspaceState.active = picked;
      workspaceState.recent = [picked, ...workspaceState.recent.filter(p => p.toLowerCase() !== picked.toLowerCase())].slice(0, 8);
      saveWorkspaceState();
      sendJson(res, 200, { ok: true, workspace: picked, recent: workspaceState.recent });
    });
    return;
  }

  // Workspace File Tree
  if (req.method === 'GET' && pathname === '/api/workspace/tree') {
    const tree = scanWorkspaceTree(workspaceState.active);
    sendJson(res, 200, { workspace: workspaceState.active, items: tree });
    return;
  }

  // Workspace Read / Write / Delete File
  if (pathname === '/api/workspace/file') {
    try {
      if (req.method === 'GET') {
        const rel = urlObj.searchParams.get('path') || '';
        const full = resolveWorkspaceFile(rel);
        if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return sendJson(res, 404, { error: 'Không tìm thấy tệp' });
        const st = fs.statSync(full);
        if (st.size > 1024 * 1024) return sendJson(res, 413, { error: 'Tệp vượt quá 1 MB' });
        const content = fs.readFileSync(full, 'utf8');
        return sendJson(res, 200, { path: rel, content, size: st.size });
      }
      if (req.method === 'POST') {
        const body = await readJsonBody(req);
        const rel = String(body.path || '').trim();
        if (!rel) return sendJson(res, 400, { error: 'Thiếu đường dẫn tệp' });
        const full = resolveWorkspaceFile(rel);
        const existedBefore = fs.existsSync(full) && fs.statSync(full).isFile();
        const prevContent = existedBefore ? fs.readFileSync(full, 'utf8') : '';
        const nextContent = String(body.content ?? '');

        // Push undo snapshot
        const stack = fileUndoStack.get(full) || [];
        stack.push({ existed: existedBefore, content: prevContent, ts: Date.now() });
        if (stack.length > 20) stack.shift();
        fileUndoStack.set(full, stack);

        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, nextContent, 'utf8');

        const oldLines = existedBefore ? prevContent.split('\n').length : 0;
        const newLines = nextContent.split('\n').length;
        return sendJson(res, 200, {
          ok: true,
          path: rel,
          fullPath: full,
          existedBefore,
          prevContent: prevContent.slice(0, 40000),
          linesAdded: Math.max(0, newLines - oldLines) || (nextContent !== prevContent ? newLines : 0),
          linesRemoved: Math.max(0, oldLines - newLines),
          canUndo: true
        });
      }
      if (req.method === 'DELETE') {
        const rel = urlObj.searchParams.get('path') || '';
        const full = resolveWorkspaceFile(rel);
        if (fs.existsSync(full) && fs.statSync(full).isFile()) fs.unlinkSync(full);
        return sendJson(res, 200, { ok: true, path: rel });
      }
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
  }

  // Smart Workspace Item Reader (Reads Text, PDF/DOCX/XLSX/PPTX, and Vision-OCR for Images!)
  if (req.method === 'POST' && pathname === '/api/workspace/read-smart') {
    try {
      const body = await readJsonBody(req);
      const rel = String(body.path || '').trim();
      if (!rel) return sendJson(res, 400, { error: 'Thiếu đường dẫn tệp' });
      const resItem = await smartReadWorkspaceItem(rel, { ocrImage: Boolean(body.ocrImage) });
      return sendJson(res, resItem.ok ? 200 : 400, resItem);
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
  }

  // Batch Workspace Context Reader for MinhPhe Agent (reads selected/all docs & OCRs images in folder)
  if (req.method === 'POST' && pathname === '/api/workspace/read-batch') {
    try {
      const body = await readJsonBody(req);
      const tree = scanWorkspaceTree(workspaceState.active).filter(i => i.type === 'file');
      let targets = Array.isArray(body.paths) && body.paths.length
        ? body.paths
        : tree.map(i => i.path);
      targets = targets.slice(0, 12); // Cap at 12 files per turn for fast RTX 5060 response
      const includeImages = body.includeImages !== false;
      const results = [];
      let totalChars = 0;
      const MAX_TOTAL_CHARS = 38000;

      for (const rel of targets) {
        if (totalChars >= MAX_TOTAL_CHARS) break;
        const ext = path.extname(rel).toLowerCase();
        if (IMAGE_EXTS.has(ext) && !includeImages) continue;
        const item = await smartReadWorkspaceItem(rel, { ocrImage: includeImages });
        if (item.ok) {
          let txt = item.text || '';
          const remain = MAX_TOTAL_CHARS - totalChars;
          if (txt.length > remain) txt = txt.slice(0, remain) + '\n[... rút gọn ...]';
          totalChars += txt.length;
          results.push({ path: item.path, kind: item.kind, type: item.type, pages: item.pages || null, chars: txt.length, text: txt });
        }
      }
      return sendJson(res, 200, { ok: true, workspace: workspaceState.active, count: results.length, totalFilesInWorkspace: tree.length, items: results });
    } catch (e) {
      return sendJson(res, 500, { error: e.message });
    }
  }

  // Workspace Undo File Edit (Antigravity Rollback)
  if (req.method === 'POST' && pathname === '/api/workspace/undo') {
    try {
      const body = await readJsonBody(req);
      const rel = String(body.path || '').trim();
      const full = resolveWorkspaceFile(rel);
      const stack = fileUndoStack.get(full) || [];
      if (!stack.length) return sendJson(res, 404, { error: 'Không có lịch sử hoàn tác cho tệp này' });
      const snap = stack.pop();
      if (snap.existed) {
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, snap.content, 'utf8');
      } else if (fs.existsSync(full)) {
        fs.unlinkSync(full);
      }
      return sendJson(res, 200, { ok: true, path: rel, restoredExisted: snap.existed, remainingUndos: stack.length });
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
  }

  // Workspace Codebase Search (Grep across active project)
  if (req.method === 'GET' && pathname === '/api/workspace/search') {
    try {
      const q = (urlObj.searchParams.get('q') || '').trim();
      if (!q) return sendJson(res, 200, { matches: [] });
      const qLow = q.toLowerCase();
      const tree = scanWorkspaceTree(workspaceState.active);
      const matches = [];
      const textExt = /\.(js|ts|jsx|tsx|html|htm|css|scss|json|md|txt|py|cs|cpp|c|h|hpp|gd|shader|hlsl|glsl|sql|dart|java|kt|xml|yaml|yml|bat|ps1)$/i;
      for (const item of tree) {
        if (matches.length >= 60) break;
        if (item.type !== 'file' || item.size > 512 * 1024 || !textExt.test(item.name)) continue;
        try {
          const full = resolveWorkspaceFile(item.path);
          const lines = fs.readFileSync(full, 'utf8').split('\n');
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].toLowerCase().includes(qLow)) {
              matches.push({ path: item.path, line: i + 1, text: lines[i].trim().slice(0, 160) });
              if (matches.length >= 60) break;
            }
          }
        } catch (_) {}
      }
      return sendJson(res, 200, { query: q, matches });
    } catch (e) {
      return sendJson(res, 500, { error: e.message });
    }
  }

  // Antigravity Customizations Store (Rules/Memory, Skills, Artifacts, Automations)
  if (pathname === '/api/antigravity/store') {
    if (req.method === 'GET') {
      return sendJson(res, 200, loadAgStore());
    }
    if (req.method === 'POST') {
      try {
        const current = loadAgStore();
        const patch = await readJsonBody(req);
        const merged = { ...current, ...patch };
        saveAgStore(merged);
        return sendJson(res, 200, { ok: true, store: merged });
      } catch (e) {
        return sendJson(res, 400, { error: e.message });
      }
    }
  }

  // Workspace Integrated Terminal Runner (strictly scoped to activeWorkspace)
  if (req.method === 'POST' && pathname === '/api/workspace/run') {
    try {
      const body = await readJsonBody(req);
      const command = String(body.command || '').trim();
      if (!command) return sendJson(res, 400, { error: 'Chưa nhập lệnh' });
      exec(command, {
        cwd: workspaceState.active,
        shell: 'powershell.exe',
        timeout: 25000,
        maxBuffer: 2 * 1024 * 1024,
        windowsHide: true,
        env: { ...process.env, TEMP: path.join(ROOT_DIR, 'System', 'Temp'), TMP: path.join(ROOT_DIR, 'System', 'Temp') }
      }, (err, stdout, stderr) => {
        sendJson(res, 200, {
          ok: !err,
          exitCode: err && typeof err.code === 'number' ? err.code : 0,
          stdout: stdout || '',
          stderr: stderr || (err && !stderr ? err.message : '')
        });
      });
    } catch (e) {
      sendJson(res, 400, { error: e.message });
    }
    return;
  }

  // Status & installed models
  if (req.method === 'GET' && pathname === '/api/status') {
    try {
      const tags = await ollamaRequest('/api/tags', 'GET');
      const ps = await ollamaRequest('/api/ps', 'GET');
      const installed = (tags.data.models || []).map(m => ({
        name: m.name,
        sizeGB: +(m.size / (1024 ** 3)).toFixed(2),
        modified: m.modified_at
      }));
      sendJson(res, 200, {
        ollamaOnline: true,
        installed,
        running: ps.data.models || [],
        catalog: MODEL_CATALOG,
        sdModels: findSdModels(),
        sdReady: fs.existsSync(SD_CLI) && findSdModels().length > 0,
        rootDir: ROOT_DIR
      });
    } catch (err) {
      sendJson(res, 200, {
        ollamaOnline: false,
        error: err.message,
        installed: [],
        running: [],
        catalog: MODEL_CATALOG,
        sdModels: findSdModels(),
        sdReady: fs.existsSync(SD_CLI) && findSdModels().length > 0,
        rootDir: ROOT_DIR
      });
    }
    return;
  }

  // Live RTX 5060 GPU telemetry
  if (req.method === 'GET' && pathname === '/api/gpu') {
    sendJson(res, 200, await getGpuStats());
    return;
  }

  // Universal Offline Document Parser (PDF, DOCX, XLSX, PPTX, ODT/ODS, CSV, Code, ZIP, any file)
  if (req.method === 'POST' && pathname === '/api/parse-file') {
    try {
      const body = await readJsonBody(req);
      const origName = path.basename(String(body.filename || 'document.txt'));
      const b64 = String(body.base64 || '');
      if (!b64) return sendJson(res, 400, { error: 'Thiếu dữ liệu tệp' });
      const buf = Buffer.from(b64, 'base64');
      if (buf.length > 35 * 1024 * 1024) return sendJson(res, 413, { error: 'Tệp vượt quá giới hạn 35 MB' });

      const safeTempName = `doc_${Date.now()}_${origName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const tempPath = path.join(ROOT_DIR, 'System', 'Temp', safeTempName);
      fs.writeFileSync(tempPath, buf);

      const parserPy = path.join(__dirname, 'parse_doc.py');
      execFile('python.exe', ['-X', 'utf8', parserPy, tempPath, origName], {
        timeout: 30000,
        maxBuffer: 10 * 1024 * 1024,
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', TEMP: path.join(ROOT_DIR, 'System', 'Temp'), TMP: path.join(ROOT_DIR, 'System', 'Temp') }
      }, (err, stdout, stderr) => {
        try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch (_) {}
        if (err && !stdout) return sendJson(res, 500, { error: stderr || err.message });
        try {
          const parsed = JSON.parse(stdout.trim());
          sendJson(res, parsed.ok ? 200 : 400, parsed);
        } catch (pe) {
          sendJson(res, 500, { error: 'Lỗi phân tích đầu ra: ' + (stderr || pe.message) });
        }
      });
    } catch (e) {
      sendJson(res, 400, { error: e.message });
    }
    return;
  }

  // VS Code Continue config
  if (req.method === 'GET' && pathname === '/api/vscode-config') {
    const cfgPath = path.join(ROOT_DIR, '05_Mo_Hinh_Doc_Codebase_Du_An_Lon', 'cau_hinh_vscode_continue.json');
    if (fs.existsSync(cfgPath)) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      fs.createReadStream(cfgPath).pipe(res);
    } else {
      sendJson(res, 404, {});
    }
    return;
  }

  // Stream chat from Ollama
  if (req.method === 'POST' && pathname === '/api/chat') {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      const payload = Buffer.concat(chunks);
      const proxyReq = http.request({
        hostname: OLLAMA_HOST,
        port: OLLAMA_PORT,
        path: '/api/chat',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': payload.length
        }
      }, (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 200, {
          'Content-Type': 'application/x-ndjson; charset=utf-8',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive'
        });
        proxyRes.pipe(res);
      });
      proxyReq.on('error', (e) => {
        sendJson(res, 502, { error: 'Không kết nối được Ollama cục bộ: ' + e.message });
      });
      res.on('close', () => {
        if (!res.writableEnded) {
          try { proxyReq.destroy(); } catch (_) {}
        }
      });
      proxyReq.write(payload);
      proxyReq.end();
    });
    return;
  }

  // Unload VRAM helper
  if (req.method === 'POST' && pathname === '/api/unload') {
    await unloadRunningOllamaModels();
    sendJson(res, 200, { ok: true });
    return;
  }

  // List generated images
  if (req.method === 'GET' && pathname === '/api/images') {
    const files = fs.existsSync(IMG_OUT_DIR)
      ? fs.readdirSync(IMG_OUT_DIR)
          .filter(f => /\.png$/i.test(f))
          .map(f => {
            const st = fs.statSync(path.join(IMG_OUT_DIR, f));
            let meta = {};
            const metaPath = path.join(IMG_OUT_DIR, f.replace(/\.png$/i, '.json'));
            if (fs.existsSync(metaPath)) {
              try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch (_) {}
            }
            return {
              filename: f,
              url: '/generated/' + encodeURIComponent(f),
              fullPath: path.join(IMG_OUT_DIR, f),
              mtime: st.mtimeMs,
              ...meta
            };
          })
          .sort((a, b) => b.mtime - a.mtime)
          .slice(0, 40)
      : [];
    sendJson(res, 200, { images: files });
    return;
  }

  // Generate offline image with stable-diffusion.cpp (Vulkan RTX 5060)
  if (req.method === 'POST' && pathname === '/api/generate-image') {
    if (sdBusy) return sendJson(res, 429, { error: 'Đang vẽ một ảnh khác, vui lòng đợi vài giây!' });
    let params;
    try { params = await readJsonBody(req); } catch { return sendJson(res, 400, { error: 'Dữ liệu không hợp lệ' }); }

    const sdModels = findSdModels();
    if (!fs.existsSync(SD_CLI) || sdModels.length === 0) {
      return sendJson(res, 404, { error: 'Chưa tìm thấy sd-cli.exe hoặc file .safetensors' });
    }

    const chosenModel = sdModels.find(m => m.filename === params.model) || sdModels[0];
    const prompt = String(params.prompt || 'game asset, high quality, detailed').trim();
    const negPrompt = String(params.negativePrompt || 'blurry, low quality, watermark, text, deformed, ugly').trim();
    const width = Math.min(1024, Math.max(256, Math.round((Number(params.width) || 512) / 64) * 64));
    const height = Math.min(1024, Math.max(256, Math.round((Number(params.height) || 512) / 64) * 64));
    const steps = Math.min(40, Math.max(4, Number(params.steps) || 20));
    const cfg = Math.min(15, Math.max(1, Number(params.cfgScale) || 7.0));
    const seed = params.seed !== undefined && params.seed !== '' && Number(params.seed) >= 0
      ? Number(params.seed)
      : Math.floor(Math.random() * 2147483647);
    const seamless = Boolean(params.seamless);

    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const outName = `AI_${stamp}_${seed}.png`;
    const outPath = path.join(IMG_OUT_DIR, outName);

    sdBusy = true;
    try {
      await unloadRunningOllamaModels();
      const args = [
        '-m', chosenModel.fullPath,
        '-p', prompt,
        '-n', negPrompt,
        '-W', String(width),
        '-H', String(height),
        '--steps', String(steps),
        '--cfg-scale', String(cfg),
        '-s', String(seed),
        '--vae-tiling',
        '-o', outPath
      ];
      if (seamless) args.push('--circular');

      const startTime = Date.now();
      await new Promise((resolve, reject) => {
        const proc = spawn(SD_CLI, args, {
          cwd: path.dirname(SD_CLI),
          env: { ...process.env, TEMP: path.join(ROOT_DIR, 'System', 'Temp'), TMP: path.join(ROOT_DIR, 'System', 'Temp') }
        });
        let logOut = '';
        proc.stdout.on('data', d => logOut += d.toString());
        proc.stderr.on('data', d => logOut += d.toString());
        proc.on('error', reject);
        proc.on('close', code => {
          if (code === 0 && fs.existsSync(outPath)) resolve(logOut);
          else reject(new Error(`Mã lỗi ${code}: ${logOut.slice(-500)}`));
        });
      });
      const elapsedSec = +((Date.now() - startTime) / 1000).toFixed(1);
      const meta = { prompt, negativePrompt: negPrompt, width, height, steps, seed, seamless, model: chosenModel.filename, elapsedSec };
      fs.writeFileSync(path.join(IMG_OUT_DIR, outName.replace(/\.png$/i, '.json')), JSON.stringify(meta, null, 2), 'utf8');
      sendJson(res, 200, { ok: true, image: { filename: outName, url: '/generated/' + encodeURIComponent(outName), fullPath: outPath, ...meta } });
    } catch (err) {
      sendJson(res, 500, { error: err.message });
    } finally {
      sdBusy = false;
    }
    return;
  }

  // Save/load conversations on D:\AI_Models\System\
  if (pathname === '/api/conversations') {
    if (req.method === 'GET') {
      if (fs.existsSync(HISTORY_FILE)) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        fs.createReadStream(HISTORY_FILE).pipe(res);
      } else {
        sendJson(res, 200, { conversations: [] });
      }
      return;
    }
    if (req.method === 'POST') {
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', () => {
        fs.writeFileSync(HISTORY_FILE, Buffer.concat(chunks).toString('utf8'), 'utf8');
        sendJson(res, 200, { ok: true });
      });
      return;
    }
  }

  res.writeHead(404);
  res.end('Not Found');
});

server.listen(PORT, HOST, () => {
  console.log(`====================================================`);
  console.log(`  MinhPhe studio DANG CHAY TAI: http://${HOST}:${PORT}`);
  console.log(`  100% Cuc bo tren o D:\\AI_Models - Khong can Internet`);
  console.log(`====================================================`);
});
