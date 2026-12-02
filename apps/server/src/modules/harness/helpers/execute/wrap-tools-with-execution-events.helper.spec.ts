import { tool, type ToolSet } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { wrapToolsWithExecutionEvents } from './wrap-tools-with-execution-events.helper.js';

async function executeTool(
  tools: ToolSet,
  name: string,
  input: unknown,
): Promise<unknown> {
  const execute = tools[name]?.execute;
  if (!execute) throw new Error(`Tool ${name} is not executable`);
  return await execute(input, {
    toolCallId: `test-${name}`,
    messages: [],
    context: undefined,
  });
}

describe('wrapToolsWithExecutionEvents', () => {
  it('returns tools unchanged when there is no handler', () => {
    const tools = {
      webSearch: tool({ inputSchema: z.unknown(), execute: vi.fn() }),
    };
    expect(wrapToolsWithExecutionEvents(tools)).toBe(tools);
  });

  it('fires start and done events around execution', async () => {
    const onToolEvent = vi.fn();
    const execute = vi.fn().mockResolvedValue('ok');
    const wrapped = wrapToolsWithExecutionEvents(
      { webSearch: tool({ inputSchema: z.unknown(), execute }) },
      onToolEvent,
    );

    expect(await executeTool(wrapped, 'webSearch', { query: 'hello' })).toBe(
      'ok',
    );
    expect(onToolEvent).toHaveBeenNthCalledWith(1, {
      name: 'webSearch',
      category: 'web',
      query: 'hello',
      input: { query: 'hello' },
      status: 'start',
    });
    expect(onToolEvent).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ status: 'done' }),
    );
  });

  it('uses a fetched URL to correlate parallel page reads', async () => {
    const onToolEvent = vi.fn();
    const execute = vi.fn().mockResolvedValue('ok');
    const wrapped = wrapToolsWithExecutionEvents(
      { webFetch: tool({ inputSchema: z.unknown(), execute }) },
      onToolEvent,
    );
    const input = { url: 'https://example.com/article' };

    await executeTool(wrapped, 'webFetch', input);

    expect(onToolEvent).toHaveBeenNthCalledWith(1, {
      name: 'webFetch',
      category: 'fetch',
      query: input.url,
      input,
      status: 'start',
    });
  });

  it('fires an error event and rethrows', async () => {
    const onToolEvent = vi.fn();
    const execute = vi.fn().mockRejectedValue(new Error('boom'));
    const wrapped = wrapToolsWithExecutionEvents(
      { webSearch: tool({ inputSchema: z.unknown(), execute }) },
      onToolEvent,
    );

    await expect(executeTool(wrapped, 'webSearch', {})).rejects.toThrow('boom');
    expect(onToolEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'error' }),
    );
  });

  it('leaves tools without an execute function unchanged', () => {
    const tools = { webSearch: tool({ inputSchema: z.unknown() }) };
    const wrapped = wrapToolsWithExecutionEvents(tools, vi.fn());
    expect(wrapped.webSearch).toBe(tools.webSearch);
  });
});
