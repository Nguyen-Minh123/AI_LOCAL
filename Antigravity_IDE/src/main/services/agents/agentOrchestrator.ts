import fs from 'fs';
import path from 'path';
import {
  AgentLogEntry,
  AgentMode,
  AgentRecord,
  AgentStep,
  ArtifactRecord,
  ChatAttachment,
  ExecutionPolicy,
  FileDiffRecord,
  PendingApproval,
  ProviderId,
  SubagentSummary,
  ToolCallRecord,
  ToolName,
} from '../../../shared/types';
import { SqliteService } from '../db/sqliteService';
import { ProviderRouter, UnifiedChatMessage } from '../ai/providerRouter';
import { FsService } from '../filesystem/fsService';
import { ToolExecutor } from './toolExecutor';
import { MultiModelCoordinator } from './multiModelCoordinator';

const VALID_TOOLS = new Set<ToolName>([
  'read_file',
  'write_file',
  'edit_file',
  'delete_file',
  'list_directory',
  'search_files',
  'execute_terminal',
  'run_tests',
  'inspect_project',
  'open_browser',
  'capture_screenshot',
  'spawn_subagent',
]);

interface RuntimeControl {
  abort: AbortController;
  paused: boolean;
  resumeResolvers: Array<() => void>;
}

export class AgentOrchestrator {
  private sqlite: SqliteService;
  private providerRouter: ProviderRouter;
  private fsService: FsService;
  private toolExecutor: ToolExecutor;
  private coordinator: MultiModelCoordinator | null = null;

  private agents = new Map<string, AgentRecord>();
  private controls = new Map<string, RuntimeControl>();
  private approvalWaiters = new Map<string, (approved: boolean) => void>();
  private screenshotWaiters = new Map<string, (art: ArtifactRecord | null) => void>();

  private onAgentUpdated: ((agent: AgentRecord) => void) | null = null;
  private onAgentDeleted: ((agentId: string) => void) | null = null;
  private onArtifactCreated: ((art: ArtifactRecord) => void) | null = null;
  private onOpenBrowser: ((url: string, agentId: string) => void) | null = null;
  private onRequestScreenshot: ((payload: { requestId: string; url?: string; label?: string; agentId?: string }) => void) | null = null;

  constructor(
    sqlite: SqliteService,
    providerRouter: ProviderRouter,
    fsService: FsService,
    toolExecutor: ToolExecutor
  ) {
    this.sqlite = sqlite;
    this.providerRouter = providerRouter;
    this.fsService = fsService;
    this.toolExecutor = toolExecutor;

    const loaded = this.sqlite.listAgents();
    const emptySeenByWs = new Set<string>();
    const hasNonEmptyByWs = new Set<string>();
    const normWs = (p: string) => (p || '').replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase();
    for (const ag of loaded) {
      if (ag.messages.length > 0) hasNonEmptyByWs.add(normWs(ag.workspaceRoot));
    }
    for (const ag of loaded) {
      if ((ag.executionPolicy as string) === 'always-proceed') {
        ag.executionPolicy = 'turbo';
      }
      const key = normWs(ag.workspaceRoot);
      const isBlankDefault = ag.messages.length === 0 && (ag.name === 'New Conversation' || !ag.task) && !ag.pinned;
      if (isBlankDefault) {
        if (hasNonEmptyByWs.has(key) || emptySeenByWs.has(key)) {
          this.sqlite.deleteAgent(ag.id);
          continue;
        }
        emptySeenByWs.add(key);
      }
      this.agents.set(ag.id, ag);
    }
  }

  public setCoordinator(coordinator: MultiModelCoordinator): void {
    this.coordinator = coordinator;
  }

  public setListeners(cbs: {
    onAgentUpdated: (agent: AgentRecord) => void;
    onAgentDeleted: (agentId: string) => void;
    onArtifactCreated: (art: ArtifactRecord) => void;
    onOpenBrowser: (url: string, agentId: string) => void;
    onRequestScreenshot: (payload: { requestId: string; url?: string; label?: string; agentId?: string }) => void;
  }): void {
    this.onAgentUpdated = cbs.onAgentUpdated;
    this.onAgentDeleted = cbs.onAgentDeleted;
    this.onArtifactCreated = cbs.onArtifactCreated;
    this.onOpenBrowser = cbs.onOpenBrowser;
    this.onRequestScreenshot = cbs.onRequestScreenshot;
  }

  public listAgents(): AgentRecord[] {
    return Array.from(this.agents.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  public getAgent(id: string): AgentRecord | undefined {
    return this.agents.get(id);
  }

  public createAgent(input: {
    name?: string;
    task?: string;
    provider?: ProviderId;
    model?: string;
    mode?: AgentMode;
    executionPolicy?: ExecutionPolicy;
    workspaceRoot?: string;
  }): AgentRecord {
    const settings = this.sqlite.getSettings();
    const ws = input.workspaceRoot !== undefined ? input.workspaceRoot : this.fsService.getWorkspaceRoot() || settings.lastWorkspace || '';
    const normWs = (p: string) => (p || '').replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase();
    const wantsBlankDefault = !input.task?.trim() && (!input.name || input.name.trim() === 'New Conversation');

    if (wantsBlankDefault) {
      const existingEmpty = Array.from(this.agents.values()).find(
        (a) =>
          normWs(a.workspaceRoot) === normWs(ws) &&
          a.messages.length === 0 &&
          a.state === 'idle' &&
          a.name === 'New Conversation' &&
          !a.task &&
          !a.pinned
      );
      if (existingEmpty) {
        existingEmpty.provider = input.provider || existingEmpty.provider;
        existingEmpty.model = input.model || existingEmpty.model;
        existingEmpty.executionPolicy = input.executionPolicy || existingEmpty.executionPolicy;
        this.persistAndEmit(existingEmpty);
        return existingEmpty;
      }
    }

    const id = `ag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const agent: AgentRecord = {
      id,
      name: input.name?.trim() || 'New Conversation',
      task: input.task?.trim() || '',
      workspaceRoot: ws,
      provider: input.provider || settings.defaultProvider || 'ollama',
      model: input.model || settings.defaultModel || 'auto',
      mode: input.mode || 'agent',
      executionPolicy: input.executionPolicy || settings.executionPolicy || 'request-review',
      state: 'idle',
      steps: [],
      messages: [],
      toolHistory: [],
      diffs: [],
      subagents: [],
      pendingApproval: null,
      pinned: false,
      parentConversationId: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    this.agents.set(id, agent);
    this.persistAndEmit(agent);
    this.log(agent, 'info', `Created conversation "${agent.name}" (${agent.provider}:${agent.model})`);
    return agent;
  }

  public forkConversation(agentId: string, upToMessageIndex?: number): AgentRecord | null {
    const source = this.agents.get(agentId);
    if (!source) return null;
    const msgs =
      upToMessageIndex !== undefined && upToMessageIndex >= 0
        ? source.messages.slice(0, upToMessageIndex + 1)
        : [...source.messages];
    const forked: AgentRecord = {
      ...source,
      id: `ag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${source.name} (Fork)`,
      parentConversationId: source.id,
      state: 'idle',
      messages: msgs.map((m) => ({ ...m })),
      diffs: [],
      pendingApproval: null,
      subagents: [],
      pinned: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    this.agents.set(forked.id, forked);
    this.persistAndEmit(forked);
    return forked;
  }

  public renameConversation(agentId: string, title: string): AgentRecord | null {
    const ag = this.agents.get(agentId);
    if (!ag || !title.trim()) return null;
    ag.name = title.trim().slice(0, 80);
    this.persistAndEmit(ag);
    return ag;
  }

  public togglePinConversation(agentId: string): AgentRecord | null {
    const ag = this.agents.get(agentId);
    if (!ag) return null;
    ag.pinned = !ag.pinned;
    this.persistAndEmit(ag);
    return ag;
  }

  public clearMessages(agentId: string): AgentRecord | null {
    const ag = this.agents.get(agentId);
    if (!ag) return null;
    this.stopAgent(agentId);
    ag.messages = [];
    ag.steps = [];
    ag.subagents = [];
    ag.diffs = [];
    ag.error = undefined;
    ag.state = 'idle';
    this.persistAndEmit(ag);
    return ag;
  }

  public async editAndResend(
    agentId: string,
    messageId: string,
    newContent: string,
    opts?: { provider?: ProviderId; model?: string; executionPolicy?: ExecutionPolicy }
  ): Promise<{ ok: boolean; error?: string }> {
    const ag = this.agents.get(agentId);
    if (!ag) return { ok: false, error: 'Conversation not found.' };
    this.stopAgent(agentId);
    const idx = ag.messages.findIndex((m) => m.id === messageId);
    if (idx === -1) return { ok: false, error: 'Message not found.' };
    const prevAttachments = ag.messages[idx].attachments;
    ag.messages = ag.messages.slice(0, idx);
    ag.steps = [];
    ag.error = undefined;
    this.persistAndEmit(ag);
    return this.sendMessage(agentId, newContent, {
      attachments: prevAttachments,
      provider: opts?.provider || ag.provider,
      model: opts?.model || ag.model,
      executionPolicy: opts?.executionPolicy || ag.executionPolicy,
    });
  }

  public async compactConversation(agentId: string): Promise<{ ok: boolean; summary?: string; error?: string }> {
    const ag = this.agents.get(agentId);
    if (!ag) return { ok: false, error: 'Conversation not found.' };
    if (ag.messages.length <= 3) {
      return { ok: true, summary: 'Conversation is already compact.' };
    }
    this.stopAgent(agentId);
    const older = ag.messages.slice(0, -2).filter((m) => m.role === 'user' || m.role === 'assistant');
    const recent = ag.messages.slice(-2);
    const transcript = older
      .map((m) => `${m.role.toUpperCase()}: ${this.cleanAssistantDisplayContent(m.content, false).slice(0, 1500)}`)
      .join('\n\n')
      .slice(0, 14000);

    let summaryText = '';
    try {
      const modelToUse = ag.model === 'auto' ? 'gemma4:e4b' : ag.model;
      const provToUse = ag.model === 'auto' ? 'ollama' : ag.provider;
      summaryText = await this.providerRouter.chat(
        provToUse,
        modelToUse,
        [
          {
            role: 'system',
            content: 'Summarize the key decisions, files modified, user preferences, and open tasks from this conversation history into concise bullet points (<= 1,200 chars).',
          },
          { role: 'user', content: transcript },
        ],
        () => {}
      );
      summaryText = this.cleanAssistantDisplayContent(summaryText, false);
    } catch {
      summaryText = older
        .slice(-4)
        .map((m) => `- **${m.role}**: ${m.content.slice(0, 240)}`)
        .join('\n');
    }

    ag.messages = [
      {
        id: `msg-compact-${Date.now()}`,
        role: 'assistant',
        content: `**[Compacted Context Summary]**\n${summaryText}`,
        createdAt: Date.now(),
      },
      ...recent,
    ];
    this.persistAndEmit(ag);
    return { ok: true, summary: summaryText };
  }

  public deleteAgent(agentId: string): void {
    this.stopAgent(agentId);
    this.agents.delete(agentId);
    this.sqlite.deleteAgent(agentId);
    this.toolExecutor.releaseLocksForAgent(agentId);
    this.onAgentDeleted?.(agentId);
  }

  public pauseAgent(agentId: string): void {
    const ctrl = this.controls.get(agentId);
    const ag = this.agents.get(agentId);
    if (!ctrl || !ag) return;
    ctrl.paused = true;
    ag.state = 'paused';
    this.persistAndEmit(ag);
  }

  public resumeAgent(agentId: string): void {
    const ctrl = this.controls.get(agentId);
    const ag = this.agents.get(agentId);
    if (!ctrl || !ag) return;
    ctrl.paused = false;
    ag.state = 'working';
    const waiters = ctrl.resumeResolvers.splice(0);
    waiters.forEach((fn) => fn());
    this.persistAndEmit(ag);
  }

  public stopAgent(agentId: string): void {
    const ctrl = this.controls.get(agentId);
    const ag = this.agents.get(agentId);
    if (ctrl) {
      ctrl.abort.abort();
      ctrl.paused = false;
      ctrl.resumeResolvers.splice(0).forEach((fn) => fn());
      this.controls.delete(agentId);
    }
    if (ag?.pendingApproval) {
      const waiter = this.approvalWaiters.get(ag.pendingApproval.id);
      if (waiter) {
        this.approvalWaiters.delete(ag.pendingApproval.id);
        waiter(false);
      }
      ag.pendingApproval = null;
    }
    this.toolExecutor.releaseLocksForAgent(agentId);
    if (ag && ag.state !== 'completed' && ag.state !== 'failed') {
      ag.state = 'idle';
      this.persistAndEmit(ag);
    }
  }

  public resolveApproval(approvalId: string, approved: boolean): void {
    const fn = this.approvalWaiters.get(approvalId);
    if (fn) {
      this.approvalWaiters.delete(approvalId);
      fn(approved);
    }
  }

  public submitScreenshotResult(requestId: string, art: ArtifactRecord | null): void {
    const fn = this.screenshotWaiters.get(requestId);
    if (fn) {
      this.screenshotWaiters.delete(requestId);
      fn(art);
    }
  }

  private async resolveMentionedFiles(content: string, workspaceRoot: string, existing: ChatAttachment[] = []): Promise<ChatAttachment[]> {
    if (!workspaceRoot || !content.includes('@')) return existing;
    const matches = Array.from(content.matchAll(/(?:^|\s)@([^\s,;]+)/g)).map((m) => m[1]);
    if (matches.length === 0) return existing;
    const out = [...existing];
    const seenPaths = new Set(existing.map((a) => (a.path || a.name).toLowerCase()));

    for (const rel of matches.slice(0, 3)) {
      const candidate = path.resolve(workspaceRoot, rel);
      if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) continue;
      if (seenPaths.has(candidate.toLowerCase())) continue;
      seenPaths.add(candidate.toLowerCase());
      try {
        const r = await this.fsService.readFile(candidate, true);
        if (!r.ok) continue;
        if (r.kind === 'image' && r.dataUrl) {
          out.push({
            id: `men-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: r.name,
            path: r.path,
            kind: 'image',
            mimeType: r.mimeType,
            dataUrl: r.dataUrl,
            base64: r.dataUrl.split(',')[1] || '',
          });
        } else {
          out.push({
            id: `men-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: rel,
            path: r.path,
            kind: r.kind === 'doc' ? 'doc' : 'code',
            textContent: r.content.slice(0, 18000),
            pages: r.pages,
            chars: r.content.length,
          });
        }
      } catch {
        // ignore unreadable mention
      }
    }
    return out;
  }

  public async sendMessage(
    agentId: string,
    content: string,
    opts?: {
      attachments?: ChatAttachment[];
      provider?: ProviderId;
      model?: string;
      mode?: AgentMode;
      executionPolicy?: ExecutionPolicy;
      goalMode?: boolean;
    }
  ): Promise<{ ok: boolean; error?: string }> {
    const ag = this.agents.get(agentId);
    if (!ag) return { ok: false, error: 'Agent not found.' };
    if (this.controls.has(agentId)) {
      return { ok: false, error: 'Agent is currently busy. Pause or Stop first.' };
    }

    if (opts?.provider) ag.provider = opts.provider;
    if (opts?.model) ag.model = opts.model;
    if (opts?.executionPolicy) ag.executionPolicy = opts.executionPolicy;
    if (opts?.mode) ag.mode = opts.mode;
    else if (ag.executionPolicy === 'plan-only') ag.mode = 'plan';

    if (this.fsService.getWorkspaceRoot()) {
      ag.workspaceRoot = this.fsService.getWorkspaceRoot();
    }

    const isGoal = Boolean(opts?.goalMode || content.trim().toLowerCase().startsWith('/goal '));
    const cleanPrompt = isGoal ? content.trim().replace(/^\/goal\s+/i, '') : content;

    if (!ag.task && cleanPrompt.trim()) {
      ag.task = cleanPrompt.trim().slice(0, 120);
    }
    if ((ag.name === 'New Conversation' || /^Agent \d+$/.test(ag.name)) && cleanPrompt.trim()) {
      const cleaned = cleanPrompt.trim().replace(/\s+/g, ' ').replace(/^[\/@]\S+\s*/, '');
      const words = cleaned.split(' ').slice(0, 7).join(' ');
      if (words) ag.name = words.length > 48 ? words.slice(0, 48) + '…' : words;
    }

    const enrichedAttachments = await this.resolveMentionedFiles(cleanPrompt, ag.workspaceRoot, opts?.attachments || []);

    ag.error = undefined;
    ag.messages.push({
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      content: cleanPrompt,
      attachments: enrichedAttachments.length > 0 ? enrichedAttachments : undefined,
      createdAt: Date.now(),
    });
    ag.state = ag.mode === 'plan' ? 'planning' : 'working';
    this.persistAndEmit(ag);

    this.runAgentLoop(ag, enrichedAttachments, isGoal).catch((err) => {
      ag.state = 'failed';
      ag.error = (err as Error).message;
      this.persistAndEmit(ag);
      this.log(ag, 'error', `Agent failed: ${(err as Error).message}`);
    });
    return { ok: true };
  }

  private async runAgentLoop(ag: AgentRecord, attachments?: ChatAttachment[], goalMode = false): Promise<void> {
    const ctrl: RuntimeControl = { abort: new AbortController(), paused: false, resumeResolvers: [] };
    this.controls.set(ag.id, ctrl);
    const settings = this.sqlite.getSettings();
    const maxIterations = goalMode ? 20 : Math.max(1, Math.min(20, settings.agentMaxIterations || 12));
    const turnStart = Date.now();
    const turnDiffsBefore = ag.diffs.length;

    try {
      let activeProvider: ProviderId = ag.provider;
      let activeModel: string = ag.model;
      let routedModels: Array<{ model: string; provider: ProviderId; role: string }> = [];
      let specialistBriefing = '';

      const lastUserMsg = [...ag.messages].reverse().find((m) => m.role === 'user');

      if (ag.model === 'auto' && this.coordinator && lastUserMsg) {
        ag.state = 'planning';
        this.persistAndEmit(ag);
        const coordResult = await this.coordinator.runCoordinator({
          prompt: lastUserMsg.content,
          attachments: lastUserMsg.attachments || attachments,
          workspaceRoot: ag.workspaceRoot,
          signal: ctrl.abort.signal,
          onSubagentUpdate: (sub) => {
            const list = ag.subagents ? [...ag.subagents] : [];
            const idx = list.findIndex((s) => s.id === sub.id);
            if (idx === -1) list.push(sub);
            else list[idx] = sub;
            ag.subagents = list;
            this.persistAndEmit(ag);
          },
          onStepsUpdate: (steps) => {
            ag.steps = steps;
            this.persistAndEmit(ag);
          },
          onLog: (msg) => this.log(ag, 'info', msg),
        });
        activeProvider = coordResult.lead.provider;
        activeModel = coordResult.lead.model;
        routedModels = coordResult.routedModels;
        specialistBriefing = coordResult.specialistBriefing;
      }

      const systemPrompt = this.buildSystemPrompt(ag, goalMode);
      const history: UnifiedChatMessage[] = [{ role: 'system', content: systemPrompt }];

      for (const m of ag.messages) {
        if (m.role === 'user' || m.role === 'assistant') {
          let text = m.content;
          if (m.attachments?.length) {
            const docBlocks = m.attachments
              .filter((a) => a.kind !== 'image' && a.textContent)
              .map((a) => `\n[Attached file: ${a.name}]\n\`\`\`\n${a.textContent?.slice(0, 16000)}\n\`\`\``)
              .join('\n');
            text = `${text}${docBlocks}`;
          }
          const imgs = m.attachments
            ?.filter((a) => a.kind === 'image' && a.base64)
            .map((a) => a.base64!);
          history.push({
            role: m.role,
            content: text,
            ...(imgs && imgs.length > 0 ? { images: imgs } : {}),
          });
        } else if (m.role === 'tool') {
          history.push({ role: 'user', content: `[TOOL RESULT]\n${m.content}` });
        }
      }

      if (specialistBriefing) {
        history.push({
          role: 'user',
          content: `[MULTI-MODEL SPECIALIST REPORTS — ALREADY EXECUTED IN PARALLEL]\n${specialistBriefing}\n\nSynthesize these specialist findings accurately with rich Markdown headings/tables (and call write_file / edit_file / execute_terminal / open_browser if the user asked to build or modify files). Do NOT repeat raw XML/JSON tool tags as prose.`,
        });
      }

      for (let iter = 1; iter <= maxIterations; iter++) {
        await this.waitIfPaused(ctrl);
        if (ctrl.abort.signal.aborted) return;

        ag.state = ag.mode === 'plan' && iter === 1 ? 'planning' : 'working';
        const assistantMsgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        ag.messages.push({
          id: assistantMsgId,
          role: 'assistant',
          content: '',
          ...(iter === 1 && routedModels.length > 0 ? { routedModels } : {}),
          createdAt: Date.now(),
        });
        this.persistAndEmit(ag);

        let lastEmit = 0;
        let rawStream = '';
        const fullText = await this.providerRouter.chat(
          activeProvider,
          activeModel,
          history,
          (delta) => {
            rawStream += delta;
            const msgObj = ag.messages.find((x) => x.id === assistantMsgId);
            if (!msgObj) return;
            msgObj.content = this.cleanAssistantDisplayContent(rawStream, true);
            const now = Date.now();
            if (now - lastEmit > 60) {
              lastEmit = now;
              this.emit(ag);
            }
          },
          ctrl.abort.signal
        );

        const msgObj = ag.messages.find((x) => x.id === assistantMsgId);
        if (msgObj) {
          const thinkMatch = fullText.match(/<think>([\s\S]*?)<\/think>/i);
          if (thinkMatch) {
            msgObj.thinking = thinkMatch[1].trim();
          }
          msgObj.content = this.cleanAssistantDisplayContent(fullText, false);
        }
        this.persistAndEmit(ag);

        const parsedSteps = this.extractSteps(fullText);
        if (parsedSteps.length > 0) {
          ag.steps = parsedSteps;
          this.persistAndEmit(ag);
        }

        const planMatch = fullText.match(/<plan>([\s\S]*?)<\/plan>/i);
        if (planMatch) {
          const existingPlan = this.sqlite
            .listArtifacts(ag.workspaceRoot)
            .find((a) => a.agentId === ag.id && a.type === 'plan');
          const planArt: ArtifactRecord = {
            id: existingPlan?.id || `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            agentId: ag.id,
            workspaceRoot: ag.workspaceRoot,
            type: 'plan',
            title: `Implementation Plan: ${ag.name}`,
            summary: `Generated by ${ag.name} (${activeModel})`,
            content: planMatch[1].trim(),
            status: 'ready',
            createdAt: Date.now(),
          };
          this.sqlite.upsertArtifact(planArt);
          this.onArtifactCreated?.(planArt);
        }

        if (ag.mode === 'chat' || ag.mode === 'plan') {
          ag.state = 'completed';
          this.persistAndEmit(ag);
          return;
        }

        const calls = this.extractToolCalls(fullText);
        if (calls.length === 0) {
          ag.turnDurationMs = Date.now() - turnStart;
          ag.steps = ag.steps.map((s) => (s.status === 'in_progress' || s.status === 'pending' ? { ...s, status: 'done' } : s));
          if (ag.diffs.length > turnDiffsBefore) {
            const changedFiles = Array.from(new Set(ag.diffs.slice(turnDiffsBefore).map((d) => d.relativePath)));
            const wtArt: ArtifactRecord = {
              id: `art-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              agentId: ag.id,
              workspaceRoot: ag.workspaceRoot,
              type: 'summary',
              title: `Walkthrough: ${ag.name}`,
              summary: `Updated ${changedFiles.length} file(s): ${changedFiles.join(', ')}`,
              content: (msgObj?.content || fullText).slice(0, 12000),
              status: 'ready',
              createdAt: Date.now(),
            };
            this.sqlite.upsertArtifact(wtArt);
            this.onArtifactCreated?.(wtArt);
          }
          ag.state = 'completed';
          this.persistAndEmit(ag);
          return;
        }

        history.push({ role: 'assistant', content: fullText });
        const toolResultsSummary: string[] = [];

        for (const call of calls) {
          await this.waitIfPaused(ctrl);
          if (ctrl.abort.signal.aborted) return;

          const record: ToolCallRecord = {
            id: `tc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            tool: call.tool,
            args: call.args,
            status: 'pending',
            startedAt: Date.now(),
          };
          ag.toolHistory.push(record);
          if (msgObj) {
            msgObj.toolCalls = [...(msgObj.toolCalls || []), record];
          }

          const rawPolicy = (ag.executionPolicy || settings.executionPolicy || 'request-review') as string;
          const policy: ExecutionPolicy = rawPolicy === 'always-proceed' ? 'turbo' : (rawPolicy as ExecutionPolicy);
          const isTurbo = policy === 'turbo';
          const cmdStr = String(call.args.command || '');
          const isAllowlisted =
            call.tool === 'execute_terminal' &&
            (settings.commandAllowlist || []).some((p) => cmdStr.trim().toLowerCase().startsWith(p.toLowerCase()));
          const isDenylisted =
            call.tool === 'execute_terminal' &&
            (settings.commandDenylist || []).some((p) => cmdStr.toLowerCase().includes(p.toLowerCase()));

          let needsApproval = false;
          if (isTurbo) {
            needsApproval = false;
          } else if (policy === 'auto') {
            needsApproval = call.tool === 'delete_file' || isDenylisted;
          } else {
            needsApproval =
              (call.tool === 'delete_file' && settings.agentRequireApprovalForDelete) ||
              (call.tool === 'execute_terminal' && settings.agentRequireApprovalForTerminal && !isAllowlisted) ||
              ((call.tool === 'write_file' || call.tool === 'edit_file') && settings.agentRequireApprovalForWrite);
          }

          if (needsApproval) {
            ag.state = 'waiting_approval';
            const approval: PendingApproval = {
              id: `apr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              agentId: ag.id,
              tool: call.tool,
              summary: this.summarizeToolCall(call.tool, call.args),
              detail: JSON.stringify(call.args, null, 2).slice(0, 2000),
              args: call.args,
              createdAt: Date.now(),
            };
            ag.pendingApproval = approval;
            this.persistAndEmit(ag);

            const approved = await new Promise<boolean>((resolve) => {
              this.approvalWaiters.set(approval.id, resolve);
            });
            ag.pendingApproval = null;
            if (!approved || ctrl.abort.signal.aborted) {
              record.status = 'rejected';
              record.error = 'Rejected by user';
              record.finishedAt = Date.now();
              toolResultsSummary.push(`Tool ${call.tool} was REJECTED by user.`);
              this.persistAndEmit(ag);
              continue;
            }
          }

          record.status = 'running';
          ag.state = 'running_tools';
          this.persistAndEmit(ag);

          const result = await this.toolExecutor.execute(call.tool, call.args, {
            agentId: ag.id,
            agentName: ag.name,
            workspaceRoot: ag.workspaceRoot,
            isTurbo,
            onDiffCreated: (diff: FileDiffRecord) => {
              ag.diffs.push(diff);
              this.persistAndEmit(ag);
            },
            onArtifactCreated: (art: ArtifactRecord) => {
              this.onArtifactCreated?.(art);
            },
            onOpenBrowser: (url: string, aid: string) => {
              this.onOpenBrowser?.(url, aid);
            },
            requestBrowserScreenshot: async (url, label, aid) => {
              const reqId = `shot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
              return new Promise<ArtifactRecord | null>((resolve) => {
                const timer = setTimeout(() => {
                  this.screenshotWaiters.delete(reqId);
                  resolve(null);
                }, 12000);
                this.screenshotWaiters.set(reqId, (art) => {
                  clearTimeout(timer);
                  resolve(art);
                });
                this.onRequestScreenshot?.({ requestId: reqId, url, label, agentId: aid });
              });
            },
            spawnSubagent: async (role, task) => {
              return this.runChildSubagent(ag, role, task, ctrl.abort.signal);
            },
          });

          record.status = result.ok ? 'completed' : 'failed';
          record.output = result.output;
          record.finishedAt = Date.now();
          toolResultsSummary.push(`Tool: ${call.tool} (${result.ok ? 'OK' : 'ERROR'})\n${result.output.slice(0, 6000)}`);
          this.persistAndEmit(ag);
        }

        const toolMsgText = toolResultsSummary.join('\n\n---\n\n');
        ag.messages.push({
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'tool',
          content: toolMsgText,
          createdAt: Date.now(),
        });
        history.push({ role: 'user', content: `[TOOL RESULTS]\n${toolMsgText}\n\nContinue solving the task using more <tool_call> blocks if needed, or provide your final clean Markdown summary.` });
        ag.state = 'reviewing';
        this.persistAndEmit(ag);
      }

      ag.state = 'completed';
      this.persistAndEmit(ag);
    } catch (err) {
      if (ctrl.abort.signal.aborted) {
        ag.state = 'idle';
      } else {
        ag.state = 'failed';
        ag.error = (err as Error).message;
        this.log(ag, 'error', (err as Error).message);
      }
      this.persistAndEmit(ag);
    } finally {
      this.controls.delete(ag.id);
      this.toolExecutor.releaseLocksForAgent(ag.id);
    }
  }

  private async waitIfPaused(ctrl: RuntimeControl): Promise<void> {
    if (!ctrl.paused) return;
    await new Promise<void>((resolve) => ctrl.resumeResolvers.push(resolve));
  }

  private async runChildSubagent(
    parent: AgentRecord,
    role: string,
    task: string,
    signal: AbortSignal
  ): Promise<string> {
    const sub: SubagentSummary = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role,
      task,
      status: 'running',
      output: '',
      createdAt: Date.now(),
    };
    parent.subagents = [...(parent.subagents || []), sub];
    this.persistAndEmit(parent);

    try {
      const wsContext = parent.workspaceRoot
        ? (await this.toolExecutor.execute('inspect_project', {}, {
            agentId: sub.id,
            agentName: role,
            workspaceRoot: parent.workspaceRoot,
            onDiffCreated: () => {},
            onArtifactCreated: () => {},
            onOpenBrowser: () => {},
            requestBrowserScreenshot: async () => null,
          })).output.slice(0, 4000)
        : '(no workspace open)';

      const useModel = parent.model === 'auto' ? 'qwen2.5-coder:7b' : parent.model;
      const useProv = parent.model === 'auto' ? 'ollama' : parent.provider;
      const reply = await this.providerRouter.chat(
        useProv,
        useModel,
        [
          {
            role: 'system',
            content: `You are a focused read-only subagent with role "${role}" assisting inside MinhPhe studio. Analyze the workspace context and return a concise, actionable report.\n\nProject context:\n${wsContext}`,
          },
          { role: 'user', content: task },
        ],
        () => {},
        signal
      );
      sub.status = 'completed';
      sub.output = reply.trim();
      this.persistAndEmit(parent);
      return sub.output;
    } catch (err) {
      sub.status = 'failed';
      sub.output = (err as Error).message;
      this.persistAndEmit(parent);
      return `Subagent failed: ${(err as Error).message}`;
    }
  }

  private buildSystemPrompt(ag: AgentRecord, goalMode = false): string {
    const settings = this.sqlite.getSettings();
    const activeSkills = (settings.skills || [])
      .filter((s) => s.enabled)
      .map((s) => `- ${s.name}: ${s.prompt}`)
      .join('\n');

    const rulesBlock = settings.customRules?.trim()
      ? `\nUser Rules:\n${settings.customRules.trim()}\n`
      : '';

    const goalBlock = goalMode
      ? `\nGOAL MODE ACTIVE (/goal): Do NOT stop early. Break the task into steps, execute all required file creation/edits, run verification commands or tests via execute_terminal / run_tests, fix any errors discovered, and only conclude once the entire goal is verified.`
      : '';

    const toolInstructions =
      ag.mode === 'agent'
        ? `
You have REAL access to the user's workspace filesystem, terminal, tests, and integrated browser via XML tool calls.
Whenever you need to inspect, create, edit, delete files, run commands, or preview in the browser, output one or more blocks using this EXACT format:

<tool_call>
{"tool":"read_file","args":{"path":"index.html"}}
</tool_call>

Available tools:
- inspect_project: {"args":{}}
- list_directory: {"args":{"path":"."}}
- read_file: {"args":{"path":"relative/path"}}
- write_file: {"args":{"path":"relative/path","content":"full file content"}}
- edit_file: {"args":{"path":"relative/path","target":"exact existing text","replacement":"new text"}}
- delete_file: {"args":{"path":"relative/path"}}
- search_files: {"args":{"query":"searchTerm"}}
- execute_terminal: {"args":{"command":"powershell command"}}
- run_tests: {"args":{"command":"optional test/build command"}}
- open_browser: {"args":{"url":"http://127.0.0.1:3099"}}
- capture_screenshot: {"args":{"url":"http://127.0.0.1:3099","label":"Preview"}}
- spawn_subagent: {"args":{"role":"Code Researcher","task":"Analyze architecture or find bugs"}}

For complex tasks, optionally start with:
<plan>Concise markdown implementation plan</plan>
<steps>[{"title":"Inspect project","status":"in_progress"},{"title":"Create files","status":"pending"}]</steps>

CRITICAL: Do NOT just paste code in chat when asked to create or edit files — actually call write_file / edit_file! Output plain JSON inside <tool_call>...</tool_call> (escape newlines as \\n inside JSON strings). Format your final user-facing explanation cleanly with Markdown headings, bold text, bullet points, or tables.`
        : ag.mode === 'plan'
        ? `You are in PLAN mode. Analyze the request and output a structured implementation plan wrapped in <plan>...</plan> and checklist in <steps>[...]</steps>. Do NOT emit <tool_call> tags.`
        : `You are in CHAT mode inside MinhPhe studio. Answer concisely using clean Markdown. Do NOT emit <tool_call> tags.`;

    return `You are "${ag.name}", an AI software engineering & knowledge agent inside MinhPhe studio.
Active workspace root: ${ag.workspaceRoot || '(none opened yet)'}
Active skills:
${activeSkills || '- Standard software engineering best practices.'}
${rulesBlock}${goalBlock}
${toolInstructions}`;
  }

  public cleanAssistantDisplayContent(rawText: string, streaming = false): string {
    let text = rawText;
    text = text.replace(/<think>[\s\S]*?<\/think>/gi, '');
    text = text.replace(/<plan>[\s\S]*?<\/plan>/gi, '');
    text = text.replace(/<steps>[\s\S]*?<\/steps>/gi, '');
    text = text.replace(/<tool_call>[\s\S]*?<\/tool_call>/gi, '');
    if (streaming) {
      text = text.replace(/<(?:think|plan|steps|tool_call)[\s\S]*$/i, '');
    }
    text = text.replace(/```(?:json)?\s*\{\s*"tool"\s*:\s*"[a-z_]+"[\s\S]*?\}\s*```/gi, '');
    text = text.replace(/\{\s*"tool"\s*:\s*"([a-z_]+)"(?:\s*,\s*"args"\s*:\s*\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\})?\s*\}/gi, (full, toolName) => {
      return VALID_TOOLS.has(toolName as ToolName) ? '' : full;
    });
    text = text.replace(/<\/?(?:think|plan|steps|tool_call)>/gi, '');
    text = text.replace(/\n{3,}/g, '\n\n');
    return text.trim();
  }

  public extractToolCalls(text: string): Array<{ tool: ToolName; args: Record<string, unknown> }> {
    const out: Array<{ tool: ToolName; args: Record<string, unknown> }> = [];
    const seen = new Set<string>();
    const pushCall = (tool: unknown, args: unknown) => {
      if (typeof tool !== 'string' || !VALID_TOOLS.has(tool as ToolName)) return;
      const safeArgs = args && typeof args === 'object' ? (args as Record<string, unknown>) : {};
      const key = `${tool}::${JSON.stringify(safeArgs)}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ tool: tool as ToolName, args: safeArgs });
    };

    const regex = /<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/gi;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      const raw = m[1].trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
      try {
        const parsed = JSON.parse(raw) as { tool?: string; args?: Record<string, unknown> };
        pushCall(parsed.tool, parsed.args);
      } catch {
        // Ignore malformed tool JSON
      }
    }

    if (out.length === 0) {
      const startRe = /\{\s*"tool"\s*:\s*"/g;
      let sm: RegExpExecArray | null;
      while ((sm = startRe.exec(text)) !== null) {
        const startIdx = sm.index;
        let depth = 0;
        let inString = false;
        let escaped = false;
        for (let i = startIdx; i < text.length; i++) {
          const ch = text[i];
          if (escaped) {
            escaped = false;
            continue;
          }
          if (ch === '\\' && inString) {
            escaped = true;
            continue;
          }
          if (ch === '"') {
            inString = !inString;
            continue;
          }
          if (inString) continue;
          if (ch === '{') depth++;
          else if (ch === '}') {
            depth--;
            if (depth === 0) {
              const candidate = text.slice(startIdx, i + 1);
              try {
                const parsed = JSON.parse(candidate) as { tool?: string; args?: Record<string, unknown> };
                pushCall(parsed.tool, parsed.args);
              } catch {
                // ignore
              }
              break;
            }
          }
        }
      }
    }

    return out;
  }

  private extractSteps(text: string): AgentStep[] {
    const m = text.match(/<steps>\s*([\s\S]*?)\s*<\/steps>/i);
    if (!m) return [];
    try {
      const arr = JSON.parse(m[1].trim()) as Array<{ title?: string; status?: string }>;
      if (!Array.isArray(arr)) return [];
      return arr
        .filter((s) => s.title)
        .map((s, idx) => ({
          id: `st-${idx}-${Date.now()}`,
          title: String(s.title),
          status:
            s.status === 'done' || s.status === 'in_progress' || s.status === 'failed'
              ? s.status
              : 'pending',
        }));
    } catch {
      return [];
    }
  }

  private summarizeToolCall(tool: ToolName, args: Record<string, unknown>): string {
    switch (tool) {
      case 'read_file':
      case 'write_file':
      case 'edit_file':
      case 'delete_file':
      case 'list_directory':
        return String(args.path || '.');
      case 'search_files':
        return `"${String(args.query || '')}"`;
      case 'execute_terminal':
      case 'run_tests':
        return String(args.command || 'default');
      case 'open_browser':
      case 'capture_screenshot':
        return String(args.url || 'http://127.0.0.1:3099');
      default:
        return tool;
    }
  }

  private log(ag: AgentRecord, level: AgentLogEntry['level'], message: string): void {
    this.sqlite.appendLog({
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      agentId: ag.id,
      agentName: ag.name,
      level,
      message,
      timestamp: Date.now(),
    });
  }

  private emit(ag: AgentRecord): void {
    ag.updatedAt = Date.now();
    this.onAgentUpdated?.({ ...ag });
  }

  private persistAndEmit(ag: AgentRecord): void {
    ag.updatedAt = Date.now();
    this.sqlite.upsertAgent(ag);
    this.onAgentUpdated?.({ ...ag });
  }
}
