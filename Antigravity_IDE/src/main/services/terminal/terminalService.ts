import { spawn, ChildProcessWithoutNullStreams, execFile } from 'child_process';
import fs from 'fs';
import path from 'path';
import { PortInfo } from '../../../shared/types';
import { APP_ROOT } from '../../../shared/constants';

interface TerminalSession {
  id: string;
  shell: 'powershell' | 'cmd';
  cwd: string;
  proc: ChildProcessWithoutNullStreams;
}

export class TerminalService {
  private sessions = new Map<string, TerminalSession>();
  private onDataCb: ((payload: { sessionId: string; data: string }) => void) | null = null;
  private onExitCb: ((payload: { sessionId: string; code: number | null }) => void) | null = null;

  public setListeners(
    onData: (payload: { sessionId: string; data: string }) => void,
    onExit: (payload: { sessionId: string; code: number | null }) => void
  ): void {
    this.onDataCb = onData;
    this.onExitCb = onExit;
  }

  public createSession(opts?: { shell?: 'powershell' | 'cmd'; cwd?: string }): {
    sessionId: string;
    shell: string;
    cwd: string;
  } {
    const shell = opts?.shell || 'powershell';
    const cwd = opts?.cwd && fs.existsSync(opts.cwd) ? opts.cwd : path.join(APP_ROOT, 'Projects');
    const sessionId = `term-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      OLLAMA_MODELS: path.join(APP_ROOT, 'Kho_Du_Lieu_Models'),
      OLLAMA_HOST: '127.0.0.1:11434',
      TEMP: path.join(APP_ROOT, 'System', 'Temp'),
      TMP: path.join(APP_ROOT, 'System', 'Temp'),
    };

    const proc =
      shell === 'cmd'
        ? spawn('cmd.exe', ['/Q'], { cwd, env, windowsHide: true })
        : spawn(
            'powershell.exe',
            [
              '-NoLogo',
              '-NoExit',
              '-Command',
              '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; [Console]::InputEncoding = [System.Text.Encoding]::UTF8',
            ],
            { cwd, env, windowsHide: true }
          );

    const session: TerminalSession = { id: sessionId, shell, cwd, proc };
    this.sessions.set(sessionId, session);

    proc.stdout.setEncoding('utf8');
    proc.stderr.setEncoding('utf8');

    proc.stdout.on('data', (chunk: string) => {
      this.onDataCb?.({ sessionId, data: chunk });
    });
    proc.stderr.on('data', (chunk: string) => {
      this.onDataCb?.({ sessionId, data: chunk });
    });
    proc.on('exit', (code) => {
      this.sessions.delete(sessionId);
      this.onExitCb?.({ sessionId, code });
    });
    proc.on('error', (err) => {
      this.onDataCb?.({ sessionId, data: `\r\n[Terminal error: ${err.message}]\r\n` });
    });

    return { sessionId, shell, cwd };
  }

  public writeSession(sessionId: string, data: string): void {
    const s = this.sessions.get(sessionId);
    if (!s || s.proc.killed) return;
    try {
      s.proc.stdin.write(data);
    } catch {
      // ignore closed pipe
    }
  }

  public killSession(sessionId: string): void {
    const s = this.sessions.get(sessionId);
    if (!s) return;
    try {
      spawn('taskkill.exe', ['/PID', String(s.proc.pid), '/T', '/F'], { windowsHide: true });
    } catch {
      try {
        s.proc.kill();
      } catch {
        // ignore
      }
    }
    this.sessions.delete(sessionId);
  }

  public killAllSessions(): void {
    for (const id of Array.from(this.sessions.keys())) {
      this.killSession(id);
    }
  }

  public executeCommandOnce(
    command: string,
    cwd: string,
    timeoutMs = 30000
  ): Promise<{ ok: boolean; code: number; stdout: string; stderr: string }> {
    return new Promise((resolve) => {
      const workDir = cwd && fs.existsSync(cwd) ? cwd : path.join(APP_ROOT, 'Projects');
      const proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ${command}`],
        {
          cwd: workDir,
          windowsHide: true,
          env: {
            ...process.env,
            OLLAMA_MODELS: path.join(APP_ROOT, 'Kho_Du_Lieu_Models'),
            OLLAMA_HOST: '127.0.0.1:11434',
            TEMP: path.join(APP_ROOT, 'System', 'Temp'),
            TMP: path.join(APP_ROOT, 'System', 'Temp'),
          },
        }
      );

      let stdout = '';
      let stderr = '';
      let done = false;

      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        try {
          spawn('taskkill.exe', ['/PID', String(proc.pid), '/T', '/F'], { windowsHide: true });
        } catch {
          proc.kill();
        }
        resolve({ ok: false, code: -1, stdout, stderr: stderr + '\n[Command timed out]' });
      }, timeoutMs);

      proc.stdout.setEncoding('utf8');
      proc.stderr.setEncoding('utf8');
      proc.stdout.on('data', (d: string) => {
        if (stdout.length < 30000) stdout += d;
      });
      proc.stderr.on('data', (d: string) => {
        if (stderr.length < 15000) stderr += d;
      });
      proc.on('close', (code) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({ ok: code === 0, code: code ?? -1, stdout: stdout.trim(), stderr: stderr.trim() });
      });
      proc.on('error', (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({ ok: false, code: -1, stdout: '', stderr: err.message });
      });
    });
  }

  public listPorts(): Promise<PortInfo[]> {
    return new Promise((resolve) => {
      execFile('netstat', ['-ano', '-p', 'TCP'], { timeout: 5000 }, (err, stdout) => {
        if (err || !stdout) {
          resolve([]);
          return;
        }
        const entries = new Map<number, { port: number; pid: number; address: string }>();
        for (const line of stdout.split(/\r?\n/)) {
          if (!line.includes('LISTENING')) continue;
          const parts = line.trim().split(/\s+/);
          if (parts.length < 5) continue;
          const localAddr = parts[1];
          const pid = Number(parts[4]);
          const lastColon = localAddr.lastIndexOf(':');
          if (lastColon === -1) continue;
          const addr = localAddr.slice(0, lastColon);
          const port = Number(localAddr.slice(lastColon + 1));
          if (!Number.isFinite(port) || port <= 0) continue;
          // Show common dev ports and local services
          if (
            port === 11434 ||
            port === 3099 ||
            port === 3080 ||
            (port >= 3000 && port <= 9999)
          ) {
            if (!entries.has(port)) {
              entries.set(port, { port, pid, address: addr });
            }
          }
        }
        execFile('tasklist', ['/FO', 'CSV', '/NH'], { timeout: 5000 }, (_e2, tasksOut) => {
          const pidNames = new Map<number, string>();
          if (tasksOut) {
            for (const row of tasksOut.split(/\r?\n/)) {
              const m = row.match(/^"([^"]+)","(\d+)"/);
              if (m) pidNames.set(Number(m[2]), m[1]);
            }
          }
          const list: PortInfo[] = Array.from(entries.values())
            .sort((a, b) => a.port - b.port)
            .map((e) => ({
              port: e.port,
              pid: e.pid,
              address: e.address,
              processName: pidNames.get(e.pid) || (e.port === 3099 ? 'MinhPhe Preview' : 'unknown'),
              url: `http://127.0.0.1:${e.port}`,
            }));
          resolve(list);
        });
      });
    });
  }
}
