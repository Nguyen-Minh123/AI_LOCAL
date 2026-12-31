import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn, execFile, ChildProcess } from 'child_process';
import {
  GpuStats,
  ImageGenRequest,
  ImageGenResult,
  ModelInfo,
  ProviderId,
} from '../../../shared/types';
import {
  APP_ROOT,
  CLOUD_MODEL_CATALOG,
  CONTINUE_CONFIG_PATH,
  DREAMSHAPER_MODEL,
  LOCAL_MODEL_CATALOG,
  OLLAMA_EXE,
  OLLAMA_HOST,
  OLLAMA_MODELS_DIR,
  OLLAMA_URL,
  SD_CLI_EXE,
  SD_OUTPUT_DIR,
} from '../../../shared/constants';
import { CredentialStore } from '../../security/credentialStore';
import { SqliteService } from '../db/sqliteService';

export interface UnifiedChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  images?: string[]; // base64 strings (no data: prefix)
}

export class ProviderRouter {
  private sqlite: SqliteService;
  private creds: CredentialStore;
  private ollamaProc: ChildProcess | null = null;
  private startedOllamaHere = false;

  constructor(sqlite: SqliteService, creds: CredentialStore) {
    this.sqlite = sqlite;
    this.creds = creds;
  }

  public async isOllamaOnline(): Promise<boolean> {
    return new Promise((resolve) => {
      const req = http.get(`${OLLAMA_URL}/api/tags`, { timeout: 1000 }, (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });
    });
  }

  public async ensureOllamaRunning(): Promise<boolean> {
    if (await this.isOllamaOnline()) return true;
    if (!fs.existsSync(OLLAMA_EXE)) return false;

    fs.mkdirSync(path.join(APP_ROOT, 'System', 'Home'), { recursive: true });
    fs.mkdirSync(path.join(APP_ROOT, 'System', 'Temp'), { recursive: true });

    try {
      this.ollamaProc = spawn(OLLAMA_EXE, ['serve'], {
        windowsHide: true,
        stdio: 'ignore',
        env: {
          ...process.env,
          OLLAMA_MODELS: OLLAMA_MODELS_DIR,
          OLLAMA_HOST: OLLAMA_HOST,
          OLLAMA_NUM_PARALLEL: '2',
          OLLAMA_MAX_LOADED_MODELS: '2',
          OLLAMA_CONTEXT_LENGTH: '16384',
          USERPROFILE: path.join(APP_ROOT, 'System', 'Home'),
          LOCALAPPDATA: path.join(APP_ROOT, 'System', 'Home', 'AppData', 'Local'),
          APPDATA: path.join(APP_ROOT, 'System', 'Home', 'AppData', 'Roaming'),
          TEMP: path.join(APP_ROOT, 'System', 'Temp'),
          TMP: path.join(APP_ROOT, 'System', 'Temp'),
        },
      });
      this.startedOllamaHere = true;
    } catch {
      return false;
    }

    const start = Date.now();
    while (Date.now() - start < 9000) {
      if (await this.isOllamaOnline()) return true;
      await new Promise((r) => setTimeout(r, 300));
    }
    return false;
  }

  public stopOwnedOllama(): void {
    try {
      if (this.startedOllamaHere && this.ollamaProc && !this.ollamaProc.killed) {
        spawn('taskkill.exe', ['/PID', String(this.ollamaProc.pid), '/T', '/F'], { windowsHide: true });
      }
      // Also release llama server VRAM cleanly
      spawn('taskkill.exe', ['/F', '/IM', 'ollama_llama_server.exe', '/IM', 'sd-cli.exe'], { windowsHide: true });
    } catch {
      // ignore
    }
    this.ollamaProc = null;
  }

  public async getOllamaInstalledTags(): Promise<Array<{ name: string; size: number }>> {
    return new Promise((resolve) => {
      const req = http.get(`${OLLAMA_URL}/api/tags`, { timeout: 2500 }, (res) => {
        let body = '';
        res.on('data', (d) => (body += d));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(body) as { models?: Array<{ name: string; size?: number }> };
            resolve((parsed.models || []).map((m) => ({ name: m.name, size: m.size || 0 })));
          } catch {
            resolve([]);
          }
        });
      });
      req.on('error', () => resolve([]));
      req.on('timeout', () => {
        req.destroy();
        resolve([]);
      });
    });
  }

  public async listAllModels(): Promise<ModelInfo[]> {
    const installed = await this.getOllamaInstalledTags();
    const installedMap = new Map(installed.map((m) => [m.name, m.size]));
    const localModels: ModelInfo[] = LOCAL_MODEL_CATALOG.map((m) => ({
      ...m,
      localInstalled: m.id === 'auto' ? true : installedMap.has(m.id),
      sizeBytes: m.id === 'auto' ? undefined : installedMap.get(m.id),
    }));
    // Include any extra installed ollama models not in catalog (excluding embedding model)
    for (const tag of installed) {
      if (tag.name.includes('embed')) continue;
      if (!localModels.some((m) => m.id === tag.name)) {
        localModels.push({
          id: tag.name,
          name: tag.name,
          provider: 'ollama',
          category: 'Local',
          descriptionVi: 'Mô hình Ollama cục bộ đã cài trên ổ D',
          descriptionEn: 'Local Ollama model installed on drive D',
          localInstalled: true,
          sizeBytes: tag.size,
        });
      }
    }

    const settings = this.sqlite.getSettings();
    const extraCompat: ModelInfo[] = settings.openaiCompatModel
      ? [
          {
            id: settings.openaiCompatModel,
            name: `${settings.openaiCompatModel} (Custom)`,
            provider: 'openai-compatible',
            category: 'Custom',
            descriptionVi: `Endpoint: ${settings.openaiCompatBaseUrl}`,
            descriptionEn: `Endpoint: ${settings.openaiCompatBaseUrl}`,
          },
        ]
      : [];

    return [...localModels, ...CLOUD_MODEL_CATALOG, ...extraCompat];
  }

  public async getGpuStats(): Promise<GpuStats> {
    return new Promise((resolve) => {
      execFile(
        'nvidia-smi',
        [
          '--query-gpu=name,memory.used,memory.total,utilization.gpu,temperature.gpu,power.draw',
          '--format=csv,noheader,nounits',
        ],
        { timeout: 3000 },
        (err, stdout) => {
          if (err || !stdout.trim()) {
            resolve({
              available: false,
              name: 'N/A',
              vramUsedMb: 0,
              vramTotalMb: 0,
              utilizationPct: 0,
              temperatureC: 0,
              powerW: 0,
            });
            return;
          }
          const parts = stdout.trim().split('\n')[0].split(',').map((s) => s.trim());
          resolve({
            available: true,
            name: parts[0] || 'GPU',
            vramUsedMb: Math.round(Number(parts[1]) || 0),
            vramTotalMb: Math.round(Number(parts[2]) || 0),
            utilizationPct: Math.round(Number(parts[3]) || 0),
            temperatureC: Math.round(Number(parts[4]) || 0),
            powerW: Math.round(Number(parts[5]) || 0),
          });
        }
      );
    });
  }

  public async unloadVram(): Promise<void> {
    const installed = await this.getOllamaInstalledTags();
    for (const m of installed) {
      try {
        await fetch(`${OLLAMA_URL}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: m.name, keep_alive: 0 }),
        });
      } catch {
        // ignore
      }
    }
  }

  public async generateImage(req: ImageGenRequest): Promise<ImageGenResult> {
    if (!fs.existsSync(SD_CLI_EXE) || !fs.existsSync(DREAMSHAPER_MODEL)) {
      return {
        ok: false,
        error: 'DreamShaper 8 or sd-cli.exe not found in D:\\AI_Models.',
      };
    }
    // Free GPU VRAM before Vulkan image generation
    await this.unloadVram();
    fs.mkdirSync(SD_OUTPUT_DIR, { recursive: true });
    const outPath = path.join(SD_OUTPUT_DIR, `minhphe_${Date.now()}.png`);
    const width = Math.min(1024, Math.max(256, req.width || 512));
    const height = Math.min(1024, Math.max(256, req.height || 512));
    const steps = Math.min(40, Math.max(8, req.steps || 20));
    const cfg = req.cfgScale || 7;
    const args = [
      '-m',
      DREAMSHAPER_MODEL,
      '-p',
      req.prompt,
      '-n',
      req.negativePrompt || 'blurry, low quality, watermark, text, deformed',
      '-W',
      String(width),
      '-H',
      String(height),
      '--steps',
      String(steps),
      '--cfg-scale',
      String(cfg),
      '-o',
      outPath,
    ];
    if (req.seed !== undefined && req.seed >= 0) {
      args.push('--seed', String(req.seed));
    }

    const start = Date.now();
    return new Promise((resolve) => {
      execFile(
        SD_CLI_EXE,
        args,
        { cwd: path.dirname(SD_CLI_EXE), timeout: 180000, maxBuffer: 8 * 1024 * 1024 },
        (err, _stdout, stderr) => {
          if (err || !fs.existsSync(outPath)) {
            resolve({ ok: false, error: stderr || err?.message || 'Image generation failed.' });
            return;
          }
          const buf = fs.readFileSync(outPath);
          resolve({
            ok: true,
            outputPath: outPath,
            dataUrl: `data:image/png;base64,${buf.toString('base64')}`,
            durationMs: Date.now() - start,
          });
        }
      );
    });
  }

  public async exportContinueConfig(): Promise<{ ok: boolean; path?: string; error?: string }> {
    try {
      const cfg = fs.existsSync(CONTINUE_CONFIG_PATH) ? fs.readFileSync(CONTINUE_CONFIG_PATH, 'utf8') : '';
      return { ok: true, path: CONTINUE_CONFIG_PATH, error: cfg ? undefined : 'Config file is empty' };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public async analyzeImageOcr(filePath: string, prompt?: string): Promise<{ ok: boolean; text?: string; error?: string }> {
    if (!fs.existsSync(filePath)) return { ok: false, error: `File not found: ${filePath}` };
    const online = await this.ensureOllamaRunning();
    if (!online) return { ok: false, error: 'Ollama offline. Please check D:\\AI_Models\\Runtime\\ollama.' };
    const b64 = fs.readFileSync(filePath).toString('base64');
    try {
      const text = await this.chat(
        'ollama',
        'qwen3.5:4b',
        [
          {
            role: 'user',
            content:
              prompt ||
              'Analyze this image in detail. Transcribe any visible text/code/UI elements accurately, and note any bugs or layout issues.',
            images: [b64],
          },
        ],
        () => {}
      );
      return { ok: true, text };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public async chat(
    provider: ProviderId,
    model: string,
    messages: UnifiedChatMessage[],
    onToken: (delta: string) => void,
    signal?: AbortSignal
  ): Promise<string> {
    if (provider === 'ollama') {
      const ok = await this.ensureOllamaRunning();
      if (!ok) {
        throw new Error('Ollama (local) is offline. Make sure D:\\AI_Models\\Runtime\\ollama\\ollama.exe exists.');
      }
      const sendOllama = async (msgs: UnifiedChatMessage[], numCtx: number) =>
        fetch(`${OLLAMA_URL}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages: msgs.map((m) => ({
              role: m.role,
              content: m.content,
              ...(m.images && m.images.length > 0 ? { images: m.images } : {}),
            })),
            stream: true,
            options: { temperature: 0.25, num_ctx: numCtx, num_predict: 3072 },
          }),
          signal,
        });

      let res = await sendOllama(messages, 16384);
      if (!res.ok && res.status === 400) {
        const errText1 = await res.text().catch(() => '');
        if (/context length|too long/i.test(errText1)) {
          // Retry 1: expand KV cache to 32K
          res = await sendOllama(messages, 32768);
          if (!res.ok && res.status === 400) {
            const errText2 = await res.text().catch(() => '');
            if (/context length|too long/i.test(errText2)) {
              // Retry 2: compress oversized messages so turn never breaks on HTTP 400
              const compressed = messages.map((m) => {
                if (m.content.length <= 8000) return m;
                return {
                  ...m,
                  content: `${m.content.slice(0, 4500)}\n\n...[middle content compressed to fit context]...\n\n${m.content.slice(-2500)}`,
                };
              });
              res = await sendOllama(compressed, 16384);
            } else {
              throw new Error(`Ollama error (${res.status}): ${errText2 || res.statusText}`);
            }
          }
        } else {
          throw new Error(`Ollama error (${res.status}): ${errText1 || res.statusText}`);
        }
      }
      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Ollama error (${res.status}): ${errText || res.statusText}`);
      }
      return this.readNdjsonStream(res.body, onToken, (obj) => {
        const msg = obj.message as { content?: string } | undefined;
        return msg?.content || '';
      });
    }

    if (provider === 'gemini') {
      const key = this.creds.getRawKey('gemini');
      if (!key) throw new Error('Google Gemini API key not configured. Open Settings -> AI Providers to add your key.');
      const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
      const contents = messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [
            { text: m.content },
            ...(m.images || []).map((b64) => ({ inline_data: { mime_type: 'image/png', data: b64 } })),
          ],
        }));
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(systemMsg ? { system_instruction: { parts: [{ text: systemMsg }] } } : {}),
          contents,
        }),
        signal,
      });
      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Gemini API error (${res.status}): ${errText}`);
      }
      return this.readSseStream(res.body, onToken, (obj) => {
        const cands = obj.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
        return cands?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      });
    }

    if (provider === 'anthropic') {
      const key = this.creds.getRawKey('anthropic');
      if (!key) throw new Error('Anthropic Claude API key not configured. Open Settings -> AI Providers to add your key.');
      const systemMsg = messages.find((m) => m.role === 'system')?.content || '';
      const bodyMsgs = messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({
          role: m.role,
          content: m.images?.length
            ? [
                ...m.images.map((b64) => ({
                  type: 'image',
                  source: { type: 'base64', media_type: 'image/png', data: b64 },
                })),
                { type: 'text', text: m.content },
              ]
            : m.content,
        }));
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          stream: true,
          ...(systemMsg ? { system: systemMsg } : {}),
          messages: bodyMsgs,
        }),
        signal,
      });
      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Anthropic API error (${res.status}): ${errText}`);
      }
      return this.readSseStream(res.body, onToken, (obj) => {
        if (obj.type === 'content_block_delta') {
          const delta = obj.delta as { text?: string } | undefined;
          return delta?.text || '';
        }
        return '';
      });
    }

    // OpenAI or OpenAI-compatible
    const key = this.creds.getRawKey(provider);
    const settings = this.sqlite.getSettings();
    const baseUrl =
      provider === 'openai-compatible'
        ? (settings.openaiCompatBaseUrl || this.creds.getBaseUrl(provider)).replace(/\/+$/, '')
        : 'https://api.openai.com/v1';

    if (provider === 'openai' && !key) {
      throw new Error('OpenAI API key not configured. Open Settings -> AI Providers to add your key.');
    }

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(key ? { Authorization: `Bearer ${key}` } : {}),
      },
      body: JSON.stringify({
        model,
        stream: true,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.images?.length
            ? [
                { type: 'text', text: m.content },
                ...m.images.map((b64) => ({
                  type: 'image_url',
                  image_url: { url: `data:image/png;base64,${b64}` },
                })),
              ]
            : m.content,
        })),
      }),
      signal,
    });
    if (!res.ok || !res.body) {
      const errText = await res.text().catch(() => '');
      throw new Error(`${provider} API error (${res.status}): ${errText}`);
    }
    return this.readSseStream(res.body, onToken, (obj) => {
      const choices = obj.choices as Array<{ delta?: { content?: string } }> | undefined;
      return choices?.[0]?.delta?.content || '';
    });
  }

  private async readNdjsonStream(
    body: ReadableStream<Uint8Array>,
    onToken: (delta: string) => void,
    extract: (obj: Record<string, unknown>) => string
  ): Promise<string> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const obj = JSON.parse(line) as Record<string, unknown>;
          const tok = extract(obj);
          if (tok) {
            full += tok;
            onToken(tok);
          }
        } catch {
          // ignore partial line
        }
      }
    }
    return full;
  }

  private async readSseStream(
    body: ReadableStream<Uint8Array>,
    onToken: (delta: string) => void,
    extract: (obj: Record<string, unknown>) => string
  ): Promise<string> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const obj = JSON.parse(payload) as Record<string, unknown>;
          const tok = extract(obj);
          if (tok) {
            full += tok;
            onToken(tok);
          }
        } catch {
          // ignore
        }
      }
    }
    return full;
  }
}
