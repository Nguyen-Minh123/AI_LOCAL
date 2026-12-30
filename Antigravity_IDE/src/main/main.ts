import { app, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import { APP_ROOT, ELECTRON_DATA_DIR, SCREENSHOTS_DIR } from '../shared/constants';

// STRICT DISK ISOLATION: redirect ALL Electron paths to D:\AI_Models\System\ElectronData BEFORE app.whenReady()
fs.mkdirSync(ELECTRON_DATA_DIR, { recursive: true });
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
fs.mkdirSync(path.join(APP_ROOT, 'System', 'Temp'), { recursive: true });
fs.mkdirSync(path.join(APP_ROOT, 'System', 'Logs'), { recursive: true });

app.setPath('userData', ELECTRON_DATA_DIR);
app.setPath('sessionData', path.join(ELECTRON_DATA_DIR, 'session'));
app.setPath('cache', path.join(ELECTRON_DATA_DIR, 'cache'));
app.setPath('logs', path.join(APP_ROOT, 'System', 'Logs'));
app.setPath('temp', path.join(APP_ROOT, 'System', 'Temp'));

import { SqliteService } from './services/db/sqliteService';
import { CredentialStore } from './security/credentialStore';
import { FsService } from './services/filesystem/fsService';
import { TerminalService } from './services/terminal/terminalService';
import { BrowserService } from './services/browser/browserService';
import { ProviderRouter } from './services/ai/providerRouter';
import { ToolExecutor } from './services/agents/toolExecutor';
import { AgentOrchestrator } from './services/agents/agentOrchestrator';
import { registerIpcHandlers } from './ipc/registerIpc';

let mainWindow: BrowserWindow | null = null;
const isSmokeTest = process.argv.includes('--smoke-test');

const sqlite = new SqliteService();
const creds = new CredentialStore(sqlite);
const fsService = new FsService(sqlite);
const terminalService = new TerminalService();
const browserService = new BrowserService(sqlite, () => fsService.getWorkspaceRoot());
const providerRouter = new ProviderRouter(sqlite, creds);
const toolExecutor = new ToolExecutor(fsService, terminalService, sqlite);
const orchestrator = new AgentOrchestrator(sqlite, providerRouter, fsService, toolExecutor);

function createMainWindow(): BrowserWindow {
  const iconPath = path.join(APP_ROOT, 'Studio_Web_UI', 'minhphe.ico');
  const win = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1024,
    minHeight: 680,
    frame: false,
    backgroundColor: '#171717',
    title: 'MinhPhe studio — Antigravity IDE',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
      sandbox: false,
    },
  });

  win.on('maximize', () => win.webContents.send('window:maximizedChange', true));
  win.on('unmaximize', () => win.webContents.send('window:maximizedChange', false));
  win.on('closed', () => {
    mainWindow = null;
  });

  const indexHtml = path.join(__dirname, '..', '..', 'dist', 'index.html');
  win.loadFile(indexHtml);
  return win;
}

async function runSmokeTest(): Promise<void> {
  const assert = (cond: boolean, msg: string) => {
    if (!cond) throw new Error(`SMOKE_TEST_FAIL: ${msg}`);
  };
  const smokeWs = path.join(APP_ROOT, 'Projects', '_smoke_test');
  try {
    console.log('[smoke] 1. Initializing SQLite...');
    sqlite.init();
    const s = sqlite.updateSettings({ fontSize: 13 });
    assert(s.fontSize === 13, 'SQLite settings roundtrip failed');

    console.log('[smoke] 2. Testing DPAPI CredentialStore...');
    const saved = creds.saveCredential('openai', 'sk-smoke-test-1234567890');
    assert(saved.hasKey && saved.masked.includes('••••'), 'Credential save/mask failed');
    const raw = creds.getRawKey('openai');
    assert(raw === 'sk-smoke-test-1234567890', 'Credential decrypt mismatch');
    creds.deleteCredential('openai');
    assert(!creds.getRawKey('openai'), 'Credential delete failed');

    console.log('[smoke] 3. Testing FsService workspace CRUD...');
    fs.rmSync(smokeWs, { recursive: true, force: true });
    fs.mkdirSync(smokeWs, { recursive: true });
    const openRes = fsService.openWorkspace(smokeWs);
    assert(openRes.ok, `openWorkspace failed: ${openRes.error}`);
    const createRes = fsService.createFile('hello.txt', 'hello world');
    assert(createRes.ok, `createFile failed: ${createRes.error}`);
    const readRes = await fsService.readFile('hello.txt');
    assert(readRes.ok && readRes.content === 'hello world', 'readFile mismatch');

    console.log('[smoke] 4. Testing ToolExecutor real file tools...');
    const wRes = await toolExecutor.execute(
      'write_file',
      { path: 'agent_test.js', content: 'console.log("ok");' },
      {
        agentId: 'smoke-ag',
        agentName: 'SmokeAgent',
        workspaceRoot: smokeWs,
        onDiffCreated: () => {},
        onArtifactCreated: () => {},
        onOpenBrowser: () => {},
        requestBrowserScreenshot: async () => null,
      }
    );
    assert(wRes.ok && fs.existsSync(path.join(smokeWs, 'agent_test.js')), 'ToolExecutor write_file failed');
    const eRes = await toolExecutor.execute(
      'edit_file',
      { path: 'agent_test.js', target: '"ok"', replacement: '"edited"' },
      {
        agentId: 'smoke-ag',
        agentName: 'SmokeAgent',
        workspaceRoot: smokeWs,
        onDiffCreated: () => {},
        onArtifactCreated: () => {},
        onOpenBrowser: () => {},
        requestBrowserScreenshot: async () => null,
      }
    );
    assert(eRes.ok && fs.readFileSync(path.join(smokeWs, 'agent_test.js'), 'utf8').includes('"edited"'), 'ToolExecutor edit_file failed');

    console.log('[smoke] 5. Testing TerminalService PowerShell exec...');
    const tRes = await terminalService.executeCommandOnce('Write-Output "TERM_OK"', smokeWs, 10000);
    assert(tRes.ok && tRes.stdout.includes('TERM_OK'), `Terminal exec failed: ${tRes.stderr}`);

    console.log('[smoke] 6. Testing BrowserService preview server...');
    browserService.startPreviewServer();
    await new Promise((r) => setTimeout(r, 300));
    const resp = await fetch(`${browserService.getPreviewUrl()}/hello.txt`);
    const body = await resp.text();
    assert(resp.ok && body === 'hello world', `Preview server returned ${resp.status}: ${body}`);

    console.log('[smoke] 7. Checking Electron isolated paths...');
    const userData = app.getPath('userData');
    assert(userData.toLowerCase().startsWith('d:\\ai_models\\system'), `userData not isolated: ${userData}`);

    console.log('[smoke] 8. Checking ProviderRouter Ollama + GPU...');
    const gpu = await providerRouter.getGpuStats();
    console.log(`[smoke]    GPU available=${gpu.available} name=${gpu.name} vram=${gpu.vramUsedMb}/${gpu.vramTotalMb}MB`);
    const ollamaOn = await providerRouter.isOllamaOnline();
    console.log(`[smoke]    Ollama online=${ollamaOn} (auto-start skipped in fast smoke test)`);

    console.log('[smoke] 9. Verifying built renderer dist/index.html...');
    const distHtml = path.join(__dirname, '..', '..', 'dist', 'index.html');
    assert(fs.existsSync(distHtml), `Missing built renderer: ${distHtml}`);

    console.log('SMOKE_TEST_PASSED');
  } finally {
    browserService.stopPreviewServer();
    terminalService.killAllSessions();
    fsService.stopWatcher();
    fs.rmSync(smokeWs, { recursive: true, force: true });
    sqlite.close();
  }
}

app.whenReady().then(async () => {
  sqlite.init();

  if (isSmokeTest) {
    try {
      await runSmokeTest();
      app.exit(0);
    } catch (err) {
      console.error(err);
      app.exit(1);
    }
    return;
  }

  registerIpcHandlers({
    getMainWindow: () => mainWindow,
    sqlite,
    creds,
    fsService,
    terminalService,
    browserService,
    providerRouter,
    toolExecutor,
    orchestrator,
  });

  // Restore last workspace if valid
  const settings = sqlite.getSettings();
  if (settings.lastWorkspace && fs.existsSync(settings.lastWorkspace)) {
    fsService.openWorkspace(settings.lastWorkspace);
  } else {
    fsService.openWorkspace(path.join(APP_ROOT, 'Projects'));
  }

  // Start lightweight static preview server on 127.0.0.1:3099
  browserService.startPreviewServer();

  // Warm up portable Ollama in background so local models are ready immediately
  providerRouter.ensureOllamaRunning().catch(() => {});

  mainWindow = createMainWindow();
});

app.on('before-quit', () => {
  fsService.stopWatcher();
  terminalService.killAllSessions();
  browserService.stopPreviewServer();
  providerRouter.stopOwnedOllama();
  sqlite.close();
});

app.on('window-all-closed', () => {
  app.quit();
});
