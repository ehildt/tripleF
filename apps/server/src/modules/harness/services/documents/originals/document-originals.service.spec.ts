import type { CoreLoggerService } from '@triplef/core-logger';
import type { PdfService } from '@triplef/pdf';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MemoryEncyclopediaService } from '../../../../memory-client/services/memory-encyclopedia.service.js';
import type { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';
import { buildManifestJson } from '../../../helpers/documents/document-manifest.helper.js';
import { DocumentEncyclopediaService } from '../encyclopedia/document-encyclopedia.service.js';
import { DocumentManifestService } from '../manifest/document-manifest.service.js';

import { DocumentOriginalsService } from './document-originals.service.js';

function createObjectStorageMock() {
  return {
    downloadBuffers: vi.fn(),
    downloadBuffer: vi.fn(),
    buildFileUrl: vi.fn(() => '/api/v1/object-storage/s/c/h'),
    uploadBuffers: vi.fn(),
  };
}

const pdfEntry = () => ({
  name: 'doc.pdf',
  type: 'application/pdf',
  hash: 'doc-hash',
  size: 0,
});

describe('DocumentOriginalsService', () => {
  let service: DocumentOriginalsService;
  let objectStorage: ReturnType<typeof createObjectStorageMock>;
  let memoryEncyclopedia: {
    indexEncyclopediaDocuments: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    objectStorage = createObjectStorageMock();
    memoryEncyclopedia = {
      indexEncyclopediaDocuments: vi.fn(async () => null),
    };
    const logger = { warn: vi.fn() } as unknown as CoreLoggerService;
    const manifests = new DocumentManifestService(
      logger,
      objectStorage as unknown as ObjectStorageService,
      {
        renderPages: vi.fn(),
        extractText: vi.fn(async () => ['']),
      } as unknown as PdfService,
    );
    const encyclopedia = new DocumentEncyclopediaService(
      logger,
      memoryEncyclopedia as unknown as MemoryEncyclopediaService,
      objectStorage as unknown as ObjectStorageService,
    );
    service = new DocumentOriginalsService(
      logger,
      manifests,
      encyclopedia,
      objectStorage as unknown as ObjectStorageService,
    );
  });

  function seedPdfManifest(manifest: DocumentManifest) {
    objectStorage.downloadBuffers.mockResolvedValue({
      buffers: [Buffer.from('pdf-bytes')],
      keptMeta: [pdfEntry()],
    });
    objectStorage.downloadBuffer.mockImplementation(
      (_s: string, _c: string, hash: string) =>
        hash.endsWith('.conv')
          ? buildManifestJson(manifest)
          : Buffer.from(`jpeg-${hash}`),
    );
  }

  function lastManifestUpload(): DocumentManifest | null {
    const call = objectStorage.uploadBuffers.mock.calls.findLast((args) => {
      const meta = args[4]?.[0];
      return typeof meta?.hash === 'string' && meta.hash.endsWith('.conv');
    });
    if (!call) return null;
    return JSON.parse(call[3][0].toString('utf-8')) as DocumentManifest;
  }

  it('synthesizes every page when none are referenced', async () => {
    seedPdfManifest({
      kind: 'pdf',
      name: 'doc.pdf',
      pageHashes: ['p1', 'p2', 'p3'],
      text: 'full text',
      pageTexts: ['t1', 't2', 't3'],
    });

    const result = await service.resolveOriginals(
      'sess-1',
      'conv-1',
      'req-1',
      [pdfEntry()],
      new Set(['unrelated-hash']),
    );

    expect(result.pageImageMeta.map((meta) => meta.hash)).toEqual([
      'p1',
      'p2',
      'p3',
    ]);
    expect(result.textSections).toEqual([]);
  });

  it('synthesizes nothing when the client references at least one page', async () => {
    seedPdfManifest({
      kind: 'pdf',
      name: 'doc.pdf',
      pageHashes: ['p1', 'p2', 'p3'],
      text: '',
      pageTexts: ['', '', ''],
    });

    const result = await service.resolveOriginals(
      'sess-1',
      'conv-1',
      'req-1',
      [pdfEntry()],
      new Set(['p2']),
    );

    expect(result.pageImageMeta).toEqual([]);
  });

  it('injects no prompt section for a PDF', async () => {
    seedPdfManifest({
      kind: 'pdf',
      name: 'doc.pdf',
      pageHashes: ['p1'],
      text: 'pdf text layer',
      pageTexts: ['pdf text layer'],
    });

    const result = await service.resolveOriginals(
      'sess-1',
      'conv-1',
      'req-1',
      [pdfEntry()],
      new Set(['p1']),
    );

    expect(result.textSections).toEqual([]);
  });

  it('emits text sections for non-PDF originals without indexing them here', async () => {
    objectStorage.downloadBuffers.mockResolvedValue({
      buffers: [Buffer.from('docx-bytes')],
      keptMeta: [{ name: 'notes.docx', type: 'application/docx', hash: 'd1' }],
    });
    objectStorage.downloadBuffer.mockResolvedValue(
      buildManifestJson({
        kind: 'docx',
        name: 'notes.docx',
        pageHashes: [],
        text: 'extracted text',
      }),
    );

    const result = await service.resolveOriginals(
      'sess-1',
      'conv-1',
      'req-1',
      [{ name: 'notes.docx', type: 'application/docx', hash: 'd1', size: 0 }],
      new Set(['p1']),
    );

    expect(result.pageImageMeta).toEqual([]);
    expect(result.textSections).toEqual([
      {
        name: 'notes.docx',
        text: 'extracted text',
        url: '/api/v1/object-storage/s/c/h',
        mimeType: 'application/docx',
        sizeBytes: 0,
        originalHash: 'd1',
      },
    ]);
    expect(
      memoryEncyclopedia.indexEncyclopediaDocuments,
    ).not.toHaveBeenCalled();
  });

  it('defers selected PDF pages as one typed Vision task', async () => {
    seedPdfManifest({
      kind: 'pdf',
      name: 'doc.pdf',
      pageHashes: ['p1', 'p2', 'p3'],
      text: 't1 t2 t3',
      pageTexts: ['t1', 't2', 't3'],
    });

    const result = await service.resolveOriginals(
      'sess-1',
      'conv-1',
      'req-1',
      [pdfEntry()],
      new Set(['p1', 'p3']),
    );

    expect(result.visionTasks).toEqual([
      expect.objectContaining({
        operation: 'pdf-page',
        documentName: 'doc.pdf',
        pageCount: 3,
        pages: [
          expect.objectContaining({ pageNumber: 1, hash: 'p1' }),
          expect.objectContaining({ pageNumber: 3, hash: 'p3' }),
        ],
      }),
    ]);
  });

  it('ensures the encyclopedia node without changing the existing manifest', async () => {
    seedPdfManifest({
      kind: 'pdf',
      name: 'doc.pdf',
      pageHashes: ['p1'],
      text: 't1',
      pageTexts: ['t1'],
    });

    await service.resolveOriginals(
      'sess-1',
      'conv-1',
      'req-1',
      [pdfEntry()],
      new Set(['p1']),
    );

    expect(lastManifestUpload()).toBeNull();
    expect(memoryEncyclopedia.indexEncyclopediaDocuments).toHaveBeenCalledTimes(
      1,
    );
    expect(
      memoryEncyclopedia.indexEncyclopediaDocuments.mock.calls[0][0]
        .documents[0].content,
    ).toBe('t1');
  });
});
