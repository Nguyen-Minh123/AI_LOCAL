import { ReadFileResult } from '@shared/types';

export type SidebarView =
  | 'explorer'
  | 'search'
  | 'git'
  | 'run'
  | 'extensions'
  | 'agents';

export type CenterTabKind = 'file' | 'browser' | 'artifacts' | 'agent-manager';

export interface EditorTab {
  id: string;
  title: string;
  filePath: string;
  kind: ReadFileResult['kind'];
  language: string;
  content: string;
  originalContent: string;
  dirty: boolean;
  dataUrl?: string;
  mimeType?: string;
  pages?: number | null;
}

export type BottomTab = 'terminal' | 'problems' | 'output' | 'debug' | 'ports' | 'agent-logs';

export function formatTimeShort(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function getAgentStateColor(state: string): string {
  switch (state) {
    case 'working':
    case 'running_tools':
      return '#8AB4F8';
    case 'planning':
    case 'reviewing':
      return '#D29922';
    case 'waiting_approval':
      return '#F59E0B';
    case 'completed':
      return '#3FB950';
    case 'failed':
      return '#F85149';
    case 'paused':
      return '#A78BFA';
    default:
      return '#999999';
  }
}

export function basename(p: string): string {
  if (!p) return '';
  const parts = p.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts[parts.length - 1] || p;
}
