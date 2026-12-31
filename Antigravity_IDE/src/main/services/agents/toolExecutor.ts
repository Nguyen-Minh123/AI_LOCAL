import fs from 'fs';
import path from 'path';
import {
  ArtifactRecord,
  FileDiffRecord,
  FileLockInfo,
  ToolName,
} from '../../../shared/types';
import { resolveInWorkspace } from '../../security/workspaceGuard';
import { FsService } from '../filesystem/fsService';
import { TerminalService } from '../terminal/terminalService';
import { SqliteService } from '../db/sqliteService';

export interface ToolExecutionContext {
  agentId: string;
  agentName: string;
  workspaceRoot: string;
  onDiffCreated: (diff: FileDiffRecord) => void;
  onArtifactCreated: (art: ArtifactRecord) => void;
  onOpenBrowser: (url: string, agentId: string) => void;
  requestBrowserScreenshot: (url: string | undefined, label: string, agentId: string) => Promise<ArtifactRecord | null>;
  spawnSubagent?: (role: string, task: string) => Promise<string>;
  isTurbo?: boolean;
}

export class ToolExecutor {
  private fsService: FsService;
  private terminalService: TerminalService;
  private sqlite: SqliteService;
  private locks = new Map<string, FileLockInfo>();
  private onLocksChanged: ((locks: FileLockInfo[]) => void) | null = null;

  constructor(fsService: FsService, terminalService: TerminalService, sqlite: SqliteService) {
    this.fsService = fsService;
    this.terminalService = terminalService;
    this.sqlite = sqlite;
  }

  public setOnLocksChanged(cb: (locks: FileLockInfo[]) => void): void {
    this.onLocksChanged = cb;
  }

  public getLocks(): FileLockInfo[] {
    return Array.from(this.locks.values());
  }

  private lockKey(p: string): string {
    return path.resolve(p).toLowerCase();
  }

  public acquireLock(filePath: string, agentId: string, agentName: string): { ok: boolean; holder?: string } {
    const key = this.lockKey(filePath);
    const existing = this.locks.get(key);
    if (existing && existing.agentId !== agentId) {
      return { ok: false, holder: existing.agentName };
    }
    this.locks.set(key, { filePath, agentId, agentName, acquiredAt: Date.now() });
    this.onLocksChanged?.(this.getLocks());
    return { ok: true };
  }

  public releaseLock(filePath: string, agentId: string): void {
    const key = this.lockKey(filePath);
    const existing = this.locks.get(key);
    if (existing && existing.agentId === agentId) {
      this.locks.delete(key);
      this.onLocksChanged?.(this.getLocks());
    }
  }

  public releaseLocksForAgent(agentId: string): void {
    let changed = false;
    for (const [k, v] of this.locks.entries()) {
      if (v.agentId === agentId) {
        this.locks.delete(k);
        changed = true;
      }
    }
    if (changed) this.onLocksChanged?.(this.getLocks());
  }

  public async execute(
    tool: ToolName,
    args: Record<string, unknown>,
    ctx: ToolExecutionContext
  ): Promise<{ ok: boolean; output: string }> {
    const ws = ctx.workspaceRoot || this.fsService.getWorkspaceRoot();
    if (!ws && tool !== 'open_browser' && tool !== 'capture_screenshot') {
      return { ok: false, output: 'No workspace folder is currently open.' };
    }

    try {
      switch (tool) {
        case 'list_directory': {
          const rel = String(args.path || '.');
          const resolved = resolveInWorkspace(ws, rel, Boolean(ctx.isTurbo));
          if (!fs.existsSync(resolved)) return { ok: false, output: `Directory not found: ${rel}` };
          const entries = fs.readdirSync(resolved, { withFileTypes: true }).slice(0, 200);
          const lines = entries
            .filter((e) => e.name !== 'node_modules' && e.name !== '.git')
            .map((e) => `${e.isDirectory() ? '[DIR]' : '[FILE]'} ${e.name}`);
          return { ok: true, output: lines.join('\n') || '(empty directory)' };
        }

        case 'inspect_project': {
          const tree = this.fsService.getTree(ws);
          const flat: string[] = [];
          const flatten = (nodes: typeof tree, prefix = '') => {
            for (const n of nodes) {
              if (flat.length >= 160) return;
              flat.push(`${prefix}${n.isDirectory ? '📁 ' : '📄 '}${n.relativePath}`);
              if (n.children) flatten(n.children, prefix + '  ');
            }
          };
          flatten(tree);
          let summary = `Workspace: ${ws}\nFiles (${flat.length}):\n${flat.join('\n')}`;
          const pkgPath = path.join(ws, 'package.json');
          if (fs.existsSync(pkgPath)) {
            summary += `\n\npackage.json:\n${fs.readFileSync(pkgPath, 'utf8').slice(0, 2500)}`;
          }
          return { ok: true, output: summary };
        }

        case 'read_file': {
          const target = String(args.path || '');
          const offset = Math.max(0, Number(args.offset || 0));
          const limit = Math.min(48000, Math.max(1000, Number(args.limit || 24000)));
          const resolved = resolveInWorkspace(ws, target, Boolean(ctx.isTurbo));
          const res = await this.fsService.readFile(resolved, Boolean(ctx.isTurbo));
          if (!res.ok) return { ok: false, output: res.error || 'Read failed' };
          if (res.kind === 'image') {
            return { ok: true, output: `[Image file: ${res.name}, ${res.size} bytes. Use Vision model or OCR to inspect.]` };
          }
          const total = res.content.length;
          const end = Math.min(total, offset + limit);
          const chunk = res.content.slice(offset, end);
          const header =
            total > limit || offset > 0
              ? `[File: ${res.name} | Chars ${offset}..${end} of ${total}${end < total ? ` — call read_file with offset=${end} for more` : ''}]\n`
              : '';
          return { ok: true, output: header + chunk };
        }

        case 'write_file': {
          const target = String(args.path || '');
          const content = String(args.content ?? '');
          const resolved = resolveInWorkspace(ws, target, Boolean(ctx.isTurbo));
          const lock = this.acquireLock(resolved, ctx.agentId, ctx.agentName);
          if (!lock.ok) {
            return { ok: false, output: `File is locked by another agent (${lock.holder}): ${target}` };
          }
          try {
            const existed = fs.existsSync(resolved);
            const res = this.fsService.writeFile(resolved, content, Boolean(ctx.isTurbo));
            if (!res.ok) return { ok: false, output: res.error || 'Write failed' };
            const rel = path.relative(ws, resolved).replace(/\\/g, '/');
            const diff: FileDiffRecord = {
              id: `diff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              agentId: ctx.agentId,
              filePath: resolved,
              relativePath: rel,
              action: existed ? 'edit' : 'create',
              beforeContent: res.beforeContent,
              afterContent: content,
              status: 'pending',
              createdAt: Date.now(),
            };
            ctx.onDiffCreated(diff);
            const art: ArtifactRecord = {
              id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              agentId: ctx.agentId,
              workspaceRoot: ws,
              type: 'diff',
              title: `${existed ? 'Modified' : 'Created'} ${rel}`,
              summary: `${content.split('\n').length} lines written by ${ctx.agentName}`,
              content: content.slice(0, 12000),
              filePath: resolved,
              status: 'ready',
              createdAt: Date.now(),
            };
            this.sqlite.upsertArtifact(art);
            ctx.onArtifactCreated(art);
            return { ok: true, output: `Successfully wrote ${rel} (${content.length} chars).` };
          } finally {
            this.releaseLock(resolved, ctx.agentId);
          }
        }

        case 'edit_file': {
          const target = String(args.path || '');
          const oldStr = String(args.target ?? args.old_text ?? '');
          const newStr = String(args.replacement ?? args.new_text ?? '');
          const resolved = resolveInWorkspace(ws, target, Boolean(ctx.isTurbo));
          if (!fs.existsSync(resolved)) return { ok: false, output: `File not found: ${target}` };
          const lock = this.acquireLock(resolved, ctx.agentId, ctx.agentName);
          if (!lock.ok) return { ok: false, output: `File locked by ${lock.holder}: ${target}` };
          try {
            const orig = fs.readFileSync(resolved, 'utf8');
            if (!oldStr || !orig.includes(oldStr)) {
              return { ok: false, output: `Target snippet not found in ${target}. Read the file first and match exact text.` };
            }
            const next = orig.replace(oldStr, newStr);
            fs.writeFileSync(resolved, next, 'utf8');
            const rel = path.relative(ws, resolved).replace(/\\/g, '/');
            const diff: FileDiffRecord = {
              id: `diff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              agentId: ctx.agentId,
              filePath: resolved,
              relativePath: rel,
              action: 'edit',
              beforeContent: orig,
              afterContent: next,
              status: 'pending',
              createdAt: Date.now(),
            };
            ctx.onDiffCreated(diff);
            const art: ArtifactRecord = {
              id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              agentId: ctx.agentId,
              workspaceRoot: ws,
              type: 'diff',
              title: `Edited ${rel}`,
              summary: `Updated snippet in ${rel}`,
              content: `--- BEFORE ---\n${oldStr}\n+++ AFTER +++\n${newStr}`,
              filePath: resolved,
              status: 'ready',
              createdAt: Date.now(),
            };
            this.sqlite.upsertArtifact(art);
            ctx.onArtifactCreated(art);
            return { ok: true, output: `Successfully edited ${rel}.` };
          } finally {
            this.releaseLock(resolved, ctx.agentId);
          }
        }

        case 'delete_file': {
          const target = String(args.path || '');
          const resolved = resolveInWorkspace(ws, target, Boolean(ctx.isTurbo));
          const rel = path.relative(ws, resolved).replace(/\\/g, '/');
          const res = this.fsService.delete(resolved, Boolean(ctx.isTurbo));
          if (!res.ok) return { ok: false, output: res.error || 'Delete failed' };
          ctx.onDiffCreated({
            id: `diff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            agentId: ctx.agentId,
            filePath: resolved,
            relativePath: rel,
            action: 'delete',
            beforeContent: res.beforeContent,
            afterContent: '',
            status: 'pending',
            createdAt: Date.now(),
          });
          return { ok: true, output: `Deleted ${rel}.` };
        }

        case 'search_files': {
          const query = String(args.query || '');
          const matches = this.fsService.search(query, {
            isRegex: Boolean(args.isRegex),
            caseSensitive: Boolean(args.caseSensitive),
          });
          if (matches.length === 0) return { ok: true, output: `No matches found for "${query}".` };
          return {
            ok: true,
            output: matches
              .slice(0, 60)
              .map((m) => `${m.relativePath}:${m.line}: ${m.preview}`)
              .join('\n'),
          };
        }

        case 'execute_terminal': {
          const cmd = String(args.command || '');
          const timeoutMs = ctx.isTurbo ? 120000 : 30000;
          const res = await this.terminalService.executeCommandOnce(cmd, ws, timeoutMs);
          const combined = [
            `Exit code: ${res.code}`,
            res.stdout ? `STDOUT:\n${res.stdout.slice(0, 6000)}` : '',
            res.stderr ? `STDERR:\n${res.stderr.slice(0, 3000)}` : '',
          ]
            .filter(Boolean)
            .join('\n');
          return { ok: res.ok, output: combined };
        }

        case 'run_tests': {
          const customCmd = args.command ? String(args.command) : '';
          let cmd = customCmd;
          if (!cmd) {
            const pkgPath = path.join(ws, 'package.json');
            if (fs.existsSync(pkgPath)) {
              const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { scripts?: Record<string, string> };
              if (pkg.scripts?.test) cmd = 'npm test';
              else if (pkg.scripts?.build) cmd = 'npm run build';
              else cmd = 'node --version';
            } else {
              cmd = 'Get-ChildItem -Name';
            }
          }
          const res = await this.terminalService.executeCommandOnce(cmd, ws, 45000);
          const report = `Command: ${cmd}\nExit code: ${res.code}\n${res.stdout}\n${res.stderr}`.trim();
          const art: ArtifactRecord = {
            id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            agentId: ctx.agentId,
            workspaceRoot: ws,
            type: 'test_result',
            title: `Test Run: ${cmd} (${res.ok ? 'PASS' : 'FAIL'})`,
            summary: `Exit code ${res.code}`,
            content: report.slice(0, 12000),
            status: res.ok ? 'approved' : 'ready',
            createdAt: Date.now(),
          };
          this.sqlite.upsertArtifact(art);
          ctx.onArtifactCreated(art);
          return { ok: res.ok, output: report.slice(0, 8000) };
        }

        case 'open_browser': {
          const url = String(args.url || 'http://127.0.0.1:3099');
          ctx.onOpenBrowser(url, ctx.agentId);
          return { ok: true, output: `Opened ${url} in Integrated Browser.` };
        }

        case 'capture_screenshot': {
          const url = args.url ? String(args.url) : undefined;
          const label = String(args.label || `Agent Screenshot (${ctx.agentName})`);
          const art = await ctx.requestBrowserScreenshot(url, label, ctx.agentId);
          if (!art) {
            return { ok: false, output: 'Could not capture browser screenshot. Ensure the Integrated Browser panel is available.' };
          }
          return { ok: true, output: `Captured screenshot artifact: ${art.title} (${art.filePath})` };
        }

        case 'spawn_subagent': {
          const role = String(args.role || 'Research Subagent');
          const task = String(args.task || '');
          if (!task.trim()) return { ok: false, output: 'Subagent task cannot be empty.' };
          if (!ctx.spawnSubagent) return { ok: false, output: 'Subagent runner unavailable.' };
          const report = await ctx.spawnSubagent(role, task);
          return { ok: true, output: `[Subagent: ${role}]\n${report}` };
        }

        default:
          return { ok: false, output: `Unknown tool: ${tool}` };
      }
    } catch (err) {
      return { ok: false, output: `Tool error: ${(err as Error).message}` };
    }
  }
}
