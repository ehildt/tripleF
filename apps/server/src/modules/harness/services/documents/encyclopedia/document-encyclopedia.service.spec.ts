import type { CoreLoggerService } from '@triplef/core-logger';
import { describe, expect, it, vi } from 'vitest';

import type { MemoryEncyclopediaService } from '../../../../memory-client/services/memory-encyclopedia.service.js';
import type { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';

import { DocumentEncyclopediaService } from './document-encyclopedia.service.js';

function createService() {
  const memoryEncyclopedia = {
    indexEncyclopediaDocuments: vi.fn(async () => null),
  } as unknown as MemoryEncyclopediaService;
  const service = new DocumentEncyclopediaService(
    { warn: vi.fn() } as unknown as CoreLoggerService,
    memoryEncyclopedia,
    {
      buildFileUrl: vi.fn(() => '/api/v1/object-storage/s/c/h'),
    } as unknown as ObjectStorageService,
  );
  return { service, memoryEncyclopedia };
}

describe('DocumentEncyclopediaService', () => {
  it('delegates composed document content to Memory', () => {
    const { service, memoryEncyclopedia } = createService();

    service.indexManifest(
      'sess-1',
      'conv-1',
      { name: 'doc.pdf', type: 'application/pdf', hash: 'doc-hash', size: 0 },
      {
        kind: 'pdf',
        name: 'doc.pdf',
        pageHashes: ['p1'],
        text: 't1',
        pageTexts: ['t1'],
        pageDescriptions: ['d1'],
      },
    );

    expect(memoryEncyclopedia.indexEncyclopediaDocuments).toHaveBeenCalledWith({
      partitionScope: 'sess-1',
      documents: [
        {
          url: '/api/v1/object-storage/s/c/h',
          title: 'doc.pdf',
          content: ['t1', 'd1'].join('\n\n'),
          mimeType: 'application/pdf',
          sizeBytes: 0,
          originalHash: 'doc-hash',
        },
      ],
    });
  });

  it('skips documents without any content', () => {
    const { service, memoryEncyclopedia } = createService();

    service.indexManifest(
      'sess-1',
      'conv-1',
      { name: 'doc.pdf', type: 'application/pdf', hash: 'doc-hash', size: 0 },
      {
        kind: 'pdf',
        name: 'doc.pdf',
        pageHashes: ['p1'],
        text: '',
        pageTexts: [''],
      },
    );

    expect(
      memoryEncyclopedia.indexEncyclopediaDocuments,
    ).not.toHaveBeenCalled();
  });
});
