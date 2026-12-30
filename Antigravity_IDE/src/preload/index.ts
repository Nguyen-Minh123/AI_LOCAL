import { contextBridge, ipcRenderer } from 'electron';
import {
  AntigravityAPI,
  AgentRecord,
  AgentLogEntry,
  ArtifactRecord,
  AutomationRecord,
  FileLockInfo,
  OpenBrowserEvent,
  ScreenshotRequestEvent,
} from '../shared/types';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_evt: Electron.IpcRendererEvent, data: T) => cb(data);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: AntigravityAPI = {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
    onMaximizedChange: (cb) => subscribe<boolean>('window:maximizedChange', cb),
  },
  settings: {
    getAll: () => ipcRenderer.invoke('settings:getAll'),
    update: (partial) => ipcRenderer.invoke('settings:update', partial),
    listCredentials: () => ipcRenderer.invoke('settings:listCredentials'),
    saveCredential: (provider, apiKey, baseUrl) => ipcRenderer.invoke('settings:saveCredential', provider, apiKey, baseUrl),
    deleteCredential: (provider) => ipcRenderer.invoke('settings:deleteCredential', provider),
  },
  fs: {
    pickFolder: () => ipcRenderer.invoke('fs:pickFolder'),
    pickFiles: () => ipcRenderer.invoke('fs:pickFiles'),
    getRecentWorkspaces: () => ipcRenderer.invoke('fs:getRecentWorkspaces'),
    openWorkspace: (dirPath) => ipcRenderer.invoke('fs:openWorkspace', dirPath),
    getTree: (dirPath) => ipcRenderer.invoke('fs:getTree', dirPath),
    readFile: (filePath) => ipcRenderer.invoke('fs:readFile', filePath),
    writeFile: (filePath, content) => ipcRenderer.invoke('fs:writeFile', filePath, content),
    createFile: (filePath, content) => ipcRenderer.invoke('fs:createFile', filePath, content),
    createDir: (dirPath) => ipcRenderer.invoke('fs:createDir', dirPath),
    rename: (oldPath, newPath) => ipcRenderer.invoke('fs:rename', oldPath, newPath),
    move: (sourcePath, targetDir) => ipcRenderer.invoke('fs:move', sourcePath, targetDir),
    copy: (sourcePath, targetDir) => ipcRenderer.invoke('fs:copy', sourcePath, targetDir),
    delete: (targetPath) => ipcRenderer.invoke('fs:delete', targetPath),
    search: (query, opts) => ipcRenderer.invoke('fs:search', query, opts),
    replaceAll: (query, replacement, opts) => ipcRenderer.invoke('fs:replaceAll', query, replacement, opts),
    analyzeImageOcr: (filePath, prompt) => ipcRenderer.invoke('fs:analyzeImageOcr', filePath, prompt),
    revealInExplorer: (targetPath) => ipcRenderer.invoke('fs:revealInExplorer', targetPath),
    detectScripts: () => ipcRenderer.invoke('fs:detectScripts'),
    onFsChanged: (cb) => subscribe<{ root: string; filename: string }>('fs:changed', cb),
  },
  projects: {
    list: () => ipcRenderer.invoke('project:list'),
    create: (rootPath, name) => ipcRenderer.invoke('project:create', rootPath, name),
    update: (project) => ipcRenderer.invoke('project:update', project),
    delete: (id) => ipcRenderer.invoke('project:delete', id),
  },
  automations: {
    list: () => ipcRenderer.invoke('automation:list'),
    upsert: (record) => ipcRenderer.invoke('automation:upsert', record),
    delete: (id) => ipcRenderer.invoke('automation:delete', id),
    toggle: (id, enabled) => ipcRenderer.invoke('automation:toggle', id, enabled),
    runNow: (id) => ipcRenderer.invoke('automation:runNow', id),
    onUpdated: (cb) => subscribe<AutomationRecord>('automation:updated', cb),
  },
  git: {
    status: () => ipcRenderer.invoke('git:status'),
    diff: (filePath) => ipcRenderer.invoke('git:diff', filePath),
    detailedDiff: (mode) => ipcRenderer.invoke('git:detailedDiff', mode),
    stageAll: () => ipcRenderer.invoke('git:stageAll'),
    stageFile: (relPath) => ipcRenderer.invoke('git:stageFile', relPath),
    unstageFile: (relPath) => ipcRenderer.invoke('git:unstageFile', relPath),
    discardFile: (relPath, status) => ipcRenderer.invoke('git:discardFile', relPath, status),
    commit: (message) => ipcRenderer.invoke('git:commit', message),
    commitWithOptions: (message, opts) => ipcRenderer.invoke('git:commitWithOptions', message, opts),
    push: () => ipcRenderer.invoke('git:push'),
  },
  terminal: {
    create: (opts) => ipcRenderer.invoke('terminal:create', opts),
    write: (sessionId, data) => ipcRenderer.invoke('terminal:write', sessionId, data),
    kill: (sessionId) => ipcRenderer.invoke('terminal:kill', sessionId),
    listPorts: () => ipcRenderer.invoke('terminal:listPorts'),
    onData: (cb) => subscribe<{ sessionId: string; data: string }>('terminal:data', cb),
    onExit: (cb) => subscribe<{ sessionId: string; code: number | null }>('terminal:exit', cb),
  },
  ai: {
    listModels: () => ipcRenderer.invoke('ai:listModels'),
    getStatus: () => ipcRenderer.invoke('ai:getStatus'),
    unloadVram: () => ipcRenderer.invoke('ai:unloadVram'),
    generateImage: (req) => ipcRenderer.invoke('ai:generateImage', req),
    exportContinueConfig: () => ipcRenderer.invoke('ai:exportContinueConfig'),
  },
  agents: {
    list: () => ipcRenderer.invoke('agent:list'),
    create: (input) => ipcRenderer.invoke('agent:create', input),
    sendMessage: (agentId, content, opts) => ipcRenderer.invoke('agent:sendMessage', agentId, content, opts),
    fork: (agentId, upToMessageIndex) => ipcRenderer.invoke('agent:fork', agentId, upToMessageIndex),
    rename: (agentId, title) => ipcRenderer.invoke('agent:rename', agentId, title),
    togglePin: (agentId) => ipcRenderer.invoke('agent:togglePin', agentId),
    pause: (agentId) => ipcRenderer.invoke('agent:pause', agentId),
    resume: (agentId) => ipcRenderer.invoke('agent:resume', agentId),
    stop: (agentId) => ipcRenderer.invoke('agent:stop', agentId),
    delete: (agentId) => ipcRenderer.invoke('agent:delete', agentId),
    resolveApproval: (approvalId, approved) => ipcRenderer.invoke('agent:resolveApproval', approvalId, approved),
    applyDiffDecision: (diffId, decision) => ipcRenderer.invoke('agent:applyDiffDecision', diffId, decision),
    getLocks: () => ipcRenderer.invoke('agent:getLocks'),
    getLogs: (agentId) => ipcRenderer.invoke('agent:getLogs', agentId),
    onUpdated: (cb) => subscribe<AgentRecord>('agent:updated', cb),
    onDeleted: (cb) => subscribe<string>('agent:deleted', cb),
    onLog: (cb) => subscribe<AgentLogEntry>('agent:log', cb),
    onLocksChanged: (cb) => subscribe<FileLockInfo[]>('agent:locksChanged', cb),
  },
  artifacts: {
    list: (workspaceRoot) => ipcRenderer.invoke('artifact:list', workspaceRoot),
    updateStatus: (id, status) => ipcRenderer.invoke('artifact:updateStatus', id, status),
    delete: (id) => ipcRenderer.invoke('artifact:delete', id),
    onCreated: (cb) => subscribe<ArtifactRecord>('artifact:created', cb),
  },
  browser: {
    getPreviewUrl: () => ipcRenderer.invoke('browser:getPreviewUrl'),
    captureScreenshot: (webContentsId, label, agentId) =>
      ipcRenderer.invoke('browser:captureScreenshot', webContentsId, label, agentId),
    submitScreenshotResult: (requestId, artifact, error) =>
      ipcRenderer.invoke('browser:submitScreenshotResult', requestId, artifact, error),
    inspectPageDom: (webContentsId) => ipcRenderer.invoke('browser:inspectPageDom', webContentsId),
    onOpenUrl: (cb) => subscribe<OpenBrowserEvent>('browser:openUrl', cb),
    onRequestScreenshot: (cb) => subscribe<ScreenshotRequestEvent>('browser:requestScreenshot', cb),
  },
};

contextBridge.exposeInMainWorld('antigravity', api);
