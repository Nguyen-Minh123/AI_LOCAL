import fs from 'fs';
import path from 'path';
import {
  AgentLogEntry,
  AgentRecord,
  AppSettings,
  ArtifactRecord,
  AutomationRecord,
  ProjectRecord,
  ProviderId,
} from '../../../shared/types';
import { DEFAULT_SETTINGS, SQLITE_DB_PATH } from '../../../shared/constants';

interface StatementLike {
  run: (...params: unknown[]) => { changes: number; lastInsertRowid: number | bigint };
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Array<Record<string, unknown>>;
}

interface DatabaseSyncLike {
  exec: (sql: string) => void;
  prepare: (sql: string) => StatementLike;
  close: () => void;
}

// Electron 35 bundles Node 22.16 which includes built-in node:sqlite (DatabaseSync)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (filePath: string) => DatabaseSyncLike;
};

export interface CredentialRow {
  provider: ProviderId;
  encrypted_key: string;
  base_url: string;
  is_plain: number;
  updated_at: number;
}

export class SqliteService {
  private db: DatabaseSyncLike | null = null;
  private dbPath: string;

  constructor(dbPath = SQLITE_DB_PATH) {
    this.dbPath = dbPath;
  }

  public init(): void {
    if (this.db) return;
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS credentials (
        provider TEXT PRIMARY KEY,
        encrypted_key TEXT NOT NULL,
        base_url TEXT DEFAULT '',
        is_plain INTEGER DEFAULT 0,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS agents (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        workspace_root TEXT NOT NULL,
        state TEXT NOT NULL,
        data_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS artifacts (
        id TEXT PRIMARY KEY,
        agent_id TEXT,
        workspace_root TEXT NOT NULL,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        status TEXT NOT NULL,
        data_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS execution_logs (
        id TEXT PRIMARY KEY,
        agent_id TEXT NOT NULL,
        agent_name TEXT NOT NULL,
        level TEXT NOT NULL,
        message TEXT NOT NULL,
        timestamp INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS recent_workspaces (
        path TEXT PRIMARY KEY,
        last_opened INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        root_path TEXT UNIQUE NOT NULL,
        data_json TEXT NOT NULL,
        last_opened_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS automations (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        enabled INTEGER NOT NULL,
        data_json TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
    `);
  }

  private ensure(): DatabaseSyncLike {
    if (!this.db) this.init();
    return this.db!;
  }

  public getSettings(): AppSettings {
    const db = this.ensure();
    const rows = db.prepare('SELECT key, value FROM settings').all();
    const merged: AppSettings = { ...DEFAULT_SETTINGS };
    for (const row of rows) {
      const k = String(row.key) as keyof AppSettings;
      try {
        const parsed = JSON.parse(String(row.value));
        if (k in DEFAULT_SETTINGS) {
          (merged as unknown as Record<string, unknown>)[k] = parsed;
        }
      } catch {
        // Ignore malformed row
      }
    }
    return merged;
  }

  public updateSettings(partial: Partial<AppSettings>): AppSettings {
    const db = this.ensure();
    const stmt = db.prepare(`
      INSERT INTO settings (key, value, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);
    const now = Date.now();
    for (const [k, v] of Object.entries(partial)) {
      if (v === undefined) continue;
      stmt.run(k, JSON.stringify(v), now);
    }
    return this.getSettings();
  }

  public getCredential(provider: ProviderId): CredentialRow | null {
    const db = this.ensure();
    const row = db
      .prepare('SELECT provider, encrypted_key, base_url, is_plain, updated_at FROM credentials WHERE provider = ?')
      .get(provider);
    if (!row) return null;
    return {
      provider: String(row.provider) as ProviderId,
      encrypted_key: String(row.encrypted_key),
      base_url: String(row.base_url ?? ''),
      is_plain: Number(row.is_plain ?? 0),
      updated_at: Number(row.updated_at ?? 0),
    };
  }

  public listCredentials(): CredentialRow[] {
    const db = this.ensure();
    return db
      .prepare('SELECT provider, encrypted_key, base_url, is_plain, updated_at FROM credentials')
      .all()
      .map((row) => ({
        provider: String(row.provider) as ProviderId,
        encrypted_key: String(row.encrypted_key),
        base_url: String(row.base_url ?? ''),
        is_plain: Number(row.is_plain ?? 0),
        updated_at: Number(row.updated_at ?? 0),
      }));
  }

  public saveCredential(provider: ProviderId, encryptedKey: string, baseUrl: string, isPlain: boolean): void {
    const db = this.ensure();
    db.prepare(`
      INSERT INTO credentials (provider, encrypted_key, base_url, is_plain, updated_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(provider) DO UPDATE SET
        encrypted_key = excluded.encrypted_key,
        base_url = excluded.base_url,
        is_plain = excluded.is_plain,
        updated_at = excluded.updated_at
    `).run(provider, encryptedKey, baseUrl, isPlain ? 1 : 0, Date.now());
  }

  public deleteCredential(provider: ProviderId): void {
    const db = this.ensure();
    db.prepare('DELETE FROM credentials WHERE provider = ?').run(provider);
  }

  public upsertAgent(agent: AgentRecord): void {
    const db = this.ensure();
    const sanitized: AgentRecord = {
      ...agent,
      pendingApproval: null,
      state:
        agent.state === 'working' ||
        agent.state === 'planning' ||
        agent.state === 'running_tools' ||
        agent.state === 'waiting_approval'
          ? 'idle'
          : agent.state,
    };
    db.prepare(`
      INSERT INTO agents (id, name, workspace_root, state, data_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        workspace_root = excluded.workspace_root,
        state = excluded.state,
        data_json = excluded.data_json,
        updated_at = excluded.updated_at
    `).run(agent.id, agent.name, agent.workspaceRoot, sanitized.state, JSON.stringify(sanitized), agent.updatedAt);
  }

  public listAgents(): AgentRecord[] {
    const db = this.ensure();
    const rows = db.prepare('SELECT data_json FROM agents ORDER BY updated_at DESC LIMIT 100').all();
    const out: AgentRecord[] = [];
    for (const r of rows) {
      try {
        out.push(JSON.parse(String(r.data_json)) as AgentRecord);
      } catch {
        // skip corrupted row
      }
    }
    return out;
  }

  public deleteAgent(id: string): void {
    const db = this.ensure();
    db.prepare('DELETE FROM agents WHERE id = ?').run(id);
    db.prepare('DELETE FROM execution_logs WHERE agent_id = ?').run(id);
  }

  public upsertArtifact(artifact: ArtifactRecord): void {
    const db = this.ensure();
    db.prepare(`
      INSERT INTO artifacts (id, agent_id, workspace_root, type, title, status, data_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        title = excluded.title,
        data_json = excluded.data_json
    `).run(
      artifact.id,
      artifact.agentId,
      artifact.workspaceRoot,
      artifact.type,
      artifact.title,
      artifact.status,
      JSON.stringify(artifact),
      artifact.createdAt
    );
  }

  public listArtifacts(workspaceRoot?: string): ArtifactRecord[] {
    const db = this.ensure();
    const rows = workspaceRoot
      ? db
          .prepare('SELECT data_json FROM artifacts WHERE workspace_root = ? OR workspace_root = "" ORDER BY created_at DESC LIMIT 200')
          .all(workspaceRoot)
      : db.prepare('SELECT data_json FROM artifacts ORDER BY created_at DESC LIMIT 200').all();
    const out: ArtifactRecord[] = [];
    for (const r of rows) {
      try {
        out.push(JSON.parse(String(r.data_json)) as ArtifactRecord);
      } catch {
        // skip
      }
    }
    return out;
  }

  public getArtifact(id: string): ArtifactRecord | null {
    const db = this.ensure();
    const row = db.prepare('SELECT data_json FROM artifacts WHERE id = ?').get(id);
    if (!row) return null;
    try {
      return JSON.parse(String(row.data_json)) as ArtifactRecord;
    } catch {
      return null;
    }
  }

  public deleteArtifact(id: string): void {
    const db = this.ensure();
    db.prepare('DELETE FROM artifacts WHERE id = ?').run(id);
  }

  public appendLog(entry: AgentLogEntry): void {
    const db = this.ensure();
    db.prepare(`
      INSERT INTO execution_logs (id, agent_id, agent_name, level, message, timestamp)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(entry.id, entry.agentId, entry.agentName, entry.level, entry.message.slice(0, 2000), entry.timestamp);
    // Keep table bounded
    db.prepare(`
      DELETE FROM execution_logs WHERE id NOT IN (
        SELECT id FROM execution_logs ORDER BY timestamp DESC LIMIT 1000
      )
    `).run();
  }

  public listLogs(agentId?: string): AgentLogEntry[] {
    const db = this.ensure();
    const rows = agentId
      ? db
          .prepare('SELECT id, agent_id, agent_name, level, message, timestamp FROM execution_logs WHERE agent_id = ? ORDER BY timestamp DESC LIMIT 300')
          .all(agentId)
      : db
          .prepare('SELECT id, agent_id, agent_name, level, message, timestamp FROM execution_logs ORDER BY timestamp DESC LIMIT 300')
          .all();
    return rows
      .map((r) => ({
        id: String(r.id),
        agentId: String(r.agent_id),
        agentName: String(r.agent_name),
        level: String(r.level) as AgentLogEntry['level'],
        message: String(r.message),
        timestamp: Number(r.timestamp),
      }))
      .reverse();
  }

  public recordRecentWorkspace(wsPath: string): void {
    const db = this.ensure();
    db.prepare(`
      INSERT INTO recent_workspaces (path, last_opened)
      VALUES (?, ?)
      ON CONFLICT(path) DO UPDATE SET last_opened = excluded.last_opened
    `).run(wsPath, Date.now());
  }

  public listRecentWorkspaces(): string[] {
    const db = this.ensure();
    return db
      .prepare('SELECT path FROM recent_workspaces ORDER BY last_opened DESC LIMIT 12')
      .all()
      .map((r) => String(r.path))
      .filter((p) => fs.existsSync(p));
  }

  public upsertProject(project: ProjectRecord): void {
    const db = this.ensure();
    db.prepare(`
      INSERT INTO projects (id, name, root_path, data_json, last_opened_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(root_path) DO UPDATE SET
        name = excluded.name,
        data_json = excluded.data_json,
        last_opened_at = excluded.last_opened_at
    `).run(project.id, project.name, project.rootPath, JSON.stringify(project), project.lastOpenedAt);
  }

  public listProjects(): ProjectRecord[] {
    const db = this.ensure();
    const rows = db.prepare('SELECT data_json FROM projects ORDER BY last_opened_at DESC LIMIT 50').all();
    const out: ProjectRecord[] = [];
    for (const r of rows) {
      try {
        const p = JSON.parse(String(r.data_json)) as ProjectRecord;
        out.push(p);
      } catch {
        // skip
      }
    }
    return out;
  }

  public deleteProject(id: string): void {
    const db = this.ensure();
    db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  }

  public upsertAutomation(record: AutomationRecord): void {
    const db = this.ensure();
    db.prepare(`
      INSERT INTO automations (id, name, enabled, data_json, created_at)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        enabled = excluded.enabled,
        data_json = excluded.data_json
    `).run(record.id, record.name, record.enabled ? 1 : 0, JSON.stringify(record), record.createdAt);
  }

  public listAutomations(): AutomationRecord[] {
    const db = this.ensure();
    const rows = db.prepare('SELECT data_json FROM automations ORDER BY created_at DESC LIMIT 100').all();
    const out: AutomationRecord[] = [];
    for (const r of rows) {
      try {
        out.push(JSON.parse(String(r.data_json)) as AutomationRecord);
      } catch {
        // skip
      }
    }
    return out;
  }

  public getAutomation(id: string): AutomationRecord | null {
    const db = this.ensure();
    const row = db.prepare('SELECT data_json FROM automations WHERE id = ?').get(id);
    if (!row) return null;
    try {
      return JSON.parse(String(row.data_json)) as AutomationRecord;
    } catch {
      return null;
    }
  }

  public deleteAutomation(id: string): void {
    const db = this.ensure();
    db.prepare('DELETE FROM automations WHERE id = ?').run(id);
  }

  public close(): void {
    try {
      this.db?.close();
    } catch {
      // ignore
    }
    this.db = null;
  }
}
