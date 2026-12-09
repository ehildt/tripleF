import { mapKnowledgeSearchReferences } from './map-knowledge-search-references.helper.js';

describe('mapKnowledgeSearchReferences', () => {
  it('projects every source-selector field from encyclopedia hits', () => {
    expect(
      mapKnowledgeSearchReferences({
        toolName: 'encyclopedia-search',
        result: {
          hits: [
            {
              url: 'https://example.com/doc',
              title: 'Document',
              domain: 'example.com',
              content: 'Verbatim passage',
              score: 0.8,
              chunkIndex: 0,
              chunkCount: 2,
              sourceType: 'content',
              fetchedAt: '2026-01-01T00:00:00.000Z',
            },
          ],
        },
      }),
    ).toEqual([
      {
        url: 'https://example.com/doc',
        title: 'Document',
        domain: 'example.com',
        content: 'Verbatim passage',
        score: 0.8,
        chunkIndex: 0,
        chunkCount: 2,
        sourceType: 'content',
        fetchedAt: '2026-01-01T00:00:00.000Z',
      },
    ]);
  });

  it('returns no references for an invalid search envelope', () => {
    expect(
      mapKnowledgeSearchReferences({
        toolName: 'encyclopedia-search',
        result: { hits: null },
      }),
    ).toEqual([]);
  });
});
