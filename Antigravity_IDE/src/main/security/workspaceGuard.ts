import path from 'path';
import { APP_ROOT } from '../../shared/constants';

const BLOCKED_EXACT_DIRS = [
  'c:\\windows',
  'c:\\program files',
  'c:\\program files (x86)',
  'c:\\programdata',
  `${APP_ROOT}\\Runtime`.toLowerCase(),
  `${APP_ROOT}\\Kho_Du_Lieu_Models`.toLowerCase(),
  `${APP_ROOT}\\System`.toLowerCase(),
];

export function normalizeWinPath(p: string): string {
  return path.resolve(p).replace(/\//g, '\\').replace(/\\+$/, '');
}

export function isBlockedSystemPath(targetPath: string): boolean {
  const norm = normalizeWinPath(targetPath).toLowerCase();
  // Never allow writing directly to C:\ root or system folders
  if (norm === 'c:' || norm === 'c:\\' || norm.startsWith('c:\\')) {
    return true;
  }
  // Protect internal AI engine/models/system folders
  for (const blocked of BLOCKED_EXACT_DIRS) {
    if (norm === blocked || norm.startsWith(blocked + '\\')) {
      return true;
    }
  }
  return false;
}

export function isAllowedWorkspaceRoot(dirPath: string): { ok: boolean; error?: string } {
  if (!dirPath || typeof dirPath !== 'string') {
    return { ok: false, error: 'Invalid workspace path.' };
  }
  const norm = normalizeWinPath(dirPath).toLowerCase();
  // Allow user to OPEN a folder anywhere on D: (except internal protected folders), block C:\ system root
  if (norm === 'c:' || norm === 'c:\\' || norm.startsWith('c:\\windows') || norm.startsWith('c:\\program files')) {
    return { ok: false, error: 'Protected Windows system directory cannot be opened as a workspace.' };
  }
  if (
    norm === `${APP_ROOT}\\Runtime`.toLowerCase() ||
    norm === `${APP_ROOT}\\Kho_Du_Lieu_Models`.toLowerCase() ||
    norm === `${APP_ROOT}\\System`.toLowerCase()
  ) {
    return { ok: false, error: 'Protected MinhPhe studio internal directory.' };
  }
  return { ok: true };
}

const TURBO_PROTECTED_DIRS = [
  'c:\\windows',
  'c:\\program files',
  'c:\\program files (x86)',
  'c:\\programdata',
  `${APP_ROOT}\\Runtime`.toLowerCase(),
  `${APP_ROOT}\\Kho_Du_Lieu_Models`.toLowerCase(),
  `${APP_ROOT}\\System`.toLowerCase(),
];

export function resolveInWorkspace(
  workspaceRoot: string,
  userPath: string,
  allowOutsideWorkspace = false
): string {
  if (!workspaceRoot && !allowOutsideWorkspace) {
    throw new Error('No workspace folder is currently open.');
  }
  if (!userPath || typeof userPath !== 'string') {
    throw new Error('Invalid file path.');
  }
  const normRoot = workspaceRoot ? path.resolve(workspaceRoot) : '';
  const resolved = path.isAbsolute(userPath)
    ? path.resolve(userPath)
    : path.resolve(normRoot || APP_ROOT, userPath);

  const normRes = normalizeWinPath(resolved).toLowerCase();
  if (allowOutsideWorkspace) {
    // Turbo mode permits access outside workspace while still shielding OS & MinhPhe engine folders
    for (const blocked of TURBO_PROTECTED_DIRS) {
      if (normRes === blocked || normRes.startsWith(blocked + '\\')) {
        throw new Error(`Security guard blocked protected system path: ${userPath}`);
      }
    }
    return resolved;
  }

  const rootCmp = normRoot.toLowerCase();
  const resCmp = resolved.toLowerCase();
  if (resCmp !== rootCmp && !resCmp.startsWith(rootCmp + path.sep)) {
    throw new Error(`Security guard blocked path outside workspace: ${userPath}`);
  }
  if (isBlockedSystemPath(resolved) && !resCmp.startsWith(`${APP_ROOT}\\Projects`.toLowerCase())) {
    // Only allow modifying non-blocked files if the user explicitly opened a D: workspace
    for (const blocked of BLOCKED_EXACT_DIRS) {
      if (normRes === blocked || normRes.startsWith(blocked + '\\')) {
        throw new Error(`Security guard blocked protected path: ${userPath}`);
      }
    }
  }
  return resolved;
}

export function assertString(val: unknown, name: string, maxLen = 500_000): string {
  if (typeof val !== 'string') throw new Error(`Invalid parameter "${name}": expected string`);
  if (val.length > maxLen) throw new Error(`Parameter "${name}" exceeds max length (${maxLen})`);
  return val;
}
