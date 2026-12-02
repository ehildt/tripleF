import { tool } from 'ai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { wrapToolsWithSearchRecency } from './wrap-tools-with-search-recency.helper.js';

describe('wrapToolsWithSearchRecency', () => {
  afterEach(() => vi.useRealTimers());

  it('passes the recency-adjusted input and execution options to the tool', async () => {
    vi.useFakeTimers().setSystemTime(new Date('2026-07-28T12:00:00Z'));
    const execute = vi.fn().mockResolvedValue({ results: [] });
    const wrapped = wrapToolsWithSearchRecency(
      { serperNewsSearch: tool({ inputSchema: z.unknown(), execute }) },
      true,
    );
    const executeWrapped = wrapped.serperNewsSearch.execute;
    if (!executeWrapped) throw new Error('Search tool is not executable');
    const options = {
      toolCallId: 'test-news',
      messages: [],
      context: undefined,
    };

    await executeWrapped({ query: 'AI news' }, options);

    expect(execute).toHaveBeenCalledWith(
      { query: 'AI news 28 July 2026' },
      options,
    );
  });

  it('returns the original tools when recency is disabled', () => {
    const tools = {
      serperNewsSearch: tool({ inputSchema: z.unknown(), execute: vi.fn() }),
    };
    expect(wrapToolsWithSearchRecency(tools, false)).toBe(tools);
  });
});
