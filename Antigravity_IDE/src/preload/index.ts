import { contextBridge, ipcRenderer } from 'electron';
import {
  AntigravityAPI,
  AgentRecord,
  ArtifactRecord,
  AutomationRecord,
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
    openWorkspace: (dirPath) => ipcRenderer.invoke('fs:openWorkspace', dirPath),
    getTree: (dirPath) => ipcRenderer.invoke('fs:getTree', dirPath),
    readFile: (filePath) => ipcRenderer.invoke('fs:readFile', filePath),
    writeFile: (filePath, content) => ipcRenderer.invoke('fs:writeFile', filePath, content),
    createFile: (filePath, content) => ipcRenderer.invoke('fs:createFile', filePath, content),
    createDir: (dirPath) => ipcRenderer.invoke('fs:createDir', dirPath),
    rename: (oldPath, newPath) => ipcRenderer.invoke('fs:rename', oldPath, newPath),
    delete: (targetPath) => ipcRenderer.invoke('fs:delete', targetPath),
    search: (query, opts) => ipcRenderer.invoke('fs:search', query, opts),
    analyzeImageOcr: (filePath, prompt) => ipcRenderer.invoke('fs:analyzeImageOcr', filePath, prompt),
    revealInExplorer: (targetPath) => ipcRenderer.invoke('fs:revealInExplorer', targetPath),
    detectScripts: () => ipcRenderer.invoke('fs:detectScripts'),
    exportMarkdown: (defaultName, content) => ipcRenderer.invoke('fs:exportMarkdown', defaultName, content),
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
    detailedDiff: (mode) => ipcRenderer.invoke('git:detailedDiff', mode),
    stageFile: (relPath) => ipcRenderer.invoke('git:stageFile', relPath),
    unstageFile: (relPath) => ipcRenderer.invoke('git:unstageFile', relPath),
    discardFile: (relPath, status) => ipcRenderer.invoke('git:discardFile', relPath, status),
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
    editAndResend: (agentId, messageId, newContent, opts) =>
      ipcRenderer.invoke('agent:editAndResend', agentId, messageId, newContent, opts),
    compact: (agentId) => ipcRenderer.invoke('agent:compact', agentId),
    clearMessages: (agentId) => ipcRenderer.invoke('agent:clearMessages', agentId),
    fork: (agentId, upToMessageIndex) => ipcRenderer.invoke('agent:fork', agentId, upToMessageIndex),
    rename: (agentId, title) => ipcRenderer.invoke('agent:rename', agentId, title),
    togglePin: (agentId) => ipcRenderer.invoke('agent:togglePin', agentId),
    pause: (agentId) => ipcRenderer.invoke('agent:pause', agentId),
    resume: (agentId) => ipcRenderer.invoke('agent:resume', agentId),
    stop: (agentId) => ipcRenderer.invoke('agent:stop', agentId),
    delete: (agentId) => ipcRenderer.invoke('agent:delete', agentId),
    resolveApproval: (approvalId, approved) => ipcRenderer.invoke('agent:resolveApproval', approvalId, approved),
    onUpdated: (cb) => subscribe<AgentRecord>('agent:updated', cb),
    onDeleted: (cb) => subscribe<string>('agent:deleted', cb),
  },
  artifacts: {
    list: (workspaceRoot) => ipcRenderer.invoke('artifact:list', workspaceRoot),
    delete: (id) => ipcRenderer.invoke('artifact:delete', id),
    onCreated: (cb) => subscribe<ArtifactRecord>('artifact:created', cb),
  },
  browser: {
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
