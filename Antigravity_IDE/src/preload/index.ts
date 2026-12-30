import { contextBridge, ipcRenderer } from 'electron';
import { AntigravityAPI, AgentRecord, AgentLogEntry, ArtifactRecord, FileLockInfo, OpenBrowserEvent, ScreenshotRequestEvent } from '../shared/types';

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
  git: {
    status: () => ipcRenderer.invoke('git:status'),
    diff: (filePath) => ipcRenderer.invoke('git:diff', filePath),
    stageAll: () => ipcRenderer.invoke('git:stageAll'),
    commit: (message) => ipcRenderer.invoke('git:commit', message),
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
