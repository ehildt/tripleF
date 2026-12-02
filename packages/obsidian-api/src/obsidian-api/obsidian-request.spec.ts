import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { obsidianRequest } from './obsidian-request.transport.js';

let server: Server;
let baseUrl: string;
let handler: (response: ServerResponse) => void;

beforeEach(async () => {
  handler = (response) => response.end('{}');
  server = createServer((_request, response) => handler(response));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function config(timeout = 500) {
  return {
    enabled: true,
    baseUrl,
    apiKey: 'secret',
    vaultFolder: 'tripleF',
    requestTimeoutMs: timeout,
  };
}

describe('obsidianRequest transport', () => {
  it('enforces the bounded response size', async () => {
    handler = (response) => response.end('x'.repeat(100));
    await expect(
      obsidianRequest(config(), {
        method: 'GET',
        path: '/',
        maxResponseBytes: 10,
      }),
    ).rejects.toMatchObject({ code: 'response_too_large' });
  });

  it('aborts an in-flight request', async () => {
    handler = () => undefined;
    const controller = new AbortController();
    const pending = obsidianRequest(config(), {
      method: 'GET',
      path: '/',
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toMatchObject({ code: 'unreachable' });
  });

  it('applies a total request deadline', async () => {
    handler = () => undefined;
    await expect(obsidianRequest(config(30), { method: 'GET', path: '/' })).rejects.toMatchObject({ code: 'timeout' });
  });
});
