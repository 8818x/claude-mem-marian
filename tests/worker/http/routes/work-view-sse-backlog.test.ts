import { describe, expect, it } from 'bun:test';
import { EventEmitter } from 'node:events';
import express from 'express';
import type { Response } from 'express';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WorkViewRoutes } from '../../../../src/services/worker/http/routes/WorkViewRoutes.js';

class FeedResponse extends EventEmitter {
  destroyed = false;
  writableEnded = false;
  writableLength = 0;
  ended = false;
  readonly frames: string[] = [];

  write(frame: string) {
    this.frames.push(frame);
    return true;
  }

  end() {
    this.ended = true;
    this.writableEnded = true;
    return this;
  }

  destroy() {
    this.destroyed = true;
    return this;
  }
}

function harness() {
  const routes = Object.create(WorkViewRoutes.prototype) as any;
  const response = new FeedResponse();
  routes.clients = new Set([response]);
  routes.backlog = new Map();
  routes.skippedWhileBehind = new Set();
  routes.lastSnapshot = { revision: 1 };
  return { routes, response, res: response as unknown as Response };
}

const lastData = (response: FeedResponse) => JSON.parse(response.frames.at(-1)!.split('\n').find(line => line.startsWith('data: '))!.slice(6));
const waitFor = async (predicate: () => boolean) => {
  const deadline = Date.now() + 1000;
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error('Timed out waiting for SSE backlog state');
    await new Promise(resolve => setTimeout(resolve, 20));
  }
};

async function wiredHarness() {
  const missing = join(tmpdir(), `marian-missing-${process.pid}-${Date.now()}`);
  const routes = new WorkViewRoutes({
    databasePath: `${missing}.db`,
    reviewPath: ':memory:',
    pollIntervalMs: 20,
    humanCopy: null,
    ledgerDir: null,
    autoRefresh: null,
    setupScan: null,
    setupStatePath: `${missing}.setup.json`,
    settingsPath: `${missing}.settings.json`,
    historyImport: null,
    hostedIntent: null,
  });

  let eventResponse: Response | undefined;
  const app = express();
  app.use((_req, res, next) => { eventResponse = res; next(); });
  routes.setupRoutes(app);
  const server = await new Promise<Server>(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing test listener');
  const controller = new AbortController();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/work-view/events`, { signal: controller.signal });
  const reader = response.body!.getReader();
  const decoder = new TextDecoder(); let buffer = '';
  const nextSnapshot = async (): Promise<any> => {
    const timeout = setTimeout(() => controller.abort(), 2000);
    try {
      for (;;) {
        const end = buffer.indexOf('\n\n');
        if (end >= 0) {
          const frame = buffer.slice(0, end); buffer = buffer.slice(end + 2);
          if (frame.includes('event: work-view')) return JSON.parse(frame.split('\n').find(line => line.startsWith('data: '))!.slice(6));
        } else {
          const part = await reader.read(); if (part.done) throw new Error('stream ended');
          buffer += decoder.decode(part.value, { stream: true });
        }
      }
    } finally { clearTimeout(timeout); }
  };
  const cleanup = async () => {
    controller.abort();
    routes.close();
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  };
  return {
    routes,
    eventResponse: eventResponse!,
    reader,
    nextSnapshot,
    cleanup,
    publish: (revision: number) => {
      const snapshot = routes.snapshot();
      snapshot.revision = revision;
      routes.publish(snapshot);
    },
  };
}

describe('work-view SSE backlog', () => {
  it('keeps a large snapshot client connected, coalesces updates, and sends the latest snapshot on drain', () => {
    const { routes, response, res } = harness();
    routes.send(res, 'work-view', { revision: 1 });
    expect(response.frames).toHaveLength(1);
    expect(response.destroyed).toBe(false);

    response.writableLength = 8 * 1024 * 1024 + 1;
    routes.send(res, 'work-view', { revision: 2 });
    expect(response.frames).toHaveLength(1);
    expect(routes.backlog.has(res)).toBe(true);
    expect(routes.skippedWhileBehind.has(res)).toBe(true);
    expect(routes.clients.has(res)).toBe(true);
    expect(response.destroyed).toBe(false);

    routes.lastSnapshot = { revision: 3 };
    response.writableLength = 0;
    routes.onDrain(res);
    expect(response.frames).toHaveLength(2);
    expect(lastData(response)).toEqual({ revision: 3 });
    expect(routes.backlog.has(res)).toBe(false);
    expect(routes.skippedWhileBehind.has(res)).toBe(false);
  });

  it('closes a client that remains backlogged past the deadline so EventSource can reconnect', () => {
    const { routes, response, res } = harness();
    response.writableLength = 8 * 1024 * 1024 + 1;
    routes.send(res, 'work-view', { revision: 1 });
    routes.backlog.set(res, Date.now() - 30_001);

    routes.send(res, 'work-view', { revision: 2 });
    expect(response.ended).toBe(true);
    expect(response.destroyed).toBe(true);
    expect(routes.clients.has(res)).toBe(false);
    expect(routes.backlog.has(res)).toBe(false);
    expect(routes.skippedWhileBehind.has(res)).toBe(false);
  });

  it('wires drain recovery through the real event route and retains the published snapshot', async () => {
    const { routes, eventResponse, nextSnapshot, cleanup, publish } = await wiredHarness();
    try {
      const first = await nextSnapshot();
      let bufferedBytes = 0;
      Object.defineProperty(eventResponse, 'writableLength', { configurable: true, get: () => bufferedBytes });
      bufferedBytes = 8 * 1024 * 1024 + 1;
      publish(2);
      await waitFor(() => routes.backlog.has(eventResponse));
      bufferedBytes = 0;
      eventResponse.emit('drain');
      const changed = await nextSnapshot();
      expect(changed.revision).toBe(2);
      expect(changed.revision).not.toBe(first.revision);
    } finally { await cleanup(); }
  });

  it('closes a non-reading real socket at the backlog deadline', async () => {
    const { routes, eventResponse, reader, nextSnapshot, cleanup, publish } = await wiredHarness();
    try {
      await nextSnapshot();
      Object.defineProperty(eventResponse, 'writableLength', { configurable: true, get: () => 8 * 1024 * 1024 + 1 });
      publish(2);
      await waitFor(() => routes.backlog.has(eventResponse));
      routes.backlog.set(eventResponse, Date.now() - 30_001);
      const closed = reader.read().then(value => value.done, () => true);
      publish(3);
      expect(await Promise.race([closed, new Promise<boolean>((_, reject) => {
        const timeout = setTimeout(() => reject(new Error('Real SSE socket did not close at the deadline')), 2000);
        timeout.unref();
      })])).toBe(true);
      await waitFor(() => routes.clients.size === 0);
    } finally { await cleanup(); }
  });
});
