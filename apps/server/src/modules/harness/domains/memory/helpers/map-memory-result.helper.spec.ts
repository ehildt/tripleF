import { describe, expect, it } from 'vitest';

import { mapMemoryResult } from './map-memory-result.helper.js';

describe('mapMemoryResult', () => {
  it('maps structured recall hits and confirmed mutations without presentation prose', () => {
    expect(
      mapMemoryResult([
        {
          toolName: 'memory-partition-recall',
          result: {
            hits: [
              {
                id: 'memory-1',
                role: 'user',
                text: 'Preferred language is English',
                tags: [],
                path: 'preferences.language',
                createdAt: '2026-01-01T00:00:00.000Z',
                score: 0.9,
              },
            ],
          },
        },
        {
          toolName: 'memory-cognition-forget',
          result: { deleted: 1 },
        },
      ]),
    ).toEqual({
      facts: [
        {
          id: 'memory-1',
          text: 'Preferred language is English',
          path: 'preferences.language',
          createdAt: '2026-01-01T00:00:00.000Z',
          score: 0.9,
        },
      ],
      mutations: [{ operation: 'cognition-forget', status: 'completed' }],
    });
  });

  it('rejects invalid recall envelopes and surfaced mutation failures', () => {
    expect(() =>
      mapMemoryResult([
        { toolName: 'memory-partition-recall', result: { text: 'prose' } },
      ]),
    ).toThrow('Memory recall returned an invalid structured result');
    expect(() =>
      mapMemoryResult([
        { toolName: 'memory-partition-delete', result: { error: 'denied' } },
      ]),
    ).toThrow('denied');
  });
});
