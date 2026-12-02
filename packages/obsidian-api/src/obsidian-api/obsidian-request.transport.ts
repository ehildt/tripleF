import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';

import type { ObsidianConfig } from './obsidian-client.types.js';
import { ObsidianClientError } from './obsidian-client-error.js';
import { DEFAULT_MAX_RESPONSE_BYTES } from './obsidian-request.constant.js';
import type { ObsidianRequestOptions, ObsidianResponse } from './obsidian-request.transport.types.js';

/** Execute one bounded HTTP(S) request with optional per-integration CA trust. */
export function obsidianRequest(config: ObsidianConfig, options: ObsidianRequestOptions): Promise<ObsidianResponse> {
  const url = new URL(config.baseUrl);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.hash) {
    return Promise.reject(
      new ObsidianClientError(
        'invalid_input',
        'Obsidian base URL must be an HTTP(S) URL without credentials or fragments',
      ),
    );
  }
  url.pathname = `${url.pathname.replace(/\/$/, '')}${options.path}`;
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  if (options.signal?.aborted) {
    return Promise.reject(new ObsidianClientError('unreachable', 'Obsidian request was aborted'));
  }

  const headers: Record<string, string> = {
    Accept: 'application/json, text/markdown',
    Authorization: `Bearer ${config.apiKey ?? ''}`,
    ...options.headers,
  };
  if (options.body !== undefined) {
    headers['Content-Length'] = String(Buffer.byteLength(options.body));
  }

  return new Promise<ObsidianResponse>((resolve, reject) => {
    const fail = (error: unknown) => {
      if (totalTimeout) clearTimeout(totalTimeout);
      reject(ObsidianClientError.from(error));
    };
    const request = (url.protocol === 'https:' ? httpsRequest : httpRequest)(
      url,
      {
        method: options.method,
        headers,
        timeout: config.requestTimeoutMs,
        signal: options.signal,
        agent: false,
        ...(url.protocol === 'https:' && config.caCertificate ? { ca: config.caCertificate } : {}),
      },
      (response) => {
        const chunks: Buffer[] = [];
        let bytes = 0;
        response.on('data', (chunk: Buffer | string) => {
          if (options.discardBody) return;
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          bytes += buffer.length;
          if (bytes > (options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES)) {
            fail(new ObsidianClientError('response_too_large', 'Obsidian response exceeded the safe size limit'));
            response.destroy();
            return;
          }
          chunks.push(buffer);
        });
        response.on('error', fail);
        response.on('aborted', () => fail(new ObsidianClientError('unreachable', 'Obsidian response was interrupted')));
        response.on('end', () => {
          if (totalTimeout) clearTimeout(totalTimeout);
          if (!response.complete) {
            fail(new ObsidianClientError('unreachable', 'Obsidian response was incomplete'));
            return;
          }
          resolve({
            status: response.statusCode ?? 0,
            headers: response.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    request.on('timeout', () => {
      request.destroy(new ObsidianClientError('timeout', 'Obsidian request timed out'));
    });
    request.on('error', fail);
    const totalTimeout = setTimeout(() => {
      request.destroy(new ObsidianClientError('timeout', 'Obsidian request timed out'));
    }, config.requestTimeoutMs);
    if (options.body !== undefined) request.write(options.body);
    request.end();
  });
}
