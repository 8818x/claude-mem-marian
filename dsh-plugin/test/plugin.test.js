import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, localWorkerBase, textFromContent, ensureWorker, ensureWorkerDetailed } from '../index.js';

test('does not spawn the worker when it already answers', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, status: 200, text: async () => '{"status":"ok"}' });
  try {
    const started = await ensureWorker('http://127.0.0.1:37777', 'definitely-not-a-real-binary');
    assert.equal(started, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('reports failure when the worker never comes up', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('ECONNREFUSED'); };
  try {
    const started = await ensureWorker('http://127.0.0.1:37777', 'definitely-not-a-real-binary', { timeoutMs: 700 });
    assert.equal(started, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('never spawns for a rejected (non-loopback) url', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => assert.fail('must not probe a rejected url');
  try {
    assert.equal(await ensureWorker(localWorkerBase('http://example.com:37777')), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('captures only text blocks', () => {
  assert.equal(textFromContent([
    { type: 'text', text: 'hello' },
    { type: 'reasoning', text: 'private thought' },
    { type: 'tool-call', name: 'Bash' },
    { type: 'text', text: ' world' },
  ]), 'hello world');
});

test('ignores missing or malformed content', () => {
  assert.equal(textFromContent(undefined), '');
  assert.equal(textFromContent([{ type: 'text', text: 2 }]), '');
});

test('allows loopback worker URLs only', () => {
  assert.equal(localWorkerBase('http://127.0.0.1:37777'), 'http://127.0.0.1:37777');
  assert.equal(localWorkerBase('http://localhost:37777/path'), 'http://localhost:37777');
  assert.equal(localWorkerBase('http://[::1]:37777'), 'http://[::1]:37777');
  assert.equal(localWorkerBase('https://127.0.0.1:37777'), null);
  assert.equal(localWorkerBase('http://example.com:37777'), null);
  assert.equal(localWorkerBase('not a url'), null);
});

test('does not inject duplicate context on resume or compact', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (new URL(url).pathname === '/api/health') return { ok: true, status: 200, text: async () => '{}' };
    assert.fail('resume must not request context');
  };

  try {
    for (const source of ['resume', 'compact']) {
      const hostListeners = new Map();
      const session = { header: { cwd: 'C:\\project' } };
      const injected = [];
      const agent = {
        id: `session-${source}`,
        ctx: {
          sessions: { get: () => session },
          on: () => () => {},
        },
        inject: (message) => injected.push(message),
      };
      const ctx = { on: (name, listener) => { hostListeners.set(name, listener); return () => {}; } };
      const dispose = apply(ctx, { workerUrl: 'http://127.0.0.1:37777' });
      await hostListeners.get('agent/created')({ agent, source });
      assert.deepEqual(injected, []);
      dispose();
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('injects memory and captures committed text only', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  let resolveSummary;
  const summaryDone = new Promise((resolve) => { resolveSummary = resolve; });
  globalThis.fetch = async (url, options = {}) => {
    assert.equal(options.redirect, 'error');
    const parsed = new URL(url);
    if (parsed.pathname === '/api/context/inject') {
      return { ok: true, status: 200, text: async () => 'saved memory' };
    }
    const body = options.body ? JSON.parse(options.body) : undefined;
    if (parsed.pathname === '/api/health') return { ok: true, status: 200, text: async () => '{"status":"ok"}' };
    calls.push({ path: parsed.pathname, body });
    if (parsed.pathname === '/api/sessions/summarize') resolveSummary();
    return { ok: true, status: 200, text: async () => '' };
  };

  try {
    const hostListeners = new Map();
    const sessionListeners = new Map();
    const injected = [];
    const session = { header: { cwd: 'C:\\project' } };
    const agent = {
      id: 'session-id',
      ctx: {
        sessions: { get: () => session },
        on: (name, listener) => {
          sessionListeners.set(name, listener);
          return () => sessionListeners.delete(name);
        },
      },
      inject: (message) => injected.push(message),
    };
    const ctx = {
      logger: { warn: () => assert.fail('unexpected worker warning') },
      on: (name, listener) => {
        hostListeners.set(name, listener);
        return () => hostListeners.delete(name);
      },
    };
    const dispose = apply(ctx, { workerUrl: 'http://127.0.0.1:37777' });
    await hostListeners.get('agent/created')({ agent, source: 'startup' });
    assert.equal(injected[0].content[0].text, 'saved memory');
    assert.deepEqual(injected[0].source, { kind: 'user' });

    const publish = (type, data) => sessionListeners.get('session/event')(session, { type, data });
    publish('user/message', { id: injected[0].id, content: [{ type: 'text', text: 'saved memory' }] });
    publish('user/message', { content: [{ type: 'text', text: '[claude-mem-marian recalled memory] real prompt' }] });
    publish('assistant/message', {
      message: { content: [{ type: 'text', text: 'real answer' }, { type: 'reasoning', text: 'private thought' }] },
    });
    publish('turn/end', { turn: 1, reason: { kind: 'completed' } });
    hostListeners.get('agent/disposed')({ agent });
    await summaryDone;

    assert.equal(calls.length, 3);
    assert.equal(calls[0].path, '/api/sessions/init');
    assert.equal(calls[0].body.prompt, '[claude-mem-marian recalled memory] real prompt');
    assert.equal(calls[0].body.platformSource, 'dsh');
    assert.equal(calls[1].path, '/api/sessions/observations');
    assert.equal(calls[1].body.tool_response.assistantMessage, 'real answer');
    assert.equal('agentId' in calls[1].body, false);
    assert.equal('agentType' in calls[1].body, false);
    assert.equal(JSON.stringify(calls).includes('private thought'), false);
    assert.equal(calls[2].path, '/api/sessions/summarize');
    assert.equal('agentId' in calls[2].body, false);
    dispose();
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// Worker-exit cleanup tests. No real worker or process is started: spawn and the
// stopper are injected, and only globalThis.fetch is swapped, as above.
const nextTurn = () => new Promise((resolve) => setImmediate(resolve));
const refused = async () => { throw new Error('ECONNREFUSED'); };
const noHost = () => () => {};

function fakeChild(pid = 4242) {
  return {
    pid,
    exitCode: null,
    signalCode: null,
    unref() { this.unrefed = true; },
    once(event, callback) { if (event === 'close') setImmediate(callback); },
  };
}

function withFetch(handler) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  return () => { globalThis.fetch = original; };
}

test('teardown leaves an already-running worker alone', async () => {
  const restore = withFetch(async () => ({ ok: true, status: 200, text: async () => 'ok' }));
  const spawned = [];
  const stopped = [];
  try {
    const dispose = apply({ on: noHost() }, {
      workerUrl: 'http://127.0.0.1:37777',
      spawnFn: (...args) => { spawned.push(args); return fakeChild(); },
      stopWorkerFn: async (child) => { stopped.push(child.pid); return true; },
    });
    await nextTurn();
    dispose();
    await nextTurn();
    assert.deepEqual(spawned, []);
    assert.deepEqual(stopped, []);
  } finally {
    restore();
  }
});

test('teardown stops the process tree of a worker this plugin spawned', async () => {
  const restore = withFetch(refused);
  const calls = [];
  const child = fakeChild();
  const killed = [];
  try {
    const dispose = apply({ on: noHost() }, {
      workerUrl: 'http://127.0.0.1:37777',
      workerBin: 'fake-worker-bin',
      bootTimeoutMs: 0,
      spawnFn: (cmd, args, options) => {
        calls.push({ cmd, args, options });
        return cmd === 'taskkill' ? fakeChild(9999) : child;
      },
      killFn: (pid, signal) => killed.push({ pid, signal }),
      listenerPidFn: async () => null,
    });
    await nextTurn();
    dispose();
    await nextTurn();

    assert.equal(calls[0].cmd, 'fake-worker-bin');
    assert.deepEqual(calls[0].args, ['start']);
    assert.equal(calls[0].options.detached, true);
    assert.equal(child.unrefed, true);
    if (process.platform === 'win32') {
      assert.equal(calls[1].cmd, 'taskkill');
      assert.deepEqual(calls[1].args, ['/PID', '4242', '/T', '/F']);
    } else {
      assert.deepEqual(killed, [{ pid: -4242, signal: 'SIGTERM' }]);
    }
  } finally {
    restore();
  }
});

test('teardown skips kill when the child exited and nothing answers on the port', async () => {
  const restore = withFetch(refused);
  const child = fakeChild();
  const commands = [];
  try {
    const dispose = apply({ on: noHost() }, {
      workerUrl: 'http://127.0.0.1:37777',
      workerBin: 'fake-worker-bin',
      bootTimeoutMs: 0,
      spawnFn: (cmd, args) => { commands.push(cmd); return child; },
      listenerPidFn: async () => null,
    });
    await nextTurn();
    child.exitCode = 0;
    dispose();
    await nextTurn();
    assert.deepEqual(commands, ['fake-worker-bin']);
  } finally {
    restore();
  }
});

test('teardown before the spawn resolves still stops a late worker', async () => {
  let releaseProbe;
  const gate = new Promise((resolve) => { releaseProbe = resolve; });
  const restore = withFetch(async () => { await gate; throw new Error('ECONNREFUSED'); });
  const child = fakeChild(5151);
  const stopped = [];
  try {
    const dispose = apply({ on: noHost() }, {
      workerUrl: 'http://127.0.0.1:37777',
      bootTimeoutMs: 0,
      spawnFn: () => child,
      stopWorkerFn: async (target) => { stopped.push(target.pid); return true; },
    });
    dispose();
    releaseProbe();
    await nextTurn();
    await nextTurn();
    assert.deepEqual(stopped, [5151]);
  } finally {
    restore();
  }
});

test('teardown does not throw when stopping the worker fails', async () => {
  const restore = withFetch(refused);
  const child = fakeChild();
  let attempts = 0;
  try {
    const dispose = apply({ on: noHost() }, {
      workerUrl: 'http://127.0.0.1:37777',
      bootTimeoutMs: 0,
      spawnFn: () => child,
      stopWorkerFn: async () => { attempts += 1; throw new Error('access denied'); },
    });
    await nextTurn();
    assert.doesNotThrow(() => { dispose(); dispose(); });
    await nextTurn();
    assert.equal(attempts, 1);
  } finally {
    restore();
  }
});

test('boot poll ends promptly once DSH has torn down', async () => {
  const restore = withFetch(refused);
  const child = fakeChild();
  let aborted = false;
  try {
    const start = Date.now();
    const result = await ensureWorkerDetailed('http://127.0.0.1:37777', 'fake-worker-bin', {
      timeoutMs: 30000,
      spawnFn: () => { aborted = true; return child; },
      isAborted: () => aborted,
    });
    assert.equal(result.status, 'aborted');
    assert.equal(result.child, child);
    assert.ok(Date.now() - start < 400, 'boot poll kept waiting after teardown');
  } finally {
    restore();
  }
});

test('stops the port owner when the spawned CLI daemonized and exited', async () => {
  let probes = 0;
  let portKilled = false;
  const restore = withFetch(async () => {
    probes += 1;
    if (probes === 1 || portKilled) throw new Error('ECONNREFUSED');
    return { ok: true, status: 200, text: async () => 'ok' };
  });
  const calls = [];
  const killed = [];
  const child = fakeChild();
  try {
    const dispose = apply({ on: noHost() }, {
      workerUrl: 'http://127.0.0.1:37777',
      workerBin: 'fake-worker-bin',
      bootTimeoutMs: 700,
      spawnFn: (cmd, args, options) => {
        calls.push({ cmd, args, options });
        if (cmd === 'taskkill') portKilled = true;
        return cmd === 'taskkill' ? fakeChild(9999) : child;
      },
      killFn: (pid, signal) => killed.push({ pid, signal }),
      listenerPidFn: async () => 7777,
    });
    await nextTurn();
    child.exitCode = 0; // the CLI exited after launching the daemonized worker
    dispose();
    await new Promise((resolve) => setTimeout(resolve, 50));

    if (process.platform === 'win32') {
      const taskkill = calls.find((call) => call.cmd === 'taskkill');
      assert.ok(taskkill, 'taskkill was not called');
      assert.deepEqual(taskkill.args, ['/PID', '7777', '/T', '/F']);
    } else {
      assert.deepEqual(killed, [{ pid: 7777, signal: 'SIGTERM' }]);
    }
  } finally {
    restore();
  }
});
