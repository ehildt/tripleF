import { describe, expect, it, vi } from 'vitest';

import { createEncyclopediaSearchTool } from './encyclopedia-search.tool.js';
import type { EncyclopediaSearchToolResult } from './encyclopedia-search.tool.types.js';

const hit = {
  url: 'https://example.com/guide',
  title: 'Guide',
  domain: 'example.com',
  content: 'Verbatim passage',
  score: 0.75,
  chunkIndex: 2,
  chunkCount: 4,
  sourceType: 'content' as const,
  fetchedAt: '2026-08-21T08:00:00.000Z',
};

describe('createEncyclopediaSearchTool', () => {
  it('returns structured hits while preserving provenance-rich model output', async () => {
    const search = vi.fn().mockResolvedValue([hit]);
    const tool = createEncyclopediaSearchTool({ search });
    const input = { query: 'guide', topK: 3, domain: 'example.com' };

    const result = (await tool.execute!(input, {} as never)) as EncyclopediaSearchToolResult;
    const modelOutput = await tool.toModelOutput!({
      toolCallId: 'knowledge-search-1',
      input,
      output: result,
    });

    expect(search).toHaveBeenCalledWith({
      text: 'guide',
      url: undefined,
      domain: 'example.com',
      limit: 3,
    });
    expect(result).toEqual({ hits: [hit] });
    expect(modelOutput).toEqual({
      type: 'text',
      value: expect.stringContaining('chunk 3 of 4'),
    });
    expect(modelOutput).toEqual({
      type: 'text',
      value: expect.stringContaining('Verbatim passage'),
    });
  });

  it('returns structured empty hits and scoped no-result guidance', async () => {
    const tool = createEncyclopediaSearchTool({ search: vi.fn().mockResolvedValue([]) });
    const input = { query: 'missing', url: 'https://example.com/missing' };
    const result = (await tool.execute!(input, {} as never)) as EncyclopediaSearchToolResult;

    const modelOutput = await tool.toModelOutput!({
      toolCallId: 'knowledge-search-empty',
      input,
      output: result,
    });

    expect(result).toEqual({ hits: [] });
    expect(modelOutput).toEqual({
      type: 'text',
      value: expect.stringContaining('inside that document'),
    });
  });
});
