import { mapMemoryReferences } from './map-memory-references.helper.js';

describe('mapMemoryReferences', () => {
  it('projects recall hits without presentation or role metadata', () => {
    expect(
      mapMemoryReferences({
        toolName: 'memory-partition-recall',
        result: {
          hits: [
            {
              id: 'memory-1',
              role: 'user',
              text: 'Remembered preference',
              tags: [],
              path: 'preferences.language',
              createdAt: '2026-01-01T00:00:00.000Z',
              score: 0.9,
            },
          ],
        },
      }),
    ).toEqual([
      {
        id: 'memory-1',
        text: 'Remembered preference',
        path: 'preferences.language',
        createdAt: '2026-01-01T00:00:00.000Z',
        score: 0.9,
      },
    ]);
  });

  it('returns no references for an invalid recall envelope', () => {
    expect(
      mapMemoryReferences({
        toolName: 'memory-partition-recall',
        result: { hits: null },
      }),
    ).toEqual([]);
  });
});
