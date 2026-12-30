import { BrowserWindow, ipcMain } from 'electron';
import {
  AgentMode,
  AppSettings,
  ArtifactRecord,
  AutomationRecord,
  ChatAttachment,
  ExecutionPolicy,
  ImageGenRequest,
  ProjectRecord,
  ProviderId,
} from '../../shared/types';
import path from 'path';
import { assertString } from '../security/workspaceGuard';
import { CredentialStore } from '../security/credentialStore';
import { SqliteService } from '../services/db/sqliteService';
import { FsService } from '../services/filesystem/fsService';
import { TerminalService } from '../services/terminal/terminalService';
import { BrowserService } from '../services/browser/browserService';
import { ProviderRouter } from '../services/ai/providerRouter';
import { ToolExecutor } from '../services/agents/toolExecutor';
import { AgentOrchestrator } from '../services/agents/agentOrchestrator';
import { AutomationService } from '../services/automations/automationService';

export interface IpcDeps {
  getMainWindow: () => BrowserWindow | null;
  sqlite: SqliteService;
  creds: CredentialStore;
  fsService: FsService;
  terminalService: TerminalService;
  browserService: BrowserService;
  providerRouter: ProviderRouter;
  toolExecutor: ToolExecutor;
  orchestrator: AgentOrchestrator;
  automationService: AutomationService;
}

export function registerIpcHandlers(deps: IpcDeps): void {
  const {
    getMainWindow,
    sqlite,
    creds,
    fsService,
    terminalService,
    browserService,
    providerRouter,
    toolExecutor,
    orchestrator,
    automationService,
  } = deps;

  const send = (channel: string, payload: unknown) => {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send(channel, payload);
    }
  };

  // Wire event pushers from backend services to renderer
  fsService.setOnChange((evt) => send('fs:changed', evt));
  terminalService.setListeners(
    (payload) => send('terminal:data', payload),
    (payload) => send('terminal:exit', payload)
  );
  browserService.setOnArtifactCreated((art) => send('artifact:created', art));
  toolExecutor.setOnLocksChanged((locks) => send('agent:locksChanged', locks));
  orchestrator.setListeners({
    onAgentUpdated: (agent) => send('agent:updated', agent),
    onAgentDeleted: (agentId) => send('agent:deleted', agentId),
    onLog: (entry) => send('agent:log', entry),
    onArtifactCreated: (art) => send('artifact:created', art),
    onOpenBrowser: (url, agentId) => send('browser:openUrl', { url, agentId }),
    onRequestScreenshot: (payload) => send('browser:requestScreenshot', payload),
  });

  // Window controls
  ipcMain.handle('window:minimize', () => getMainWindow()?.minimize());
  ipcMain.handle('window:maximize', () => {
    const win = getMainWindow();
    if (!win) return;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });
  ipcMain.handle('window:close', () => getMainWindow()?.close());
  ipcMain.handle('window:isMaximized', () => Boolean(getMainWindow()?.isMaximized()));

  // Settings & encrypted credentials
  ipcMain.handle('settings:getAll', () => sqlite.getSettings());
  ipcMain.handle('settings:update', (_e, partial: Partial<AppSettings>) => sqlite.updateSettings(partial || {}));
  ipcMain.handle('settings:listCredentials', () => creds.listStatuses());
  ipcMain.handle('settings:saveCredential', (_e, provider: ProviderId, apiKey: string, baseUrl?: string) =>
    creds.saveCredential(provider, assertString(apiKey, 'apiKey', 2048), baseUrl)
  );
  ipcMain.handle('settings:deleteCredential', (_e, provider: ProviderId) => creds.deleteCredential(provider));

  // Filesystem & Workspace
  ipcMain.handle('fs:pickFolder', () => fsService.pickFolder(getMainWindow()));
  ipcMain.handle('fs:pickFiles', () => fsService.pickFiles(getMainWindow()));
  ipcMain.handle('fs:getRecentWorkspaces', () => fsService.getRecentWorkspaces());
  ipcMain.handle('fs:openWorkspace', (_e, dirPath: string) => fsService.openWorkspace(assertString(dirPath, 'dirPath', 2048)));
  ipcMain.handle('fs:getTree', (_e, dirPath?: string) => fsService.getTree(dirPath));
  ipcMain.handle('fs:readFile', (_e, filePath: string) => fsService.readFile(assertString(filePath, 'filePath', 2048)));
  ipcMain.handle('fs:writeFile', (_e, filePath: string, content: string) => {
    const res = fsService.writeFile(assertString(filePath, 'filePath', 2048), assertString(content, 'content', 10_000_000));
    return { ok: res.ok, error: res.error };
  });
  ipcMain.handle('fs:createFile', (_e, filePath: string, content?: string) =>
    fsService.createFile(assertString(filePath, 'filePath', 2048), content || '')
  );
  ipcMain.handle('fs:createDir', (_e, dirPath: string) => fsService.createDir(assertString(dirPath, 'dirPath', 2048)));
  ipcMain.handle('fs:rename', (_e, oldPath: string, newPath: string) =>
    fsService.rename(assertString(oldPath, 'oldPath', 2048), assertString(newPath, 'newPath', 2048))
  );
  ipcMain.handle('fs:move', (_e, sourcePath: string, targetDir: string) =>
    fsService.move(assertString(sourcePath, 'sourcePath', 2048), assertString(targetDir, 'targetDir', 2048))
  );
  ipcMain.handle('fs:copy', (_e, sourcePath: string, targetDir: string) =>
    fsService.copy(assertString(sourcePath, 'sourcePath', 2048), assertString(targetDir, 'targetDir', 2048))
  );
  ipcMain.handle('fs:delete', (_e, targetPath: string) => {
    const res = fsService.delete(assertString(targetPath, 'targetPath', 2048));
    return { ok: res.ok, error: res.error };
  });
  ipcMain.handle('fs:search', (_e, query: string, opts?: { isRegex?: boolean; caseSensitive?: boolean }) =>
    fsService.search(assertString(query, 'query', 512), opts)
  );
  ipcMain.handle(
    'fs:replaceAll',
    (_e, query: string, replacement: string, opts?: { isRegex?: boolean; caseSensitive?: boolean }) =>
      fsService.replaceAll(assertString(query, 'query', 512), assertString(replacement, 'replacement', 512), opts)
  );
  ipcMain.handle('fs:analyzeImageOcr', (_e, filePath: string, prompt?: string) =>
    providerRouter.analyzeImageOcr(assertString(filePath, 'filePath', 2048), prompt)
  );
  ipcMain.handle('fs:revealInExplorer', (_e, targetPath: string) =>
    fsService.revealInExplorer(assertString(targetPath, 'targetPath', 2048))
  );
  ipcMain.handle('fs:detectScripts', () => fsService.detectScripts());

  automationService.setOnUpdated((rec) => send('automation:updated', rec));

  // Projects
  ipcMain.handle('project:list', () => sqlite.listProjects());
  ipcMain.handle('project:create', (_e, rootPath: string, name?: string) => {
    const cleanRoot = assertString(rootPath, 'rootPath', 2048);
    const project: ProjectRecord = {
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: (name && name.trim()) || path.basename(cleanRoot) || cleanRoot,
      rootPath: cleanRoot,
      createdAt: Date.now(),
      lastOpenedAt: Date.now(),
    };
    sqlite.upsertProject(project);
    return project;
  });
  ipcMain.handle('project:update', (_e, project: ProjectRecord) => {
    sqlite.upsertProject(project);
    return project;
  });
  ipcMain.handle('project:delete', (_e, id: string) => sqlite.deleteProject(assertString(id, 'id', 128)));

  // Automations
  ipcMain.handle('automation:list', () => automationService.list());
  ipcMain.handle('automation:upsert', (_e, rec: Partial<AutomationRecord> & { name: string; prompt: string }) =>
    automationService.upsert(rec)
  );
  ipcMain.handle('automation:delete', (_e, id: string) => automationService.delete(assertString(id, 'id', 128)));
  ipcMain.handle('automation:toggle', (_e, id: string, enabled: boolean) =>
    automationService.toggle(assertString(id, 'id', 128), Boolean(enabled))
  );
  ipcMain.handle('automation:runNow', (_e, id: string) => automationService.runNow(assertString(id, 'id', 128)));

  // Git
  ipcMain.handle('git:status', () => fsService.gitStatus());
  ipcMain.handle('git:diff', (_e, filePath?: string) => fsService.gitDiff(filePath));
  ipcMain.handle('git:detailedDiff', (_e, mode?: 'uncommitted' | 'branch') => fsService.gitDetailedDiff(mode || 'uncommitted'));
  ipcMain.handle('git:stageAll', () => fsService.gitStageAll());
  ipcMain.handle('git:stageFile', (_e, relPath: string) => fsService.gitStageFile(assertString(relPath, 'relPath', 1024)));
  ipcMain.handle('git:unstageFile', (_e, relPath: string) => fsService.gitUnstageFile(assertString(relPath, 'relPath', 1024)));
  ipcMain.handle('git:discardFile', (_e, relPath: string, status?: string) =>
    fsService.gitDiscardFile(assertString(relPath, 'relPath', 1024), status)
  );
  ipcMain.handle('git:commit', (_e, message: string) => fsService.gitCommit(assertString(message, 'message', 1024)));
  ipcMain.handle('git:commitWithOptions', (_e, message: string, opts?: { amend?: boolean; includeUnstaged?: boolean }) =>
    fsService.gitCommitWithOptions(assertString(message || '', 'message', 2048), opts)
  );
  ipcMain.handle('git:push', () => fsService.gitPush());

  // Terminal & Ports
  ipcMain.handle('terminal:create', (_e, opts?: { shell?: 'powershell' | 'cmd'; cwd?: string }) =>
    terminalService.createSession({ shell: opts?.shell, cwd: opts?.cwd || fsService.getWorkspaceRoot() })
  );
  ipcMain.handle('terminal:write', (_e, sessionId: string, data: string) =>
    terminalService.writeSession(assertString(sessionId, 'sessionId', 128), assertString(data, 'data', 65536))
  );
  ipcMain.handle('terminal:kill', (_e, sessionId: string) =>
    terminalService.killSession(assertString(sessionId, 'sessionId', 128))
  );
  ipcMain.handle('terminal:listPorts', () => terminalService.listPorts());

  // AI Providers, GPU & Image Forge
  ipcMain.handle('ai:listModels', () => providerRouter.listAllModels());
  ipcMain.handle('ai:getStatus', async () => {
    const [ollamaOnline, tags, gpu] = await Promise.all([
      providerRouter.isOllamaOnline(),
      providerRouter.getOllamaInstalledTags(),
      providerRouter.getGpuStats(),
    ]);
    return {
      ollamaOnline,
      modelCount: tags.length,
      gpu,
      previewUrl: browserService.getPreviewUrl(),
    };
  });
  ipcMain.handle('ai:unloadVram', () => providerRouter.unloadVram());
  ipcMain.handle('ai:generateImage', (_e, req: ImageGenRequest) => providerRouter.generateImage(req));
  ipcMain.handle('ai:exportContinueConfig', () => providerRouter.exportContinueConfig());

  // Multi-Agent Manager
  ipcMain.handle('agent:list', () => orchestrator.listAgents());
  ipcMain.handle(
    'agent:create',
    (
      _e,
      input: {
        name?: string;
        task?: string;
        provider?: ProviderId;
        model?: string;
        mode?: AgentMode;
        executionPolicy?: ExecutionPolicy;
        workspaceRoot?: string;
      }
    ) => orchestrator.createAgent(input || {})
  );
  ipcMain.handle(
    'agent:sendMessage',
    (
      _e,
      agentId: string,
      content: string,
      opts?: {
        attachments?: ChatAttachment[];
        provider?: ProviderId;
        model?: string;
        mode?: AgentMode;
        executionPolicy?: ExecutionPolicy;
      }
    ) => orchestrator.sendMessage(assertString(agentId, 'agentId', 128), assertString(content, 'content', 100_000), opts)
  );
  ipcMain.handle('agent:fork', (_e, agentId: string, upToMessageIndex?: number) =>
    orchestrator.forkConversation(assertString(agentId, 'agentId', 128), upToMessageIndex)
  );
  ipcMain.handle('agent:rename', (_e, agentId: string, title: string) =>
    orchestrator.renameConversation(assertString(agentId, 'agentId', 128), assertString(title, 'title', 160))
  );
  ipcMain.handle('agent:togglePin', (_e, agentId: string) =>
    orchestrator.togglePinConversation(assertString(agentId, 'agentId', 128))
  );
  ipcMain.handle('agent:pause', (_e, agentId: string) => orchestrator.pauseAgent(assertString(agentId, 'agentId', 128)));
  ipcMain.handle('agent:resume', (_e, agentId: string) => orchestrator.resumeAgent(assertString(agentId, 'agentId', 128)));
  ipcMain.handle('agent:stop', (_e, agentId: string) => orchestrator.stopAgent(assertString(agentId, 'agentId', 128)));
  ipcMain.handle('agent:delete', (_e, agentId: string) => orchestrator.deleteAgent(assertString(agentId, 'agentId', 128)));
  ipcMain.handle('agent:resolveApproval', (_e, approvalId: string, approved: boolean) =>
    orchestrator.resolveApproval(assertString(approvalId, 'approvalId', 128), Boolean(approved))
  );
  ipcMain.handle('agent:applyDiffDecision', (_e, diffId: string, decision: 'approve' | 'revert') =>
    orchestrator.applyDiffDecision(assertString(diffId, 'diffId', 128), decision)
  );
  ipcMain.handle('agent:getLocks', () => toolExecutor.getLocks());
  ipcMain.handle('agent:getLogs', (_e, agentId?: string) => sqlite.listLogs(agentId));

  // Artifacts
  ipcMain.handle('artifact:list', (_e, workspaceRoot?: string) => sqlite.listArtifacts(workspaceRoot));
  ipcMain.handle('artifact:updateStatus', (_e, id: string, status: ArtifactRecord['status']) => {
    const existing = sqlite.getArtifact(assertString(id, 'id', 128));
    if (!existing) return null;
    const updated: ArtifactRecord = { ...existing, status };
    sqlite.upsertArtifact(updated);
    return updated;
  });
  ipcMain.handle('artifact:delete', (_e, id: string) => sqlite.deleteArtifact(assertString(id, 'id', 128)));

  // Integrated Browser
  ipcMain.handle('browser:getPreviewUrl', () => browserService.getPreviewUrl());
  ipcMain.handle('browser:captureScreenshot', (_e, webContentsId: number, label?: string, agentId?: string) =>
    browserService.captureScreenshot(Number(webContentsId), label, agentId)
  );
  ipcMain.handle('browser:submitScreenshotResult', (_e, requestId: string, artifact: ArtifactRecord | null) =>
    orchestrator.submitScreenshotResult(assertString(requestId, 'requestId', 128), artifact)
  );
  ipcMain.handle('browser:inspectPageDom', (_e, webContentsId: number) =>
    browserService.inspectPageDom(Number(webContentsId))
  );
}
