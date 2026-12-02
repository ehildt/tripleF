import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ObsidianClient } from './obsidian-client.js';
import { obsidianRequest } from './obsidian-request.transport.js';
import type { ObsidianResponse } from './obsidian-request.transport.types.js';

vi.mock('./obsidian-request.transport.js', () => ({ obsidianRequest: vi.fn() }));

const config = {
  enabled: true,
  baseUrl: 'https://obsidian.example.test:27124',
  apiKey: 'secret',
  vaultFolder: 'tripleF',
  requestTimeoutMs: 5000,
};

function response(status: number, body = '', etag?: string): ObsidianResponse {
  return { status, body, headers: etag ? { etag } : {} };
}

describe('ObsidianClient', () => {
  const request = vi.mocked(obsidianRequest);

  beforeEach(() => request.mockReset());

  it('creates only when absent and returns the new revision without echoing content', async () => {
    request.mockResolvedValue(response(204, '', '"v1"'));
    const result = await new ObsidianClient(config).create({
      title: 'Space Roguelike',
      content: '## Core loop',
      tags: ['game'],
    });
    expect(result).toEqual({
      ok: true,
      created: true,
      path: 'tripleF/Space Roguelike.md',
      version: 'v1',
    });
    expect(request).toHaveBeenCalledWith(
      config,
      expect.objectContaining({
        method: 'PUT',
        path: '/vault/tripleF/Space%20Roguelike.md',
        headers: expect.objectContaining({ 'If-None-Match': '*' }),
      }),
    );
    expect(result).not.toHaveProperty('content');
    expect(request.mock.calls[0][1].body).toBe('---\ntags:\n  - "game"\n---\n\n## Core loop\n');
  });

  it('uses Markdown Patch 2.0 and If-Match for a targeted update', async () => {
    request.mockResolvedValue(response(200, '# updated', '"v2"'));
    const result = await new ObsidianClient(config).update({
      mode: 'patchHeading',
      path: 'tripleF/plan.md',
      version: 'v1',
      target: ['Design', 'Mechanics'],
      operation: 'append',
      content: 'Turn-based combat.',
    });
    expect(result.version).toBe('v2');
    const options = request.mock.calls[0][1];
    expect(options).toMatchObject({
      method: 'PATCH',
      path: '/vault/tripleF/plan.md',
      headers: { 'If-Match': '"v1"', 'Content-Type': 'application/json' },
    });
    expect(JSON.parse(options.body ?? '')).toMatchObject({
      targetType: 'heading',
      target: ['Design', 'Mechanics'],
      operation: 'append',
      scope: 'content',
      content: 'Turn-based combat.',
    });
    expect(JSON.parse(options.body ?? '')).not.toHaveProperty('ifMatch');
  });

  it('maps a stale update to a revision conflict', async () => {
    request.mockResolvedValue(response(412));
    await expect(
      new ObsidianClient(config).update({
        mode: 'replaceNote',
        path: 'tripleF/plan.md',
        version: 'old',
        content: '# Replacement',
      }),
    ).rejects.toMatchObject({ code: 'revision_conflict', status: 412 });
  });

  it('deletes to trash with a revision and never permanent deletion', async () => {
    request.mockResolvedValue(response(204));
    await expect(new ObsidianClient(config).delete('tripleF/plan.md', 'v1')).resolves.toEqual({
      ok: true,
      deleted: true,
      path: 'tripleF/plan.md',
      permanent: false,
    });
    expect(request).toHaveBeenCalledWith(
      config,
      expect.objectContaining({
        method: 'DELETE',
        query: { permanent: 'false' },
        headers: expect.objectContaining({ 'If-Match': '"v1"' }),
      }),
    );
  });

  it('verifies existence before opening and never uses open to create', async () => {
    request.mockResolvedValueOnce(response(200, '# Existing', '"v1"')).mockResolvedValueOnce(response(200));
    await expect(new ObsidianClient(config).open('tripleF/existing.md', true)).resolves.toMatchObject({
      opened: true,
      newLeaf: true,
    });
    expect(request.mock.calls.map((call) => call[1].method)).toEqual(['GET', 'POST']);
    expect(request.mock.calls[0][1]).toMatchObject({
      discardBody: true,
      headers: { Accept: 'application/vnd.olrapi.document-map+json' },
    });
    expect(request.mock.calls[1][1].path).toBe('/open/tripleF/existing.md');
  });

  it('forwards abort signals to vault requests', async () => {
    request.mockResolvedValue(response(200, '# Plan', '"v1"'));
    const controller = new AbortController();
    await new ObsidianClient(config).read({ path: 'tripleF/plan.md' }, controller.signal);
    expect(request.mock.calls[0][1].signal).toBe(controller.signal);
  });

  it('stops at not found without calling the open endpoint', async () => {
    request.mockResolvedValue(response(404));
    await expect(new ObsidianClient(config).open('tripleF/missing.md')).rejects.toMatchObject({
      code: 'not_found',
    });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('rejects inconsistent content and document-map revisions', async () => {
    request.mockResolvedValueOnce(response(200, '# Plan', '"v1"')).mockResolvedValueOnce(
      response(
        200,
        JSON.stringify({
          headings: {},
          blocks: [],
          frontmatterFields: [],
          version: 'v2',
        }),
        '"v2"',
      ),
    );
    await expect(
      new ObsidianClient(config).read({
        path: 'tripleF/plan.md',
        includeDocumentMap: true,
      }),
    ).rejects.toMatchObject({ code: 'revision_conflict' });
  });

  it('bounds search and exposes only Markdown results', async () => {
    request.mockResolvedValue({
      ...response(
        200,
        JSON.stringify([
          {
            filename: 'tripleF/plan.md',
            score: 4,
            totalMatches: 3,
            matches: [{ context: 'Combat plan', match: { start: 0, end: 6 } }],
          },
          { filename: 'image.png', score: 1, matches: [] },
        ]),
      ),
      headers: { 'total-results': '8' },
    });
    const result = await new ObsidianClient(config).search({ query: 'combat' });
    expect(result.results).toHaveLength(1);
    expect(result.results[0].matches[0]).toEqual({
      context: 'Combat plan',
      start: 0,
      end: 6,
    });
    expect(result).toMatchObject({ totalResults: 8, limited: true });
    expect(request).toHaveBeenCalledWith(
      config,
      expect.objectContaining({
        query: {
          query: 'combat',
          maxResults: 20,
          maxMatchesPerFile: 5,
          contextLength: 200,
        },
      }),
    );
  });
});
