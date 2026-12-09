import { describe, expect, it, vi } from 'vitest';

import { createEncyclopediaReadTool } from './encyclopedia-read.tool.js';
import type { EncyclopediaReadToolResult } from './encyclopedia-read.tool.types.js';

const document = {
  url: 'https://example.com/guide',
  title: 'Guide',
  domain: 'example.com',
  totalChunks: 4,
  fromChunk: 1,
  toChunk: 2,
  hasMore: true,
  content: 'Verbatim document window',
};

describe('createEncyclopediaReadTool', () => {
  it('returns a structured window and model-facing continuation guidance', async () => {
    const readDocument = vi.fn().mockResolvedValue(document);
    const tool = createEncyclopediaReadTool({ readDocument });
    const input = { url: document.url, startChunk: 1, maxChars: 5000 };

    const result = (await tool.execute!(input, {} as never)) as EncyclopediaReadToolResult;
    const modelOutput = await tool.toModelOutput!({
      toolCallId: 'knowledge-read-1',
      input,
      output: result,
    });

    expect(readDocument).toHaveBeenCalledWith({
      url: document.url,
      offset: 1,
      maxChars: 5000,
    });
    expect(result).toEqual({ document });
    expect(modelOutput).toEqual({
      type: 'text',
      value: expect.stringContaining('startChunk=3'),
    });
    expect(modelOutput).toEqual({
      type: 'text',
      value: expect.stringContaining('Verbatim document window'),
    });
  });

  it('retains an unknown document as structured null with honest model output', async () => {
    const tool = createEncyclopediaReadTool({ readDocument: vi.fn().mockResolvedValue(null) });
    const input = { url: 'https://example.com/missing' };
    const result = (await tool.execute!(input, {} as never)) as EncyclopediaReadToolResult;

    const modelOutput = await tool.toModelOutput!({
      toolCallId: 'knowledge-read-empty',
      input,
      output: result,
    });

    expect(result).toEqual({ document: null });
    expect(modelOutput).toEqual({
      type: 'text',
      value: expect.stringContaining('No document found'),
    });
  });
});
