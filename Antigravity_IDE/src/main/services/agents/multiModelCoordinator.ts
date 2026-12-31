import fs from 'fs';
import path from 'path';
import {
  AgentStep,
  ChatAttachment,
  FileNode,
  ProviderId,
  SubagentSummary,
} from '../../../shared/types';
import { CredentialStore } from '../../security/credentialStore';
import { ProviderRouter } from '../ai/providerRouter';
import { FsService } from '../filesystem/fsService';

export interface SpecialistModel {
  provider: ProviderId;
  model: string;
  label: string;
}

export interface SpecialistMap {
  fastDispatcher: SpecialistModel;
  visionSpecialist: SpecialistModel;
  gameSpecialist: SpecialistModel;
  webAppSpecialist: SpecialistModel;
  reasoningArchitect: SpecialistModel;
  docAnalyst: SpecialistModel;
  generalCoder: SpecialistModel;
}

export interface SpecialistSubTask {
  role: string;
  task: string;
  specialist: SpecialistModel;
  images?: string[];
  contextText?: string;
}

export interface RoutingDecision {
  mode: 'single' | 'parallel-analysis' | 'parallel-build';
  lead: SpecialistModel;
  subTasks: SpecialistSubTask[];
  reason: string;
}

export interface MultiModelExecutionResult {
  mode: RoutingDecision['mode'];
  lead: SpecialistModel;
  routedModels: Array<{ model: string; provider: ProviderId; role: string }>;
  specialistBriefing: string;
  directSynthesis?: string;
  steps: AgentStep[];
}

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp']);
const DOC_EXTS = new Set(['.pdf', '.docx', '.pptx', '.xlsx', '.xlsm', '.odt', '.ods', '.odp', '.md', '.txt', '.csv']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.py', '.cs', '.cpp', '.c', '.h', '.html', '.css', '.json', '.sql', '.go', '.rs', '.java']);

function flattenNodes(nodes: FileNode[], out: FileNode[] = [], max = 60): FileNode[] {
  for (const n of nodes) {
    if (out.length >= max) break;
    if (!n.isDirectory) out.push(n);
    if (n.children) flattenNodes(n.children, out, max);
  }
  return out;
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, idx: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  const count = Math.max(1, Math.min(limit, items.length));
  const runners = Array.from({ length: count }, async () => {
    while (true) {
      const i = nextIdx++;
      if (i >= items.length) break;
      results[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return results;
}

export class MultiModelCoordinator {
  private providerRouter: ProviderRouter;
  private creds: CredentialStore;
  private fsService: FsService;

  constructor(providerRouter: ProviderRouter, creds: CredentialStore, fsService: FsService) {
    this.providerRouter = providerRouter;
    this.creds = creds;
    this.fsService = fsService;
  }

  public async resolveAvailableSpecialists(): Promise<SpecialistMap> {
    const installedTags = await this.providerRouter.getOllamaInstalledTags();
    const localSet = new Set(installedTags.map((t) => t.name));
    const credStatuses = this.creds.listStatuses();
    const hasCloud = (p: ProviderId) => credStatuses.some((c) => c.provider === p && c.hasKey);

    const pickLocal = (preferred: string[], fallback: SpecialistModel): SpecialistModel => {
      for (const id of preferred) {
        if (localSet.has(id)) {
          return { provider: 'ollama', model: id, label: id };
        }
      }
      return fallback;
    };

    const anyLocal = installedTags.find((t) => !t.name.includes('embed'))?.name;
    const baseFallback: SpecialistModel = anyLocal
      ? { provider: 'ollama', model: anyLocal, label: anyLocal }
      : hasCloud('gemini')
      ? { provider: 'gemini', model: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' }
      : hasCloud('openai')
      ? { provider: 'openai', model: 'gpt-4o', label: 'GPT-4o' }
      : hasCloud('anthropic')
      ? { provider: 'anthropic', model: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4' }
      : { provider: 'ollama', model: 'qwen2.5-coder:7b', label: 'qwen2.5-coder:7b' };

    const generalCoder = pickLocal(['qwen2.5-coder:7b', 'coder-web-app:7b', 'gemma4:e4b'], baseFallback);
    const fastDispatcher = pickLocal(['qwen2.5-coder:1.5b', 'qwen2.5-coder:7b'], generalCoder);
    const visionSpecialist = localSet.has('qwen3.5:4b')
      ? { provider: 'ollama' as ProviderId, model: 'qwen3.5:4b', label: 'Qwen 3.5 Vision' }
      : hasCloud('gemini')
      ? { provider: 'gemini' as ProviderId, model: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' }
      : hasCloud('openai')
      ? { provider: 'openai' as ProviderId, model: 'gpt-4o', label: 'GPT-4o' }
      : generalCoder;

    const gameSpecialist = pickLocal(['coder-game-2d3d:7b', 'qwen2.5-coder:7b'], generalCoder);
    const webAppSpecialist = pickLocal(['coder-web-app:7b', 'qwen2.5-coder:7b'], generalCoder);
    const reasoningArchitect = pickLocal(['deepseek-r1:8b', 'qwen2.5-coder:14b', 'qwen2.5-coder:7b'], generalCoder);
    const docAnalyst = pickLocal(['gemma4:e4b', 'qwen3.5:4b', 'qwen2.5-coder:7b'], generalCoder);

    return {
      fastDispatcher,
      visionSpecialist,
      gameSpecialist,
      webAppSpecialist,
      reasoningArchitect,
      docAnalyst,
      generalCoder,
    };
  }

  public async planRouting(
    prompt: string,
    attachments: ChatAttachment[] | undefined,
    workspaceRoot: string,
    specialistsOverride?: SpecialistMap
  ): Promise<RoutingDecision> {
    const sp = specialistsOverride || (await this.resolveAvailableSpecialists());
    const pLow = prompt.toLowerCase();
    const attachedImages = (attachments || []).filter((a) => a.kind === 'image' && a.base64);
    const attachedDocs = (attachments || []).filter((a) => a.kind !== 'image' && a.textContent);

    const hasWorkspace = Boolean(workspaceRoot && fs.existsSync(workspaceRoot));
    const flatFiles = hasWorkspace ? flattenNodes(this.fsService.getTree(workspaceRoot), [], 50) : [];
    const wsImages = flatFiles.filter((f) => IMAGE_EXTS.has(f.ext.toLowerCase()));
    const wsDocs = flatFiles.filter((f) => DOC_EXTS.has(f.ext.toLowerCase()));
    const wsCode = flatFiles.filter((f) => CODE_EXTS.has(f.ext.toLowerCase()));

    const asksFolderAnalysis =
      /(đọc|phân tích|tóm tắt|trích xuất|chiết xuất|có gì|nội dung|thư mục|tài liệu|read|analyz|summariz|extract|inspect|what.*in.*folder)/i.test(
        pLow
      );
    const asksBuildComplex =
      /(xây dựng|tạo|viết|làm|thiết kế|phát triển|build|create|develop|implement|design|refactor)/i.test(pLow) &&
      (prompt.length > 120 ||
        /(full[- ]?stack|backend|frontend|database|api|ui|game|3d|2d|nhiều|hệ thống|dự án|architecture|kiến trúc|test|kiểm thử)/i.test(
          pLow
        ));

    const isGame = /(game|unity|godot|three\.?js|webgl|canvas|flappy|rpg|2d|3d|shader|physics|sprite)/i.test(pLow);
    const isWeb = /(web|react|next\.?js|vue|tailwind|html|css|dashboard|landing|app|mobile|flutter|node\.?js|express|api)/i.test(
      pLow
    );
    const isReasoning = /(thuật toán|algorithm|debug|lỗi khó|tại sao|so sánh|chứng minh|toán|math|kiến trúc|architecture|plan|kế hoạch)/i.test(
      pLow
    );
    const isDoc = /(pdf|word|docx|excel|xlsx|pptx|slide|báo cáo|tài liệu|dịch|translate|viết lại|summary|tóm tắt)/i.test(pLow);

    // CASE 1: Multi-modal / Multi-file folder analysis & extraction (parallel Vision + Doc + Code)
    if (
      (asksFolderAnalysis && (wsImages.length > 0 || wsDocs.length > 0 || wsCode.length >= 2)) ||
      (attachedImages.length > 0 && attachedDocs.length > 0)
    ) {
      const subTasks: SpecialistSubTask[] = [];

      // Collect images to inspect with Vision specialist
      if (attachedImages.length > 0) {
        subTasks.push({
          role: 'Vision Analyst',
          task: `Analyze all ${attachedImages.length} attached image(s) carefully. Transcribe key text/UI/errors/tables accurately and relate them to the user request: "${prompt}"`,
          specialist: sp.visionSpecialist,
          images: attachedImages.slice(0, 4).map((i) => i.base64!),
        });
      } else if (wsImages.length > 0 && asksFolderAnalysis) {
        const imgs = wsImages.slice(0, 3);
        const imgB64List: string[] = [];
        const imgNames: string[] = [];
        for (const f of imgs) {
          try {
            const stat = fs.statSync(f.path);
            if (stat.size <= 5 * 1024 * 1024) {
              imgB64List.push(fs.readFileSync(f.path).toString('base64'));
              imgNames.push(f.relativePath);
            }
          } catch {
            // skip unreadable image
          }
        }
        if (imgB64List.length > 0) {
          subTasks.push({
            role: `Vision OCR (${imgNames.join(', ')})`,
            task: `Inspect these ${imgB64List.length} image file(s) from the project folder (${imgNames.join(', ')}). Extract all important text, metadata, labels, or UI details for the user request: "${prompt}"`,
            specialist: sp.visionSpecialist,
            images: imgB64List,
          });
        }
      }

      // PER-FILE MAP-REDUCE: create one focused specialist sub-task per document (never concatenate huge docs into 1 prompt!)
      const docSpecialists = [sp.docAnalyst, sp.generalCoder, sp.webAppSpecialist];
      if (attachedDocs.length > 0) {
        attachedDocs.slice(0, 6).forEach((d, idx) => {
          const text = (d.textContent || '').slice(0, 11000);
          if (attachedDocs.length === 1 && text.length > 18000) {
            // Split 1 massive document into 2 parallel chunks
            const half = Math.ceil(text.length / 2);
            subTasks.push({
              role: `Doc Part 1 (${d.name})`,
              task: `Extract all key facts, headings, numbers, and tables from Part 1 of "${d.name}" for: "${prompt}". Be concise (<= 1,500 chars).`,
              specialist: sp.docAnalyst,
              contextText: text.slice(0, half),
            });
            subTasks.push({
              role: `Doc Part 2 (${d.name})`,
              task: `Extract all key facts, headings, numbers, and tables from Part 2 of "${d.name}" for: "${prompt}". Be concise (<= 1,500 chars).`,
              specialist: sp.generalCoder,
              contextText: text.slice(half),
            });
          } else {
            subTasks.push({
              role: `Doc: ${d.name}`,
              task: `Summarize and extract key facts, tables, dates, IDs, and insights from "${d.name}" for: "${prompt}". Keep digest under 1,500 characters.`,
              specialist: docSpecialists[idx % docSpecialists.length],
              contextText: text,
            });
          }
        });
      } else if (wsDocs.length > 0 && asksFolderAnalysis) {
        const targetDocs = wsDocs.slice(0, 8);
        const docReads = await Promise.all(
          targetDocs.map(async (f) => {
            try {
              const r = await this.fsService.readFile(f.path, true);
              return { file: f, res: r };
            } catch (err) {
              return { file: f, res: { ok: false, content: '', pages: null, error: (err as Error).message } };
            }
          })
        );
        docReads.forEach(({ file: f, res: r }, idx) => {
          if (r.ok && r.content) {
            const text = r.content.slice(0, 11000);
            subTasks.push({
              role: `Doc: ${f.name}`,
              task: `Analyze "${f.relativePath}"${r.pages ? ` (${r.pages} pages/sheets)` : ''}. Extract all key facts, structure, columns, totals, names, dates, and main points for: "${prompt}". Return a concise structured digest (<= 1,500 chars).`,
              specialist: docSpecialists[idx % docSpecialists.length],
              contextText: text,
            });
          }
        });
      }

      // Codebase analyst if source code files exist
      if (wsCode.length >= 2 && asksFolderAnalysis) {
        const sampleCode = wsCode.slice(0, 5);
        const codeReads = await Promise.all(
          sampleCode.map(async (f) => {
            try {
              const r = await this.fsService.readFile(f.path, true);
              return r.ok ? `### ${f.relativePath}\n\`\`\`\n${r.content.slice(0, 3500)}\n\`\`\`` : '';
            } catch {
              return '';
            }
          })
        );
        const fileListStr = flatFiles.map((f) => `- ${f.relativePath}`).join('\n');
        subTasks.push({
          role: `Code Analyst (${sampleCode.length} file(s))`,
          task: `Inspect the project structure and source code below to explain architecture, dependencies, and key modules for: "${prompt}"`,
          specialist: sp.generalCoder,
          contextText: `All files (${flatFiles.length}):\n${fileListStr}\n\n${codeReads.filter(Boolean).join('\n\n')}`.slice(0, 20000),
        });
      }

      if (subTasks.length >= 2) {
        return {
          mode: 'parallel-analysis',
          lead: sp.docAnalyst,
          subTasks,
          reason: `Parallel multi-modal analysis (${subTasks.map((t) => t.specialist.model).join(' + ')})`,
        };
      }
      if (subTasks.length === 1) {
        return {
          mode: 'parallel-analysis',
          lead: subTasks[0].specialist,
          subTasks,
          reason: `Specialist file extraction (${subTasks[0].specialist.model})`,
        };
      }
    }

    // CASE 2: Complex Multi-Part Engineering / Creation Request
    if (asksBuildComplex) {
      const lead = isGame ? sp.gameSpecialist : isWeb ? sp.webAppSpecialist : sp.generalCoder;
      const subTasks: SpecialistSubTask[] = [
        {
          role: 'Architecture & Plan',
          task: `Design the clean file layout, core data structures, edge cases, and step-by-step plan for this request (be concise, bullet points only, no filler):\n\n${prompt}`,
          specialist: sp.reasoningArchitect,
        },
        {
          role: isGame ? 'Gameplay & Physics Spec' : 'UI & Module Spec',
          task: isGame
            ? `Outline the core game loop, delta-time physics, controls, collisions, and rendering details (concise bullets) for:\n\n${prompt}`
            : `Outline the key components, state management, styling tokens, and user interactions (concise bullets) for:\n\n${prompt}`,
          specialist: isGame ? sp.gameSpecialist : sp.webAppSpecialist,
        },
      ];
      return {
        mode: 'parallel-build',
        lead,
        subTasks,
        reason: `Parallel architecture + implementation (${sp.reasoningArchitect.model} + ${lead.model})`,
      };
    }

    // CASE 3: Focused Single-Domain Routing
    if (attachedImages.length > 0) {
      return {
        mode: 'single',
        lead: sp.visionSpecialist,
        subTasks: [],
        reason: `Vision request routed to ${sp.visionSpecialist.model}`,
      };
    }
    if (isGame) {
      return {
        mode: 'single',
        lead: sp.gameSpecialist,
        subTasks: [],
        reason: `Game dev task routed to ${sp.gameSpecialist.model}`,
      };
    }
    if (isWeb) {
      return {
        mode: 'single',
        lead: sp.webAppSpecialist,
        subTasks: [],
        reason: `Web/App task routed to ${sp.webAppSpecialist.model}`,
      };
    }
    if (isReasoning) {
      return {
        mode: 'single',
        lead: sp.reasoningArchitect,
        subTasks: [],
        reason: `Reasoning task routed to ${sp.reasoningArchitect.model}`,
      };
    }
    if (isDoc) {
      return {
        mode: 'single',
        lead: sp.docAnalyst,
        subTasks: [],
        reason: `Document task routed to ${sp.docAnalyst.model}`,
      };
    }
    if (prompt.length < 70 && !asksFolderAnalysis && flatFiles.length === 0) {
      return {
        mode: 'single',
        lead: sp.fastDispatcher,
        subTasks: [],
        reason: `Quick request routed to ${sp.fastDispatcher.model}`,
      };
    }
    return {
      mode: 'single',
      lead: sp.generalCoder,
      subTasks: [],
      reason: `General task routed to ${sp.generalCoder.model}`,
    };
  }

  public async runCoordinator(params: {
    prompt: string;
    attachments?: ChatAttachment[];
    workspaceRoot: string;
    signal: AbortSignal;
    onSubagentUpdate: (sub: SubagentSummary) => void;
    onStepsUpdate: (steps: AgentStep[]) => void;
    onLog: (msg: string) => void;
  }): Promise<MultiModelExecutionResult> {
    const decision = await this.planRouting(params.prompt, params.attachments, params.workspaceRoot);
    params.onLog(`[Auto] ${decision.reason}`);

    if (decision.mode === 'single' || decision.subTasks.length === 0) {
      return {
        mode: 'single',
        lead: decision.lead,
        routedModels: [{ model: decision.lead.model, provider: decision.lead.provider, role: 'Lead' }],
        specialistBriefing: '',
        steps: [],
      };
    }

    const initialSteps: AgentStep[] = [
      ...decision.subTasks.map((st, idx) => ({
        id: `auto-st-${idx}-${Date.now()}`,
        title: `${st.role} (${st.specialist.model})`,
        status: 'in_progress' as const,
      })),
      {
        id: `auto-synth-${Date.now()}`,
        title:
          decision.mode === 'parallel-analysis'
            ? `Synthesize combined report (${decision.lead.model})`
            : `Build & verify solution (${decision.lead.model})`,
        status: 'pending' as const,
      },
    ];
    params.onStepsUpdate(initialSteps);

    const hasCloud = decision.subTasks.every((t) => t.specialist.provider !== 'ollama');
    const concurrency = hasCloud ? decision.subTasks.length : 2;

    const workerOutputs = await runWithConcurrency(decision.subTasks, concurrency, async (st, idx) => {
      const started = Date.now();
      const sub: SubagentSummary = {
        id: `msub-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        role: st.role,
        task: st.task,
        model: st.specialist.model,
        provider: st.specialist.provider,
        status: 'running',
        output: '',
        createdAt: started,
      };
      params.onSubagentUpdate({ ...sub });

      try {
        const userContent = st.contextText ? `${st.task}\n\n${st.contextText}` : st.task;
        const reply = await this.providerRouter.chat(
          st.specialist.provider,
          st.specialist.model,
          [
            {
              role: 'system',
              content: `You are specialist worker "${st.role}" running inside MinhPhe studio Auto Multi-Model Orchestrator. Be accurate, structured, and concise. Do NOT emit <tool_call>, <plan>, or <steps> XML tags.`,
            },
            {
              role: 'user',
              content: userContent,
              ...(st.images && st.images.length > 0 ? { images: st.images } : {}),
            },
          ],
          () => {},
          params.signal
        );
        sub.status = 'completed';
        sub.durationMs = Date.now() - started;
        // Safe <think> strip so vision/reasoning models never emit empty strings if tags are unclosed
        const stripped = reply.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<\/?think>/gi, '').trim();
        const fallback = reply.replace(/<\/?think>/gi, '').trim();
        sub.output = stripped || fallback;
        params.onSubagentUpdate({ ...sub });
        initialSteps[idx] = { ...initialSteps[idx], status: 'done' };
        params.onStepsUpdate([...initialSteps]);
        return { role: st.role, model: st.specialist.model, provider: st.specialist.provider, output: sub.output };
      } catch (err) {
        sub.status = 'failed';
        sub.durationMs = Date.now() - started;
        sub.output = (err as Error).message;
        params.onSubagentUpdate({ ...sub });
        initialSteps[idx] = { ...initialSteps[idx], status: 'failed' };
        params.onStepsUpdate([...initialSteps]);
        return {
          role: st.role,
          model: st.specialist.model,
          provider: st.specialist.provider,
          output: `[Worker failed: ${(err as Error).message}]`,
        };
      }
    });

    const routedModels = [
      ...workerOutputs.map((w) => ({ model: w.model, provider: w.provider, role: w.role })),
      { model: decision.lead.model, provider: decision.lead.provider, role: decision.mode === 'parallel-analysis' ? 'Synthesizer' : 'Lead Builder' },
    ];

    const briefing = workerOutputs
      .map((w) => `### Specialist: ${w.role} (${w.model})\n${w.output.slice(0, 6000)}`)
      .join('\n\n---\n\n');

    initialSteps[initialSteps.length - 1] = {
      ...initialSteps[initialSteps.length - 1],
      status: 'in_progress',
    };
    params.onStepsUpdate([...initialSteps]);

    return {
      mode: decision.mode,
      lead: decision.lead,
      routedModels,
      specialistBriefing: briefing,
      steps: initialSteps,
    };
  }
}
