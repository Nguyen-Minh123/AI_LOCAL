const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');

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

if (!fs.existsSync(IMG_OUT_DIR)) fs.mkdirSync(IMG_OUT_DIR, { recursive: true });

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
function ensureOllamaRunning() {
  if (ollamaSpawning || !fs.existsSync(OLLAMA_EXE)) return;
  const req = http.get({ hostname: OLLAMA_HOST, port: OLLAMA_PORT, path: '/api/version', timeout: 1500 }, (res) => {
    res.resume();
  });
  req.on('error', () => {
    if (ollamaSpawning) return;
    ollamaSpawning = true;
    console.log('[AI Studio] Dang tu dong khoi chay dong co Ollama Portable tu D:\\AI_Models...');
    const child = spawn(OLLAMA_EXE, ['serve'], {
      cwd: path.dirname(OLLAMA_EXE),
      env: ISOLATED_ENV,
      detached: false,
      stdio: 'ignore',
      windowsHide: true
    });
    child.on('exit', () => { ollamaSpawning = false; });
    setTimeout(() => { ollamaSpawning = false; }, 4000);
  });
}
ensureOllamaRunning();
setInterval(ensureOllamaRunning, 8000);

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
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data || '{}') });
        } catch {
          resolve({ status: res.statusCode, data: { raw: data } });
        }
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
        if (err || !stdout) {
          resolve({ available: false });
          return;
        }
        const line = stdout.trim().split('\n')[0] || '';
        const parts = line.split(',').map(s => s.trim());
        if (parts.length < 6) {
          resolve({ available: false });
          return;
        }
        const data = {
          available: true,
          name: parts[0],
          utilPct: Number(parts[1]) || 0,
          memUsedMB: Number(parts[2]) || 0,
          memTotalMB: Number(parts[3]) || 8192,
          tempC: Number(parts[4]) || 0,
          powerW: Number(parts[5]) || 0
        };
        gpuCache = { ts: Date.now(), data };
        resolve(data);
      }
    );
  });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${HOST}:${PORT}`);
  const pathname = urlObj.pathname;

  // Serve UI & brand logo
  if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
    const htmlPath = path.join(__dirname, 'index.html');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(htmlPath).pipe(res);
    return;
  }
  if (req.method === 'GET' && pathname === '/logo.svg') {
    const svgPath = path.join(__dirname, 'logo.svg');
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
    fs.createReadStream(svgPath).pipe(res);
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
      res.writeHead(404);
      res.end('Not found');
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
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        ollamaOnline: true,
        installed,
        running: ps.data.models || [],
        catalog: MODEL_CATALOG,
        sdModels: findSdModels(),
        sdReady: fs.existsSync(SD_CLI) && findSdModels().length > 0,
        rootDir: ROOT_DIR
      }));
    } catch (err) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({
        ollamaOnline: false,
        error: err.message,
        installed: [],
        running: [],
        catalog: MODEL_CATALOG,
        sdModels: findSdModels(),
        sdReady: fs.existsSync(SD_CLI) && findSdModels().length > 0,
        rootDir: ROOT_DIR
      }));
    }
    return;
  }

  // Live RTX 5060 GPU telemetry
  if (req.method === 'GET' && pathname === '/api/gpu') {
    const gpu = await getGpuStats();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(gpu));
    return;
  }

  // Serve VS Code Continue config for 1-click copy
  if (req.method === 'GET' && pathname === '/api/vscode-config') {
    const cfgPath = path.join(ROOT_DIR, '05_Mo_Hinh_Doc_Codebase_Du_An_Lon', 'cau_hinh_vscode_continue.json');
    if (fs.existsSync(cfgPath)) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      fs.createReadStream(cfgPath).pipe(res);
    } else {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end('{}');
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
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Không kết nối được Ollama cục bộ: ' + e.message }));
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
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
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
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ images: files }));
    return;
  }

  // Generate offline image with stable-diffusion.cpp (Vulkan RTX 5060)
  if (req.method === 'POST' && pathname === '/api/generate-image') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      if (sdBusy) {
        res.writeHead(429, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Đang vẽ một ảnh khác, vui lòng đợi vài giây!' }));
        return;
      }
      let params;
      try { params = JSON.parse(body); } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Dữ liệu không hợp lệ' }));
        return;
      }

      const sdModels = findSdModels();
      if (!fs.existsSync(SD_CLI) || sdModels.length === 0) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Chưa tìm thấy động cơ sd-cli.exe hoặc file mô hình .safetensors trong 04_Mo_Hinh_Tao_Hinh_Anh_Game_Web' }));
        return;
      }

      const chosenModel = sdModels.find(m => m.filename === params.model) || sdModels[0];
      const prompt = String(params.prompt || 'game asset, high quality, detailed').trim();
      const negPrompt = String(params.negativePrompt || 'blurry, low quality, watermark, text, deformed, ugly, bad anatomy').trim();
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
        // Free LLM VRAM first so RTX 5060 8GB runs Stable Diffusion cleanly at peak speed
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
            env: {
              ...process.env,
              TEMP: path.join(ROOT_DIR, 'System', 'Temp'),
              TMP: path.join(ROOT_DIR, 'System', 'Temp')
            }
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
        const meta = {
          prompt,
          negativePrompt: negPrompt,
          width,
          height,
          steps,
          seed,
          seamless,
          model: chosenModel.filename,
          elapsedSec
        };
        fs.writeFileSync(path.join(IMG_OUT_DIR, outName.replace(/\.png$/i, '.json')), JSON.stringify(meta, null, 2), 'utf8');

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          ok: true,
          image: {
            filename: outName,
            url: '/generated/' + encodeURIComponent(outName),
            fullPath: outPath,
            ...meta
          }
        }));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: err.message }));
      } finally {
        sdBusy = false;
      }
    });
    return;
  }

  // Save/load conversations on D:\AI_Models\System\
  if (pathname === '/api/conversations') {
    if (req.method === 'GET') {
      if (fs.existsSync(HISTORY_FILE)) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        fs.createReadStream(HISTORY_FILE).pipe(res);
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ conversations: [] }));
      }
      return;
    }
    if (req.method === 'POST') {
      let body = '';
      req.on('data', c => body += c);
      req.on('end', () => {
        fs.writeFileSync(HISTORY_FILE, body, 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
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
