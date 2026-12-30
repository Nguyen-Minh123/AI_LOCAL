import { AutomationRecord } from '../../../shared/types';
import { SqliteService } from '../db/sqliteService';
import { AgentOrchestrator } from '../agents/agentOrchestrator';

export class AutomationService {
  private sqlite: SqliteService;
  private orchestrator: AgentOrchestrator;
  private timer: NodeJS.Timeout | null = null;
  private onUpdatedCb: ((record: AutomationRecord) => void) | null = null;

  constructor(sqlite: SqliteService, orchestrator: AgentOrchestrator) {
    this.sqlite = sqlite;
    this.orchestrator = orchestrator;
  }

  public setOnUpdated(cb: (record: AutomationRecord) => void): void {
    this.onUpdatedCb = cb;
  }

  public start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.tick().catch(() => {});
    }, 30_000);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public list(): AutomationRecord[] {
    return this.sqlite.listAutomations();
  }

  public upsert(input: Partial<AutomationRecord> & { name: string; prompt: string }): AutomationRecord {
    const settings = this.sqlite.getSettings();
    const existing = input.id ? this.sqlite.getAutomation(input.id) : null;
    const record: AutomationRecord = {
      id: existing?.id || input.id || `auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim(),
      prompt: input.prompt.trim(),
      projectPath: input.projectPath ?? existing?.projectPath ?? settings.lastWorkspace ?? '',
      provider: input.provider ?? existing?.provider ?? settings.defaultProvider,
      model: input.model ?? existing?.model ?? settings.defaultModel,
      intervalMinutes: Math.max(1, Number(input.intervalMinutes ?? existing?.intervalMinutes ?? 60)),
      enabled: input.enabled ?? existing?.enabled ?? false,
      reuseConversation: input.reuseConversation ?? existing?.reuseConversation ?? true,
      lastRunAt: existing?.lastRunAt ?? input.lastRunAt,
      lastConversationId: existing?.lastConversationId ?? input.lastConversationId,
      createdAt: existing?.createdAt ?? Date.now(),
    };
    this.sqlite.upsertAutomation(record);
    this.onUpdatedCb?.(record);
    return record;
  }

  public toggle(id: string, enabled: boolean): AutomationRecord | null {
    const existing = this.sqlite.getAutomation(id);
    if (!existing) return null;
    const updated: AutomationRecord = { ...existing, enabled };
    this.sqlite.upsertAutomation(updated);
    this.onUpdatedCb?.(updated);
    return updated;
  }

  public delete(id: string): void {
    this.sqlite.deleteAutomation(id);
  }

  public async runNow(id: string): Promise<{ ok: boolean; conversationId?: string; error?: string }> {
    const rec = this.sqlite.getAutomation(id);
    if (!rec) return { ok: false, error: 'Automation not found.' };

    let targetId = rec.reuseConversation ? rec.lastConversationId : undefined;
    let conv = targetId ? this.orchestrator.getAgent(targetId) : undefined;
    if (!conv) {
      conv = this.orchestrator.createAgent({
        name: `⏱ ${rec.name}`,
        task: rec.prompt.slice(0, 120),
        provider: rec.provider,
        model: rec.model,
        mode: 'agent',
        workspaceRoot: rec.projectPath || undefined,
      });
    }

    const updated: AutomationRecord = {
      ...rec,
      lastRunAt: Date.now(),
      lastConversationId: conv.id,
    };
    this.sqlite.upsertAutomation(updated);
    this.onUpdatedCb?.(updated);

    const res = await this.orchestrator.sendMessage(conv.id, rec.prompt, {
      provider: rec.provider,
      model: rec.model,
      mode: 'agent',
    });
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true, conversationId: conv.id };
  }

  private async tick(): Promise<void> {
    const now = Date.now();
    const list = this.sqlite.listAutomations();
    for (const rec of list) {
      if (!rec.enabled) continue;
      const last = rec.lastRunAt || 0;
      const intervalMs = Math.max(1, rec.intervalMinutes) * 60_000;
      if (now - last >= intervalMs) {
        await this.runNow(rec.id).catch(() => {});
      }
    }
  }
}
