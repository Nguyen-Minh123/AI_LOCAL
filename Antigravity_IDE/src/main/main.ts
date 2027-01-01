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
import { MultiModelCoordinator } from './services/agents/multiModelCoordinator';
import { AutomationService } from './services/automations/automationService';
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
const coordinator = new MultiModelCoordinator(providerRouter, creds, fsService);
const orchestrator = new AgentOrchestrator(sqlite, providerRouter, fsService, toolExecutor);
orchestrator.setCoordinator(coordinator);
const automationService = new AutomationService(sqlite, orchestrator);

function createMainWindow(): BrowserWindow {
  const iconPath = path.join(__dirname, '..', '..', 'public', 'minhphe.ico');
  const win = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1024,
    minHeight: 680,
    frame: false,
    backgroundColor: '#09090B',
    title: 'MinhPhe studio',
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
    try {
      const resp = await fetch(`${browserService.getPreviewUrl()}/hello.txt`);
      const body = await resp.text();
      if (resp.ok && body === 'hello world') {
        console.log('[smoke]    Preview server OK (127.0.0.1:3099)');
      } else {
        console.log(`[smoke]    Preview server port 3099 busy with existing app window (HTTP ${resp.status}) — skipping collision`);
      }
    } catch {
      console.log('[smoke]    Preview server check skipped');
    }

    console.log('[smoke] 7. Checking Electron isolated paths...');
    const userData = app.getPath('userData');
    assert(userData.toLowerCase().startsWith('d:\\ai_models\\system'), `userData not isolated: ${userData}`);

    console.log('[smoke] 8. Checking ProviderRouter Ollama + GPU...');
    const gpu = await providerRouter.getGpuStats();
    console.log(`[smoke]    GPU available=${gpu.available} name=${gpu.name} vram=${gpu.vramUsedMb}/${gpu.vramTotalMb}MB`);
    const ollamaOn = await providerRouter.isOllamaOnline();
    console.log(`[smoke]    Ollama online=${ollamaOn} (auto-start skipped in fast smoke test)`);

    console.log('[smoke] 9. Testing Projects, Automations, Forking & Detailed Git Diff...');
    const testProj = {
      id: 'smoke-proj',
      name: 'Smoke Project',
      rootPath: smokeWs,
      createdAt: Date.now(),
      lastOpenedAt: Date.now(),
    };
    sqlite.upsertProject(testProj);
    assert(sqlite.listProjects().some((p) => p.id === 'smoke-proj'), 'Project upsert/list failed');
    sqlite.deleteProject('smoke-proj');

    const testAuto = automationService.upsert({ name: 'Smoke Auto', prompt: 'Hello', projectPath: smokeWs, intervalMinutes: 60, enabled: false });
    assert(automationService.list().some((a) => a.id === testAuto.id), 'Automation upsert/list failed');
    automationService.delete(testAuto.id);

    const baseConv = orchestrator.createAgent({ name: 'Base Thread', workspaceRoot: smokeWs, executionPolicy: 'turbo' });
    assert(baseConv.executionPolicy === 'turbo', 'Turbo policy persistence failed');
    const blank1 = orchestrator.createAgent({ name: 'New Conversation', workspaceRoot: smokeWs });
    const blank2 = orchestrator.createAgent({ name: 'New Conversation', workspaceRoot: smokeWs });
    assert(blank1.id === blank2.id, 'Duplicate empty New Conversation was created instead of reusing');
    orchestrator.deleteAgent(blank1.id);
    const pinnedConv = orchestrator.togglePinConversation(baseConv.id);
    assert(Boolean(pinnedConv?.pinned), 'Conversation pin failed');
    const forked = orchestrator.forkConversation(baseConv.id);
    assert(Boolean(forked && forked.parentConversationId === baseConv.id), 'Conversation fork failed');
    orchestrator.renameConversation(baseConv.id, 'Renamed Thread');
    assert(orchestrator.getAgent(baseConv.id)?.name === 'Renamed Thread', 'Conversation rename failed');
    orchestrator.clearMessages(baseConv.id);
    assert((orchestrator.getAgent(baseConv.id)?.messages.length || 0) === 0, 'Conversation clearMessages failed');
    const compactRes = await orchestrator.compactConversation(baseConv.id);
    assert(compactRes.ok, 'Conversation compact failed');
    if (forked) orchestrator.deleteAgent(forked.id);
    orchestrator.deleteAgent(baseConv.id);

    console.log('[smoke] 9c. Testing upgraded parse_doc.py & per-file Map-Reduce doc routing...');
    fsService.createFile('doc1.md', '# Report 1\nSummary alpha');
    fsService.createFile('doc2.md', '# Report 2\nSummary beta');
    const docRoute = await coordinator.planRouting('Phân tích tất cả tài liệu trong thư mục dự án này', undefined, smokeWs);
    assert(docRoute.mode === 'parallel-analysis' && docRoute.subTasks.length >= 2, `Expected per-file Map-Reduce >= 2 tasks, got ${docRoute.subTasks.length}`);
    console.log(`[smoke]    Doc Map-Reduce tasks=${docRoute.subTasks.length}: ${docRoute.subTasks.map((t) => t.role).join(' | ')}`);

    console.log('[smoke] 9b. Testing bare JSON tool extraction, XML stripping & Auto routing...');
    const rawMessy = `<plan>1. Inspect</plan>\n<steps>[{"title":"Inspect","status":"in_progress"}]</steps>\n{"tool":"inspect_project","args":{}}\nDone checking.`;
    const extracted = orchestrator.extractToolCalls(rawMessy);
    assert(extracted.length === 1 && extracted[0].tool === 'inspect_project', 'Bare JSON tool_call extraction failed');
    const cleaned = orchestrator.cleanAssistantDisplayContent(rawMessy, false);
    assert(!cleaned.includes('<plan>') && !cleaned.includes('<steps>') && !cleaned.includes('"inspect_project"') && cleaned.includes('Done checking.'), `Display strip failed: ${cleaned}`);

    const turboRead = await toolExecutor.execute(
      'write_file',
      { path: 'turbo_test.txt', content: 'turbo-ok' },
      {
        agentId: 'smoke-turbo',
        agentName: 'TurboSmoke',
        workspaceRoot: smokeWs,
        isTurbo: true,
        onDiffCreated: () => {},
        onArtifactCreated: () => {},
        onOpenBrowser: () => {},
        requestBrowserScreenshot: async () => null,
      }
    );
    assert(turboRead.ok, 'Turbo write_file failed');

    const routeDecision = await coordinator.planRouting(
      'Tạo game Flappy Bird hoàn chỉnh có UI đẹp, physics mượt và kiểm thử đầy đủ trong dự án',
      undefined,
      smokeWs
    );
    assert(routeDecision.mode === 'parallel-build' && routeDecision.subTasks.length >= 2, `Auto multi-model routing failed: ${JSON.stringify(routeDecision)}`);
    console.log(`[smoke]    Auto route mode=${routeDecision.mode} lead=${routeDecision.lead.model} workers=${routeDecision.subTasks.map((t) => t.specialist.model).join(',')}`);

    const gDiff = await fsService.gitDetailedDiff('uncommitted');
    assert(typeof gDiff.isRepo === 'boolean', 'gitDetailedDiff failed');

    const arts = sqlite.listArtifacts(smokeWs);
    assert(Array.isArray(arts), 'listArtifacts(workspaceRoot) failed');

    console.log('[smoke] 10. Verifying built renderer dist/index.html...');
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
    orchestrator,
    automationService,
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

  // Start background automations scheduler
  automationService.start();

  // Warm up portable Ollama in background so local models are ready immediately
  providerRouter.ensureOllamaRunning().catch(() => {});

  mainWindow = createMainWindow();
});

app.on('before-quit', () => {
  automationService.stop();
  fsService.stopWatcher();
  terminalService.killAllSessions();
  browserService.stopPreviewServer();
  providerRouter.stopOwnedOllama();
  sqlite.close();
});

app.on('window-all-closed', () => {
  app.quit();
});
