import { EventEmitter } from 'node:events';
import { request as httpsRequest } from 'node:https';

import { describe, expect, it, vi } from 'vitest';

import { obsidianRequest } from './obsidian-request.transport.js';

vi.mock('node:https', () => ({ request: vi.fn() }));

describe('obsidianRequest CA handling', () => {
  it('applies the CA only to this HTTPS request', async () => {
    const request = vi.mocked(httpsRequest);
    request.mockImplementation((_url, _options, callback) => {
      const outgoing = new EventEmitter() as EventEmitter & {
        end: () => void;
        destroy: () => void;
      };
      outgoing.end = () => {
        const incoming = new EventEmitter() as EventEmitter & {
          complete: boolean;
          statusCode: number;
          headers: Record<string, string>;
        };
        incoming.complete = true;
        incoming.statusCode = 200;
        incoming.headers = {};
        callback?.(incoming as never);
        queueMicrotask(() => incoming.emit('end'));
      };
      outgoing.destroy = () => undefined;
      return outgoing as never;
    });

    await expect(
      obsidianRequest(
        {
          enabled: true,
          baseUrl: 'https://obsidian.lan:27124',
          apiKey: 'secret',
          caCertificate: '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----',
          vaultFolder: 'tripleF',
          requestTimeoutMs: 5000,
        },
        { method: 'GET', path: '/' },
      ),
    ).resolves.toMatchObject({ status: 200 });
    expect(request.mock.calls[0][1]).toMatchObject({
      ca: '-----BEGIN CERTIFICATE-----\nabc\n-----END CERTIFICATE-----',
    });
    expect(request.mock.calls[0][1]).not.toHaveProperty('rejectUnauthorized');
  });
});
