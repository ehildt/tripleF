import { tool, type ToolSet } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { wrapToolsWithChartStreaming } from './wrap-tools-with-chart-streaming.helper.js';

async function executeHistory(tools: ToolSet): Promise<unknown> {
  const execute = tools.eodhdHistory?.execute;
  if (!execute) throw new Error('History tool is not executable');
  return await execute(
    {},
    { toolCallId: 'test-history', messages: [], context: undefined },
  );
}

describe('wrapToolsWithChartStreaming', () => {
  it('returns tools unchanged when there is no handler', () => {
    const tools = {
      eodhdHistory: tool({ inputSchema: z.unknown(), execute: vi.fn() }),
    };
    expect(wrapToolsWithChartStreaming(tools)).toBe(tools);
  });

  it('strips chartData and calls the handler', async () => {
    const onChartData = vi.fn();
    const execute = vi
      .fn()
      .mockResolvedValue({ summary: 'x', chartData: [1, 2, 3] });
    const wrapped = wrapToolsWithChartStreaming(
      { eodhdHistory: tool({ inputSchema: z.unknown(), execute }) },
      onChartData,
    );

    expect(await executeHistory(wrapped)).toEqual({ summary: 'x' });
    expect(onChartData).toHaveBeenCalledWith('eodhdHistory', [1, 2, 3]);
  });

  it('leaves results without chartData unchanged', async () => {
    const onChartData = vi.fn();
    const execute = vi.fn().mockResolvedValue({ summary: 'x' });
    const wrapped = wrapToolsWithChartStreaming(
      { eodhdHistory: tool({ inputSchema: z.unknown(), execute }) },
      onChartData,
    );

    expect(await executeHistory(wrapped)).toEqual({ summary: 'x' });
    expect(onChartData).not.toHaveBeenCalled();
  });
});
