import { dialog, shell, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import {
  ChatAttachment,
  FileNode,
  GitDiffFile,
  GitFileStatus,
  GitStatusResult,
  ReadFileResult,
  SearchMatch,
} from '../../../shared/types';
import { APP_ROOT, PARSE_DOC_PY } from '../../../shared/constants';
import { isAllowedWorkspaceRoot, resolveInWorkspace } from '../../security/workspaceGuard';
import { SqliteService } from '../db/sqliteService';

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'dist-electron',
  '__pycache__',
  '.next',
  '.venv',
  'venv',
  '.cache',
  'coverage',
  'Kho_Du_Lieu_Models',
  'Runtime',
  'System',
]);

const DOC_EXTS = new Set(['.pdf', '.docx', '.pptx', '.xlsx', '.xlsm', '.odt', '.ods', '.odp', '.zip']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg', '.ico']);

export function detectLanguage(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    '.ts': 'typescript',
    '.tsx': 'typescript',
    '.js': 'javascript',
    '.jsx': 'javascript',
    '.mjs': 'javascript',
    '.cjs': 'javascript',
    '.json': 'json',
    '.html': 'html',
    '.htm': 'html',
    '.css': 'css',
    '.scss': 'scss',
    '.md': 'markdown',
    '.py': 'python',
    '.cs': 'csharp',
    '.java': 'java',
    '.c': 'c',
    '.cpp': 'cpp',
    '.h': 'cpp',
    '.rs': 'rust',
    '.go': 'go',
    '.sql': 'sql',
    '.xml': 'xml',
    '.yaml': 'yaml',
    '.yml': 'yaml',
    '.sh': 'shell',
    '.bat': 'bat',
    '.ps1': 'powershell',
    '.txt': 'plaintext',
    '.log': 'plaintext',
    '.env': 'plaintext',
  };
  return map[ext] || 'plaintext';
}

function getMime(ext: string): string {
  const map: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.bmp': 'image/bmp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
  };
  return map[ext.toLowerCase()] || 'application/octet-stream';
}

function runPythonParseDoc(filePath: string): Promise<{ ok: boolean; text?: string; pages?: number | null; truncated?: boolean; error?: string }> {
  return new Promise((resolve) => {
    if (!fs.existsSync(PARSE_DOC_PY)) {
      resolve({ ok: false, error: 'parse_doc.py not found in Studio_Web_UI.' });
      return;
    }
    execFile(
      'python',
      [PARSE_DOC_PY, filePath, path.basename(filePath)],
      { maxBuffer: 12 * 1024 * 1024, timeout: 25000, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } },
      (err, stdout) => {
        if (err && !stdout) {
          resolve({ ok: false, error: err.message });
          return;
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          resolve(parsed);
        } catch {
          resolve({ ok: false, error: 'Invalid JSON returned by parse_doc.py' });
        }
      }
    );
  });
}

function runGit(cwd: string, args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    execFile('git', args, { cwd, maxBuffer: 8 * 1024 * 1024, timeout: 20000 }, (err, stdout, stderr) => {
      resolve({
        code: err ? (typeof (err as NodeJS.ErrnoException).code === 'number' ? Number((err as NodeJS.ErrnoException).code) : 1) : 0,
        stdout: stdout || '',
        stderr: stderr || '',
      });
    });
  });
}

export class FsService {
  private sqlite: SqliteService;
  private workspaceRoot = '';
  private watcher: fs.FSWatcher | null = null;
  private watchTimer: NodeJS.Timeout | null = null;
  private onChangeCallback: ((evt: { root: string; filename: string }) => void) | null = null;
  private undoStack: Array<{ path: string; prev: string | null }> = [];

  constructor(sqlite: SqliteService) {
    this.sqlite = sqlite;
    const defaultProj = path.join(APP_ROOT, 'Projects');
    if (!fs.existsSync(defaultProj)) {
      fs.mkdirSync(defaultProj, { recursive: true });
    }
  }

  public setOnChange(cb: (evt: { root: string; filename: string }) => void): void {
    this.onChangeCallback = cb;
  }

  public getWorkspaceRoot(): string {
    return this.workspaceRoot;
  }

  public async pickFolder(win: BrowserWindow | null): Promise<string | null> {
    const res = await dialog.showOpenDialog(win ?? (undefined as unknown as BrowserWindow), {
      title: 'Chọn thư mục dự án / Select Project Folder',
      defaultPath: this.workspaceRoot || path.join(APP_ROOT, 'Projects'),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return res.filePaths[0];
  }

  public async pickFiles(win: BrowserWindow | null): Promise<ChatAttachment[]> {
    const res = await dialog.showOpenDialog(win ?? (undefined as unknown as BrowserWindow), {
      title: 'Đính kèm tài liệu, mã nguồn hoặc hình ảnh',
      defaultPath: this.workspaceRoot || path.join(APP_ROOT, 'Projects'),
      properties: ['openFile', 'multiSelections'],
    });
    if (res.canceled) return [];
    const attachments: ChatAttachment[] = [];
    for (const filePath of res.filePaths) {
      const read = await this.readFileRaw(filePath);
      const ext = path.extname(filePath).toLowerCase();
      if (read.kind === 'image' && read.dataUrl) {
        attachments.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: path.basename(filePath),
          path: filePath,
          kind: 'image',
          mimeType: read.mimeType || getMime(ext),
          dataUrl: read.dataUrl,
          base64: read.dataUrl.split(',')[1] || '',
        });
      } else {
        attachments.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: path.basename(filePath),
          path: filePath,
          kind: read.kind === 'doc' ? 'doc' : 'code',
          textContent: read.content.slice(0, 30000),
          pages: read.pages,
          chars: read.content.length,
        });
      }
    }
    return attachments;
  }

  public getRecentWorkspaces(): string[] {
    return this.sqlite.listRecentWorkspaces();
  }

  public openWorkspace(dirPath: string): { ok: boolean; root: string; tree: FileNode[]; error?: string } {
    const check = isAllowedWorkspaceRoot(dirPath);
    if (!check.ok) {
      return { ok: false, root: this.workspaceRoot, tree: [], error: check.error };
    }
    const resolved = path.resolve(dirPath);
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      return { ok: false, root: this.workspaceRoot, tree: [], error: `Directory not found: ${resolved}` };
    }
    this.workspaceRoot = resolved;
    this.sqlite.recordRecentWorkspace(resolved);
    this.sqlite.updateSettings({ lastWorkspace: resolved });
    this.startWatcher(resolved);
    return { ok: true, root: resolved, tree: this.buildTree(resolved, 0, 5) };
  }

  public getTree(dirPath?: string): FileNode[] {
    const target = dirPath ? path.resolve(dirPath) : this.workspaceRoot;
    if (!target || !fs.existsSync(target)) return [];
    return this.buildTree(target, 0, 5);
  }

  private buildTree(dir: string, depth: number, maxDepth: number): FileNode[] {
    if (depth > maxDepth) return [];
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return [];
    }
    const nodes: FileNode[] = [];
    for (const entry of entries) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      if (entry.name.startsWith('.') && entry.name !== '.env' && entry.name !== '.gitignore') continue;
      const fullPath = path.join(dir, entry.name);
      let stat: fs.Stats;
      try {
        stat = fs.statSync(fullPath);
      } catch {
        continue;
      }
      const relativePath = this.workspaceRoot
        ? path.relative(this.workspaceRoot, fullPath).replace(/\\/g, '/')
        : entry.name;
      const node: FileNode = {
        name: entry.name,
        path: fullPath,
        relativePath,
        isDirectory: entry.isDirectory(),
        size: stat.size,
        mtimeMs: stat.mtimeMs,
        ext: path.extname(entry.name).toLowerCase(),
      };
      if (entry.isDirectory() && depth < maxDepth) {
        node.children = this.buildTree(fullPath, depth + 1, maxDepth);
      }
      nodes.push(node);
    }
    nodes.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
    return nodes;
  }

  private startWatcher(rootDir: string): void {
    this.stopWatcher();
    try {
      this.watcher = fs.watch(rootDir, { recursive: true }, (_eventType, filename) => {
        if (!filename) return;
        const f = String(filename);
        if (f.includes('node_modules') || f.includes('.git') || f.includes('dist-electron')) return;
        if (this.watchTimer) clearTimeout(this.watchTimer);
        this.watchTimer = setTimeout(() => {
          this.onChangeCallback?.({ root: rootDir, filename: f });
        }, 280);
      });
    } catch {
      // recursive watch unsupported on some virtual drives; fail gracefully
    }
  }

  public stopWatcher(): void {
    if (this.watchTimer) {
      clearTimeout(this.watchTimer);
      this.watchTimer = null;
    }
    try {
      this.watcher?.close();
    } catch {
      // ignore
    }
    this.watcher = null;
  }

  public async readFile(filePath: string, allowOutsideWorkspace = false): Promise<ReadFileResult> {
    const resolved = this.workspaceRoot
      ? resolveInWorkspace(this.workspaceRoot, filePath, allowOutsideWorkspace)
      : path.resolve(filePath);
    return this.readFileRaw(resolved);
  }

  private async readFileRaw(resolved: string): Promise<ReadFileResult> {
    if (!fs.existsSync(resolved)) {
      return {
        ok: false,
        path: resolved,
        name: path.basename(resolved),
        kind: 'text',
        content: '',
        language: 'plaintext',
        size: 0,
        error: `File not found: ${resolved}`,
      };
    }
    const stat = fs.statSync(resolved);
    const ext = path.extname(resolved).toLowerCase();
    const name = path.basename(resolved);

    if (IMAGE_EXTS.has(ext) && ext !== '.svg') {
      const buf = fs.readFileSync(resolved);
      const mimeType = getMime(ext);
      return {
        ok: true,
        path: resolved,
        name,
        kind: 'image',
        content: `[Image: ${name}, ${stat.size} bytes]`,
        language: 'plaintext',
        size: stat.size,
        mimeType,
        dataUrl: `data:${mimeType};base64,${buf.toString('base64')}`,
      };
    }

    if (DOC_EXTS.has(ext)) {
      const doc = await runPythonParseDoc(resolved);
      if (doc.ok && doc.text !== undefined) {
        return {
          ok: true,
          path: resolved,
          name,
          kind: 'doc',
          content: doc.text,
          language: 'markdown',
          size: stat.size,
          pages: doc.pages,
          truncated: doc.truncated,
        };
      }
      return {
        ok: false,
        path: resolved,
        name,
        kind: 'doc',
        content: '',
        language: 'plaintext',
        size: stat.size,
        error: doc.error || 'Failed to parse document.',
      };
    }

    // Text / code / svg
    const maxBytes = 2 * 1024 * 1024;
    const rawBuf = fs.readFileSync(resolved);
    const truncated = rawBuf.length > maxBytes;
    const slice = truncated ? rawBuf.subarray(0, maxBytes) : rawBuf;
    const text = slice.toString('utf8');
    const dataUrl =
      ext === '.svg' ? `data:image/svg+xml;base64,${rawBuf.toString('base64')}` : undefined;

    return {
      ok: true,
      path: resolved,
      name,
      kind: 'text',
      content: text,
      language: detectLanguage(resolved),
      size: stat.size,
      dataUrl,
      truncated,
    };
  }

  public writeFile(
    filePath: string,
    content: string,
    allowOutsideWorkspace = false
  ): { ok: boolean; beforeContent: string; error?: string } {
    try {
      const resolved = resolveInWorkspace(this.workspaceRoot, filePath, allowOutsideWorkspace);
      const existed = fs.existsSync(resolved);
      const before = existed ? fs.readFileSync(resolved, 'utf8') : '';
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
      fs.writeFileSync(resolved, content, 'utf8');
      this.undoStack.push({ path: resolved, prev: existed ? before : null });
      if (this.undoStack.length > 50) this.undoStack.shift();
      return { ok: true, beforeContent: before };
    } catch (err) {
      return { ok: false, beforeContent: '', error: (err as Error).message };
    }
  }

  public createFile(filePath: string, content = ''): { ok: boolean; error?: string } {
    try {
      const resolved = resolveInWorkspace(this.workspaceRoot, filePath);
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
      if (fs.existsSync(resolved)) {
        return { ok: false, error: 'File already exists.' };
      }
      fs.writeFileSync(resolved, content, 'utf8');
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public createDir(dirPath: string): { ok: boolean; error?: string } {
    try {
      const resolved = resolveInWorkspace(this.workspaceRoot, dirPath);
      fs.mkdirSync(resolved, { recursive: true });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public rename(oldPath: string, newPath: string): { ok: boolean; error?: string } {
    try {
      const src = resolveInWorkspace(this.workspaceRoot, oldPath);
      const dst = resolveInWorkspace(this.workspaceRoot, newPath);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.renameSync(src, dst);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public move(sourcePath: string, targetDir: string): { ok: boolean; newPath?: string; error?: string } {
    try {
      const src = resolveInWorkspace(this.workspaceRoot, sourcePath);
      const dir = resolveInWorkspace(this.workspaceRoot, targetDir);
      const dst = path.join(dir, path.basename(src));
      if (src.toLowerCase() === dst.toLowerCase()) return { ok: true, newPath: dst };
      fs.mkdirSync(dir, { recursive: true });
      fs.renameSync(src, dst);
      return { ok: true, newPath: dst };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public copy(sourcePath: string, targetDir: string): { ok: boolean; newPath?: string; error?: string } {
    try {
      const src = resolveInWorkspace(this.workspaceRoot, sourcePath);
      const dir = resolveInWorkspace(this.workspaceRoot, targetDir);
      const base = path.basename(src);
      let dst = path.join(dir, base);
      if (fs.existsSync(dst)) {
        const ext = path.extname(base);
        const stem = path.basename(base, ext);
        dst = path.join(dir, `${stem}_copy${ext}`);
      }
      fs.cpSync(src, dst, { recursive: true });
      return { ok: true, newPath: dst };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  public delete(
    targetPath: string,
    allowOutsideWorkspace = false
  ): { ok: boolean; beforeContent: string; error?: string } {
    try {
      const resolved = resolveInWorkspace(this.workspaceRoot, targetPath, allowOutsideWorkspace);
      if (resolved.toLowerCase() === path.resolve(this.workspaceRoot).toLowerCase()) {
        return { ok: false, beforeContent: '', error: 'Cannot delete workspace root folder.' };
      }
      let before = '';
      if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
        try {
          before = fs.readFileSync(resolved, 'utf8');
        } catch {
          before = '';
        }
      }
      fs.rmSync(resolved, { recursive: true, force: true });
      return { ok: true, beforeContent: before };
    } catch (err) {
      return { ok: false, beforeContent: '', error: (err as Error).message };
    }
  }

  public search(query: string, opts?: { isRegex?: boolean; caseSensitive?: boolean }): SearchMatch[] {
    if (!this.workspaceRoot || !query) return [];
    const results: SearchMatch[] = [];
    const flags = opts?.caseSensitive ? 'g' : 'gi';
    let re: RegExp;
    try {
      re = opts?.isRegex
        ? new RegExp(query, flags)
        : new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);
    } catch {
      return [];
    }

    const walk = (dir: string, depth: number) => {
      if (depth > 8 || results.length >= 300) return;
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        if (IGNORED_DIRS.has(e.name)) continue;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          walk(full, depth + 1);
        } else {
          const ext = path.extname(e.name).toLowerCase();
          if (IMAGE_EXTS.has(ext) || DOC_EXTS.has(ext)) continue;
          let stat: fs.Stats;
          try {
            stat = fs.statSync(full);
          } catch {
            continue;
          }
          if (stat.size > 1_000_000) continue;
          let text = '';
          try {
            text = fs.readFileSync(full, 'utf8');
          } catch {
            continue;
          }
          const lines = text.split(/\r?\n/);
          for (let i = 0; i < lines.length; i++) {
            re.lastIndex = 0;
            const m = re.exec(lines[i]);
            if (m) {
              results.push({
                filePath: full,
                relativePath: path.relative(this.workspaceRoot, full).replace(/\\/g, '/'),
                line: i + 1,
                column: m.index + 1,
                preview: lines[i].trim().slice(0, 180),
              });
              if (results.length >= 300) return;
            }
          }
        }
      }
    };

    walk(this.workspaceRoot, 0);
    return results;
  }

  public replaceAll(
    query: string,
    replacement: string,
    opts?: { isRegex?: boolean; caseSensitive?: boolean }
  ): { ok: boolean; filesChanged: number; replacements: number } {
    const matches = this.search(query, opts);
    const uniqueFiles = Array.from(new Set(matches.map((m) => m.filePath)));
    const flags = opts?.caseSensitive ? 'g' : 'gi';
    const re = opts?.isRegex
      ? new RegExp(query, flags)
      : new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), flags);

    let filesChanged = 0;
    let replacements = 0;
    for (const fp of uniqueFiles) {
      try {
        const orig = fs.readFileSync(fp, 'utf8');
        let count = 0;
        const next = orig.replace(re, (m) => {
          count++;
          return replacement.replace(/\$&/g, m);
        });
        if (count > 0 && next !== orig) {
          fs.writeFileSync(fp, next, 'utf8');
          filesChanged++;
          replacements += count;
        }
      } catch {
        // skip
      }
    }
    return { ok: true, filesChanged, replacements };
  }

  public async revealInExplorer(targetPath: string): Promise<void> {
    if (fs.existsSync(targetPath)) {
      shell.showItemInFolder(targetPath);
    }
  }

  public detectScripts(): Array<{ name: string; command: string; source: string }> {
    if (!this.workspaceRoot) return [];
    const scripts: Array<{ name: string; command: string; source: string }> = [];
    const pkgPath = path.join(this.workspaceRoot, 'package.json');
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { scripts?: Record<string, string> };
        for (const [k, v] of Object.entries(pkg.scripts || {})) {
          scripts.push({ name: `npm run ${k}`, command: `npm run ${k}`, source: `package.json (${v})` });
        }
      } catch {
        // ignore
      }
    }
    for (const pyName of ['main.py', 'app.py', 'run.py']) {
      if (fs.existsSync(path.join(this.workspaceRoot, pyName))) {
        scripts.push({ name: `python ${pyName}`, command: `python ${pyName}`, source: pyName });
      }
    }
    if (fs.existsSync(path.join(this.workspaceRoot, 'index.html'))) {
      scripts.push({ name: 'Preview index.html', command: '__OPEN_BROWSER__', source: 'index.html' });
    }
    return scripts;
  }

  public async gitStatus(): Promise<GitStatusResult> {
    if (!this.workspaceRoot) return { isRepo: false, branch: '', ahead: 0, behind: 0, files: [] };
    const top = await runGit(this.workspaceRoot, ['rev-parse', '--is-inside-work-tree']);
    if (top.code !== 0 || !top.stdout.trim().startsWith('true')) {
      return { isRepo: false, branch: '', ahead: 0, behind: 0, files: [] };
    }
    const br = await runGit(this.workspaceRoot, ['branch', '--show-current']);
    const st = await runGit(this.workspaceRoot, ['status', '--porcelain']);
    const files: GitFileStatus[] = st.stdout
      .split(/\r?\n/)
      .filter((l) => l.trim().length >= 4)
      .map((line) => ({
        status: line.slice(0, 2).trim() || 'M',
        staged: line[0] !== ' ' && line[0] !== '?',
        path: line.slice(3).trim(),
      }));
    return {
      isRepo: true,
      branch: br.stdout.trim() || 'HEAD',
      ahead: 0,
      behind: 0,
      files,
    };
  }

  public async gitDiff(filePath?: string): Promise<string> {
    if (!this.workspaceRoot) return '';
    const args = filePath ? ['diff', '--', filePath] : ['diff'];
    const res = await runGit(this.workspaceRoot, args);
    return res.stdout || res.stderr || '';
  }

  public async gitStageAll(): Promise<{ ok: boolean; error?: string }> {
    if (!this.workspaceRoot) return { ok: false, error: 'No workspace open' };
    const res = await runGit(this.workspaceRoot, ['add', '-A']);
    return res.code === 0 ? { ok: true } : { ok: false, error: res.stderr };
  }

  public async gitCommit(message: string): Promise<{ ok: boolean; output?: string; error?: string }> {
    if (!this.workspaceRoot) return { ok: false, error: 'No workspace open' };
    if (!message.trim()) return { ok: false, error: 'Commit message is empty' };
    const res = await runGit(this.workspaceRoot, ['commit', '-m', message.trim()]);
    return res.code === 0
      ? { ok: true, output: res.stdout || res.stderr }
      : { ok: false, error: res.stderr || res.stdout };
  }

  public async gitPush(): Promise<{ ok: boolean; output?: string; error?: string }> {
    if (!this.workspaceRoot) return { ok: false, error: 'No workspace open' };
    const res = await runGit(this.workspaceRoot, ['push']);
    // git push writes progress info to stderr even on success
    return res.code === 0
      ? { ok: true, output: (res.stdout + '\n' + res.stderr).trim() }
      : { ok: false, error: (res.stderr || res.stdout).trim() };
  }

  public async gitStageFile(relPath: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.workspaceRoot) return { ok: false, error: 'No workspace open' };
    const res = await runGit(this.workspaceRoot, ['add', '--', relPath]);
    return res.code === 0 ? { ok: true } : { ok: false, error: res.stderr || res.stdout };
  }

  public async gitUnstageFile(relPath: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.workspaceRoot) return { ok: false, error: 'No workspace open' };
    const res = await runGit(this.workspaceRoot, ['reset', 'HEAD', '--', relPath]);
    return res.code === 0 ? { ok: true } : { ok: false, error: res.stderr || res.stdout };
  }

  public async gitDiscardFile(relPath: string, status?: string): Promise<{ ok: boolean; error?: string }> {
    if (!this.workspaceRoot) return { ok: false, error: 'No workspace open' };
    if (status === '?' || status === '??' || status === 'U') {
      try {
        const target = resolveInWorkspace(this.workspaceRoot, relPath);
        if (fs.existsSync(target)) fs.rmSync(target, { recursive: true, force: true });
        return { ok: true };
      } catch (err) {
        return { ok: false, error: (err as Error).message };
      }
    }
    const res = await runGit(this.workspaceRoot, ['checkout', '--', relPath]);
    return res.code === 0 ? { ok: true } : { ok: false, error: res.stderr || res.stdout };
  }

  public async gitCommitWithOptions(
    message: string,
    opts?: { amend?: boolean; includeUnstaged?: boolean }
  ): Promise<{ ok: boolean; output?: string; error?: string }> {
    if (!this.workspaceRoot) return { ok: false, error: 'No workspace open' };
    if (opts?.includeUnstaged) {
      await runGit(this.workspaceRoot, ['add', '-A']);
    }
    const args = ['commit'];
    if (opts?.amend) {
      args.push('--amend', '--no-edit');
      if (message.trim()) {
        args.pop();
        args.push('-m', message.trim());
      }
    } else {
      args.push('-m', message.trim() || 'Update from MinhPhe studio');
    }
    const res = await runGit(this.workspaceRoot, args);
    return res.code === 0
      ? { ok: true, output: (res.stdout + '\n' + res.stderr).trim() }
      : { ok: false, error: (res.stderr || res.stdout).trim() };
  }

  public async gitDetailedDiff(
    mode: 'uncommitted' | 'branch' = 'uncommitted'
  ): Promise<{
    isRepo: boolean;
    branch: string;
    files: GitDiffFile[];
    totalAdditions: number;
    totalDeletions: number;
  }> {
    const status = await this.gitStatus();
    if (!status.isRepo) {
      return { isRepo: false, branch: '', files: [], totalAdditions: 0, totalDeletions: 0 };
    }

    const parseCounts = (diffText: string) => {
      let add = 0;
      let del = 0;
      for (const line of diffText.split(/\r?\n/)) {
        if (line.startsWith('+') && !line.startsWith('+++')) add++;
        else if (line.startsWith('-') && !line.startsWith('---')) del++;
      }
      return { add, del };
    };

    const normalizeStatus = (s: string): GitDiffFile['status'] => {
      if (s.includes('?')) return 'U';
      if (s.includes('A')) return 'A';
      if (s.includes('D')) return 'D';
      if (s.includes('R')) return 'R';
      return 'M';
    };

    const files: GitDiffFile[] = [];
    let totalAdditions = 0;
    let totalDeletions = 0;

    if (mode === 'branch') {
      const base = await runGit(this.workspaceRoot, ['diff', 'HEAD~1..HEAD', '--name-status']);
      if (base.code === 0) {
        for (const line of base.stdout.split(/\r?\n/)) {
          const m = line.match(/^([A-Z])\s+(.+)$/);
          if (!m) continue;
          const p = m[2].trim();
          const d = await runGit(this.workspaceRoot, ['diff', 'HEAD~1..HEAD', '--', p]);
          const { add, del } = parseCounts(d.stdout);
          totalAdditions += add;
          totalDeletions += del;
          files.push({
            path: p,
            status: normalizeStatus(m[1]),
            staged: true,
            additions: add,
            deletions: del,
            hunks: d.stdout,
          });
        }
      }
      return { isRepo: true, branch: status.branch, files, totalAdditions, totalDeletions };
    }

    // Parse raw porcelain to handle files with both staged and unstaged changes
    const rawSt = await runGit(this.workspaceRoot, ['status', '--porcelain']);
    for (const line of rawSt.stdout.split(/\r?\n/)) {
      if (line.length < 4) continue;
      const x = line[0];
      const y = line[1];
      const relPath = line.slice(3).trim();
      if (!relPath) continue;

      // Untracked file
      if (x === '?' && y === '?') {
        let content = '';
        try {
          const fp = path.join(this.workspaceRoot, relPath);
          if (fs.existsSync(fp) && fs.statSync(fp).isFile() && fs.statSync(fp).size < 200_000) {
            content = fs.readFileSync(fp, 'utf8');
          }
        } catch {
          content = '';
        }
        const lines = content ? content.split(/\r?\n/) : [];
        const synthetic = lines.length
          ? `--- /dev/null\n+++ b/${relPath}\n@@ -0,0 +1,${lines.length} @@\n${lines.map((l) => '+' + l).join('\n')}`
          : `--- /dev/null\n+++ b/${relPath}\n@@ -0,0 +0,0 @@`;
        totalAdditions += lines.length;
        files.push({
          path: relPath,
          status: 'U',
          staged: false,
          additions: lines.length,
          deletions: 0,
          hunks: synthetic,
        });
        continue;
      }

      if (x !== ' ' && x !== '?') {
        const d = await runGit(this.workspaceRoot, ['diff', '--cached', '--', relPath]);
        const { add, del } = parseCounts(d.stdout);
        totalAdditions += add;
        totalDeletions += del;
        files.push({
          path: relPath,
          status: normalizeStatus(x),
          staged: true,
          additions: add,
          deletions: del,
          hunks: d.stdout,
        });
      }

      if (y !== ' ' && y !== '?') {
        const d = await runGit(this.workspaceRoot, ['diff', '--', relPath]);
        const { add, del } = parseCounts(d.stdout);
        totalAdditions += add;
        totalDeletions += del;
        files.push({
          path: relPath,
          status: normalizeStatus(y),
          staged: false,
          additions: add,
          deletions: del,
          hunks: d.stdout,
        });
      }
    }

    return { isRepo: true, branch: status.branch, files, totalAdditions, totalDeletions };
  }
}
