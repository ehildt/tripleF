import { describe, expect, it, vi } from 'vitest';

import { createMemoryPartitionRecallTool } from './memory-partition-recall.tool.js';
import type { MemoryPartitionRecallToolResult } from './memory-partition-recall.tool.types.js';
import type { MemoryPoint } from './memory-point.model.js';

const scope = {
  memoryPartition: 'christopher',
  sessionId: 'sess-1',
  conversationId: 'conv-1',
};

function makePoint(overrides: Partial<MemoryPoint>): MemoryPoint {
  return {
    id: 'p1',
    memoryPartition: 'christopher',
    sessionId: 'sess-1',
    role: 'user',
    text: 'record',
    tags: ['contacts'],
    createdAt: '2026-08-21T08:00:00.000Z',
    ...overrides,
  };
}

describe('createMemoryPartitionRecallTool', () => {
  it('searches with the partition scope, filters and topK, and returns structured records with attributable model output', async () => {
    const searchByText = vi.fn().mockResolvedValue([
      makePoint({
        id: 'a',
        score: 0.82,
        text: 'Sams phone number is 555-1234',
      }),
      makePoint({
        id: 'b',
        score: 0.61,
        role: 'assistant',
        text: 'You asked about Sams number earlier.',
      }),
    ]);
    const tool = createMemoryPartitionRecallTool({ scope, searchByText });

    const result = (await tool.execute!(
      { query: 'What is Sams number?', tags: ['contacts'], topK: 3 },
      {} as never,
    )) as MemoryPartitionRecallToolResult;
    const modelOutput = await tool.toModelOutput!({
      toolCallId: 'memory-recall-1',
      input: { query: 'What is Sams number?', tags: ['contacts'], topK: 3 },
      output: result,
    });

    expect(searchByText).toHaveBeenCalledWith({
      memoryPartition: 'christopher',
      text: 'What is Sams number?',
      tags: ['contacts'],
      contains: undefined,
      limit: 3,
    });
    expect(result.hits.map((hit) => hit.id)).toEqual(['a', 'b']);
    expect(modelOutput).toEqual({
      type: 'text',
      value: expect.stringContaining('YOUR MEMORY OF THIS USER'),
    });
    expect(modelOutput).toEqual({
      type: 'text',
      value: expect.stringContaining('"Sams phone number is 555-1234"'),
    });
    expect(modelOutput).toEqual({
      type: 'text',
      value: expect.stringContaining('stated by the user'),
    });
    expect(modelOutput).toEqual({
      type: 'text',
      value: expect.stringContaining('stated by you (assistant)'),
    });
  });

  it('threads the contains filter through', async () => {
    const searchByText = vi.fn().mockResolvedValue([] as MemoryPoint[]);
    const tool = createMemoryPartitionRecallTool({ scope, searchByText });

    await tool.execute!({ query: 'deployment', contains: 'prod' }, {} as never);

    expect(searchByText).toHaveBeenCalledWith(expect.objectContaining({ contains: 'prod' }));
  });

  it('returns structured empty hits and a plain no-results model note when nothing matches', async () => {
    const searchByText = vi.fn().mockResolvedValue([]);
    const tool = createMemoryPartitionRecallTool({ scope, searchByText });

    const result = (await tool.execute!({ query: 'nothing here' }, {} as never)) as MemoryPartitionRecallToolResult;
    const modelOutput = await tool.toModelOutput!({
      toolCallId: 'memory-recall-empty',
      input: { query: 'nothing here' },
      output: result,
    });

    expect(result).toEqual({ hits: [] });
    expect(modelOutput).toEqual({
      type: 'text',
      value: 'No memories found for this user on this topic.',
    });
  });
});
