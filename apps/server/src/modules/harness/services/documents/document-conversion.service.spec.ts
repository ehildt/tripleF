import { describe, expect, it, vi } from 'vitest';

import type { DocumentManifest } from '../../helpers/documents/document-manifest.helper.js';

import type { DocumentEncyclopediaService } from './encyclopedia/document-encyclopedia.service.js';
import type { DocumentManifestService } from './manifest/document-manifest.service.js';
import { DocumentConversionService } from './document-conversion.service.js';

function createServices(manifest: DocumentManifest | null) {
  const manifests = {
    convertAndPersist: vi.fn(async () => manifest),
  } as unknown as DocumentManifestService;
  const encyclopedia = {
    indexManifest: vi.fn(),
  } as unknown as DocumentEncyclopediaService;
  return {
    service: new DocumentConversionService(manifests, encyclopedia),
    manifests,
    encyclopedia,
  };
}

describe('DocumentConversionService', () => {
  it('converts and indexes upload batches and returns dashboard references', async () => {
    const manifest: DocumentManifest = {
      kind: 'pdf',
      name: 'doc.pdf',
      pageHashes: ['p1', 'p2'],
      text: 'text',
    };
    const { service, manifests, encyclopedia } = createServices(manifest);
    const meta = {
      name: 'doc.pdf',
      type: 'application/pdf',
      hash: 'doc-hash',
      size: 9,
    };
    const buffer = Buffer.from('pdf-bytes');

    await expect(
      service.convertDocuments('sess-1', 'conv-1', [{ buffer, meta }]),
    ).resolves.toEqual([
      {
        name: 'doc.pdf',
        hash: 'doc-hash',
        type: 'application/pdf',
        kind: 'pdf',
        pageImages: [
          { name: 'doc.pdf · page 1', hash: 'p1', page: 1 },
          { name: 'doc.pdf · page 2', hash: 'p2', page: 2 },
        ],
      },
    ]);
    expect(manifests.convertAndPersist).toHaveBeenCalledWith(
      'sess-1',
      'conv-1',
      expect.any(String),
      meta,
      buffer,
    );
    expect(encyclopedia.indexManifest).toHaveBeenCalledWith(
      'sess-1',
      'conv-1',
      meta,
      manifest,
    );
  });

  it('skips originals whose conversion produced no manifest', async () => {
    const { service, encyclopedia } = createServices(null);

    await expect(
      service.convertDocuments('sess-1', 'conv-1', [
        {
          buffer: Buffer.from('bytes'),
          meta: {
            name: 'broken.pdf',
            type: 'application/pdf',
            hash: 'broken-hash',
            size: 5,
          },
        },
      ]),
    ).resolves.toEqual([]);
    expect(encyclopedia.indexManifest).not.toHaveBeenCalled();
  });
});
