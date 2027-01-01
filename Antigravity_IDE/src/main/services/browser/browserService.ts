import http from 'http';
import fs from 'fs';
import path from 'path';
import { webContents } from 'electron';
import { ArtifactRecord } from '../../../shared/types';
import { PREVIEW_PORT, PREVIEW_URL, SCREENSHOTS_DIR } from '../../../shared/constants';
import { SqliteService } from '../db/sqliteService';

const MIME: Record<string, string> = {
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
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

export class BrowserService {
  private server: http.Server | null = null;
  private sqlite: SqliteService;
  private getWorkspaceRoot: () => string;
  private onArtifactCreated: ((art: ArtifactRecord) => void) | null = null;

  constructor(sqlite: SqliteService, getWorkspaceRoot: () => string) {
    this.sqlite = sqlite;
    this.getWorkspaceRoot = getWorkspaceRoot;
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  }

  public setOnArtifactCreated(cb: (art: ArtifactRecord) => void): void {
    this.onArtifactCreated = cb;
  }

  public getPreviewUrl(): string {
    return PREVIEW_URL;
  }

  public startPreviewServer(): void {
    if (this.server) return;
    this.server = http.createServer((req, res) => {
      const wsRoot = this.getWorkspaceRoot();
      if (!wsRoot || !fs.existsSync(wsRoot)) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(
          `<!doctype html><body style="background:#171717;color:#e6e6e6;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center"><h2>MinhPhe Preview Server</h2><p style="color:#999">Open a project folder with index.html or navigate to a localhost URL (e.g. http://127.0.0.1:5173).</p></div></body>`
        );
        return;
      }

      const rawUrl = (req.url || '/').split('?')[0];
      let rel = decodeURIComponent(rawUrl);
      if (rel === '/') rel = '/index.html';
      const candidate = path.resolve(wsRoot, '.' + rel);

      if (!candidate.toLowerCase().startsWith(path.resolve(wsRoot).toLowerCase())) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      let filePath = candidate;
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }

      if (!fs.existsSync(filePath)) {
        // List directory index if no index.html
        if (rawUrl === '/') {
          const items = fs
            .readdirSync(wsRoot)
            .slice(0, 60)
            .map((name) => `<li><a style="color:#FAFAFA" href="/${encodeURIComponent(name)}">${name}</a></li>`)
            .join('');
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(
            `<!doctype html><body style="background:#171717;color:#e6e6e6;font-family:sans-serif;padding:24px"><h3>Workspace: ${path.basename(
              wsRoot
            )}</h3><ul>${items}</ul></body>`
          );
          return;
        }
        res.writeHead(404);
        res.end('Not found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    this.server.on('error', () => {
      // Port already bound — ignore gracefully
    });
    this.server.listen(PREVIEW_PORT, '127.0.0.1');
  }

  public stopPreviewServer(): void {
    try {
      this.server?.close();
    } catch {
      // ignore
    }
    this.server = null;
  }

  public async captureScreenshot(
    webContentsId: number,
    label?: string,
    agentId?: string
  ): Promise<ArtifactRecord | null> {
    const wc = webContents.fromId(webContentsId);
    if (!wc || wc.isDestroyed()) return null;
    const img = await wc.capturePage();
    const pngBuf = img.toPNG();
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    const filename = `shot_${Date.now()}.png`;
    const filePath = path.join(SCREENSHOTS_DIR, filename);
    fs.writeFileSync(filePath, pngBuf);

    const dataUrl = `data:image/png;base64,${pngBuf.toString('base64')}`;
    const art: ArtifactRecord = {
      id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      agentId: agentId || null,
      workspaceRoot: this.getWorkspaceRoot() || '',
      type: 'screenshot',
      title: label || `Screenshot (${wc.getURL() || 'Browser'})`,
      summary: `Captured ${img.getSize().width}×${img.getSize().height} PNG from ${wc.getURL() || 'browser'}`,
      content: `Saved to ${filePath}`,
      filePath,
      imageDataUrl: dataUrl,
      status: 'ready',
      createdAt: Date.now(),
    };
    this.sqlite.upsertArtifact(art);
    this.onArtifactCreated?.(art);
    return art;
  }

  public async inspectPageDom(webContentsId: number): Promise<{
    ok: boolean;
    title?: string;
    url?: string;
    textPreview?: string;
    errors?: string[];
    error?: string;
  }> {
    const wc = webContents.fromId(webContentsId);
    if (!wc || wc.isDestroyed()) {
      return { ok: false, error: 'Browser webview not found.' };
    }
    try {
      const info = (await wc.executeJavaScript(`
        (() => ({
          title: document.title,
          url: location.href,
          textPreview: (document.body ? document.body.innerText : '').slice(0, 3000),
          forms: document.forms.length,
          images: document.images.length,
          buttons: document.querySelectorAll('button').length,
          brokenImages: Array.from(document.images).filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src).slice(0, 10)
        }))()
      `)) as {
        title: string;
        url: string;
        textPreview: string;
        brokenImages: string[];
      };
      return {
        ok: true,
        title: info.title,
        url: info.url,
        textPreview: info.textPreview,
        errors: info.brokenImages.length > 0 ? info.brokenImages.map((s) => `Broken image: ${s}`) : [],
      };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }
}
