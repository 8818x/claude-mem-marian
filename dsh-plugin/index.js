import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';

const PLATFORM_SOURCE = 'dsh';
const DEFAULT_WORKER_URL = 'http://127.0.0.1:37777';
const DEFAULT_WORKER_BIN = 'claude-mem';
const WORKER_START_ARG = 'start';
const TIMEOUT_MS = 2000;
const BOOT_TIMEOUT_MS = 30000;
const BOOT_POLL_MS = 500;
const STOP_TIMEOUT_MS = 2000;
const PORT_CHECK_TIMEOUT_MS = 2000;
const PORT_PROBE_TIMEOUT_MS = 250;
const PORT_CHECK_POLL_MS = 150;

export function textFromContent(content) {
  if (!Array.isArray(content)) return '';
  return content
    .filter((block) => block?.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('');
}

export function localWorkerBase(value) {
  let url;
  try {
    url = new URL(typeof value === 'string' && value.trim() ? value.trim() : DEFAULT_WORKER_URL);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '::1'].includes(host)) return null;
  return url.origin;
}

async function request(base, path, { method = 'GET', body, timeoutMs = TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(new URL(path, base), {
      method,
      redirect: 'error',
      signal: controller.signal,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`worker returned HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

function messageText(message) {
  return textFromContent(message?.content);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const live = async (base, timeoutMs) => {
  try {
    await request(base, '/api/health', timeoutMs === undefined ? {} : { timeoutMs });
    return true;
  } catch {
    return false;
  }
};

function childIsAlive(child) {
  return Boolean(child && Number.isInteger(child.pid) && child.exitCode == null && child.signalCode == null);
}

// The CLI can exit after daemonizing the worker, so the spawned pid may be gone.
// Fall back to the pid actually listening on the worker port.
function listeningPid(base, spawnFn) {
  let port;
  try { port = new URL(base).port; } catch { return Promise.resolve(null); }
  if (!port || process.platform !== 'win32') return Promise.resolve(null);
  return new Promise((resolve) => {
    let output = '';
    let proc;
    try {
      proc = spawnFn('netstat', ['-ano', '-p', 'TCP'], { stdio: ['ignore', 'pipe', 'ignore'] });
    } catch {
      return resolve(null);
    }
    const timer = setTimeout(() => { proc.kill?.(); resolve(null); }, TIMEOUT_MS);
    proc.stdout?.on('data', (chunk) => { output += chunk.toString(); });
    proc.once('error', () => { clearTimeout(timer); resolve(null); });
    proc.once('close', () => {
      clearTimeout(timer);
      const row = output.split(/\r?\n/).map((line) => line.trim().split(/\s+/)).find(
        (cols) => cols[0] === 'TCP' && cols[1]?.endsWith(`:${port}`) && cols[3] === 'LISTENING' && Number.isFinite(Number(cols[4])),
      );
      resolve(row ? Number(row[4]) : null);
    });
  });
}

async function waitForPortFree(base, timeoutMs = PORT_CHECK_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await live(base, PORT_PROBE_TIMEOUT_MS))) return true;
    await sleep(PORT_CHECK_POLL_MS);
  }
  return false;
}

// The worker runs as a process tree. Kill the tree: stopping only the shell/parent
// can leave children behind holding the loopback port.
export async function stopWorkerProcess(child, {
  base,
  spawnFn = spawn,
  killFn = (pid, signal) => process.kill(pid, signal),
  listenerPidFn,
  stopTimeoutMs = STOP_TIMEOUT_MS,
  portCheckTimeoutMs = PORT_CHECK_TIMEOUT_MS,
} = {}) {
  const targets = new Set();
  const childAlive = childIsAlive(child);
  if (childAlive) targets.add(child.pid);
  if (base) {
    const portPid = await (listenerPidFn ?? ((url) => listeningPid(url, spawnFn)))(base);
    if (portPid) targets.add(portPid);
  }
  if (targets.size === 0) {
    // Nothing to kill. A still-answering port means the stop did not succeed.
    return !base || !(await live(base, PORT_PROBE_TIMEOUT_MS));
  }
  for (const pid of targets) {
    if (process.platform === 'win32') {
      const killer = spawnFn('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
      await Promise.race([
        new Promise((resolve) => {
          killer.once('error', resolve);
          killer.once('close', resolve);
        }),
        sleep(stopTimeoutMs),
      ]);
    } else {
      // detached: true makes the child a process-group leader on POSIX.
      try { killFn(childAlive && child.pid === pid ? -pid : pid, 'SIGTERM'); } catch { /* already gone */ }
    }
  }
  if (!base) return true;
  return waitForPortFree(base, portCheckTimeoutMs);
}

// 'running' means the worker was already there, so DSH must not stop it.
// 'started' means this call spawned it, so DSH owns it and must stop it on exit.
export async function ensureWorkerDetailed(base, bin = DEFAULT_WORKER_BIN, {
  timeoutMs = BOOT_TIMEOUT_MS,
  spawnFn = spawn,
  onSpawn,
  isAborted,
} = {}) {
  if (!base) return { ready: false, status: 'failed', child: null };
  if (await live(base)) return { ready: true, status: 'running', child: null };

  let child;
  try {
    // `start` is the CLI subcommand; with no argument the CLI prints usage and exits.
    // Detached so a DSH crash does not take the worker down; exit cleanup stops it.
    child = spawnFn(bin, [WORKER_START_ARG], { detached: true, stdio: 'ignore', shell: true });
    child?.unref?.();
    onSpawn?.(child);
  } catch {
    return { ready: false, status: 'failed', child: null };
  }

  if (isAborted?.()) return { ready: false, status: 'aborted', child };
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    await sleep(BOOT_POLL_MS);
    if (isAborted?.()) return { ready: false, status: 'aborted', child };
    if (await live(base)) return { ready: true, status: 'started', child };
  }
  return { ready: false, status: 'failed', child };
}

export async function ensureWorker(base, bin = DEFAULT_WORKER_BIN, options = {}) {
  return (await ensureWorkerDetailed(base, bin, options)).ready;
}

export function apply(ctx, config = {}) {
  const workerUrl = localWorkerBase(config.workerUrl);
  const spawnFn = config.spawnFn ?? spawn;
  const sessions = new Map();
  let warned = false;
  let tornDown = false;
  let ownedChild = null;
  let stopStarted = false;

  const warn = () => {
    if (warned) return;
    warned = true;
    ctx.logger?.warn?.('[claude-mem-marian] Local worker is unavailable; memory bridge skipped.');
  };

  const stopWorker = config.stopWorkerFn ?? ((child) => stopWorkerProcess(child, {
    base: workerUrl,
    spawnFn,
    killFn: config.killFn,
    listenerPidFn: config.listenerPidFn,
    stopTimeoutMs: config.stopTimeoutMs,
    portCheckTimeoutMs: config.portCheckTimeoutMs,
  }));

  const stopOwnedWorker = async () => {
    const child = ownedChild;
    if (!child || stopStarted) return;
    stopStarted = true;
    try {
      const portFree = await stopWorker(child);
      if (portFree === false && workerUrl) {
        ctx.logger?.warn?.('[claude-mem-marian] Worker still answering on the worker port after DSH exit.');
      }
    } catch {
      // A failed stop must never break DSH shutdown.
    }
  };

  // Fire-and-forget: a missing worker must never block DSH startup.
  ensureWorkerDetailed(workerUrl, config.workerBin, {
    timeoutMs: config.bootTimeoutMs,
    spawnFn,
    isAborted: () => tornDown,
    onSpawn: (child) => {
      ownedChild = child;
      // The boot poll can outlive teardown; stop a late spawn immediately.
      if (tornDown) void stopOwnedWorker();
    },
  })
    .then((result) => {
      if (!result.ready && !tornDown) warn();
    })
    .catch(warn);

  const enqueue = (state, task) => {
    state.pending = state.pending.then(task).catch(warn);
  };

  const finish = (state) => {
    if (state.finished) return;
    state.finished = true;
    enqueue(state, async () => {
      if (!workerUrl || !state.initialized) return;
      await request(workerUrl, '/api/sessions/summarize', {
        method: 'POST',
        body: {
          contentSessionId: state.sessionId,
          last_assistant_message: state.lastAssistant,
          platformSource: PLATFORM_SOURCE,
          cwd: state.cwd,
        },
      });
    });
  };

  const onCreated = async ({ agent, source }) => {
    const session = agent.ctx.sessions?.get(agent.id);
    if (!session) return;

    const state = {
      sessionId: agent.id,
      cwd: typeof session.header?.cwd === 'string' ? session.header.cwd : '',
      turn: { user: [], assistant: '' },
      lastAssistant: '',
      memoryMessageId: undefined,
      initialized: false,
      finished: false,
      pending: Promise.resolve(),
      dispose: undefined,
    };
    sessions.set(agent.id, state);

    state.dispose = agent.ctx.on('session/event', (_session, event) => {
      const data = event?.data;
      if (event?.type === 'user/message') {
        if (state.memoryMessageId && data?.id === state.memoryMessageId) {
          state.memoryMessageId = undefined;
          return;
        }
        const text = messageText(data);
        if (text.trim()) state.turn.user.push(text);
        return;
      }
      if (event?.type === 'assistant/message') {
        const text = messageText(data?.message);
        if (text.trim()) state.turn.assistant = text;
        return;
      }
      if (event?.type !== 'turn/end') return;

      const turn = state.turn;
      state.turn = { user: [], assistant: '' };
      const prompt = turn.user.join('\n\n').trim();
      const assistant = turn.assistant.trim();
      if (!prompt) return;

      state.lastAssistant = assistant;
      enqueue(state, async () => {
        if (!workerUrl || !state.cwd) return;
        const contentSessionId = state.sessionId;
        await request(workerUrl, '/api/sessions/init', {
          method: 'POST',
          body: {
            contentSessionId,
            prompt,
            nativePromptId: `dsh-${randomUUID()}`,
            cwd: state.cwd,
            platformSource: PLATFORM_SOURCE,
          },
        });
        state.initialized = true;
        if (!assistant) return;
        await request(workerUrl, '/api/sessions/observations', {
          method: 'POST',
          body: {
            contentSessionId,
            tool_name: 'DSH conversation',
            tool_input: { userMessage: prompt },
            tool_response: { assistantMessage: assistant },
            cwd: state.cwd,
            platformSource: PLATFORM_SOURCE,
          },
        });
      });
    });

    if (!workerUrl || !state.cwd || !['startup', 'clear'].includes(source)) return;
    try {
      const url = new URL('/api/context/inject', workerUrl);
      url.searchParams.set('cwd', state.cwd);
      url.searchParams.set('sessionId', state.sessionId);
      url.searchParams.set('platformSource', PLATFORM_SOURCE);
      const memory = (await request(workerUrl, `${url.pathname}${url.search}`)).trim();
      if (memory) {
        state.memoryMessageId = randomUUID();
        agent.inject({
          id: state.memoryMessageId,
          role: 'user',
          content: [{ type: 'text', text: memory }],
          source: { kind: 'user' },
        });
      }
    } catch {
      warn();
    }
  };

  const onDisposed = ({ agent }) => {
    const state = sessions.get(agent.id);
    if (!state) return;
    finish(state);
    state.dispose?.();
    sessions.delete(agent.id);
  };

  const stopCreated = ctx.on('agent/created', onCreated);
  const stopDisposed = ctx.on('agent/disposed', onDisposed);

  return () => {
    tornDown = true;
    stopCreated?.();
    stopDisposed?.();
    for (const state of sessions.values()) {
      finish(state);
      state.dispose?.();
    }
    sessions.clear();
    void stopOwnedWorker();
  };
}
