import { describe, expect, it } from 'vitest';

import { summarizeObsidianResult } from './summarize-obsidian-result.helper.js';

describe('summarizeObsidianResult', () => {
  it('keeps operation metadata but omits content and revisions', () => {
    const summary = summarizeObsidianResult({
      ok: true,
      updated: true,
      path: 'tripleF/Plan.md',
      version: 'private-revision',
      content: 'private note body',
    });
    expect(summary).toMatchObject({
      ok: true,
      updated: true,
      path: 'tripleF/Plan.md',
    });
    expect(summary).not.toHaveProperty('version');
    expect(summary).not.toHaveProperty('content');
  });
});
