import type { VisionTask } from '@triplef/agent/schemas';
import type { CoreLoggerService } from '@triplef/core-logger';
import type { PdfService } from '@triplef/pdf';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { MemoryEncyclopediaService } from '../../../../memory-client/services/memory-encyclopedia.service.js';
import type { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import type { PdfPageDescribeService } from '../../../domains/vision/pdf-page-describe.service.js';
import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';
import { buildManifestJson } from '../../../helpers/documents/document-manifest.helper.js';
import { DocumentEncyclopediaService } from '../encyclopedia/document-encyclopedia.service.js';
import { DocumentManifestService } from '../manifest/document-manifest.service.js';

import { PdfVisionTaskService } from './pdf-vision-task.service.js';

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

function pdfTask(
  pageNumbers: number[],
  pageHashes = ['p1', 'p2', 'p3'],
): Extract<VisionTask, { operation: 'pdf-page' }> {
  return {
    operation: 'pdf-page',
    task: 'Transcribe selected pages',
    preprocessing: { resize: false, variants: [] },
    documentName: 'doc.pdf',
    pageCount: pageHashes.length,
    pages: pageNumbers.map((pageNumber) => ({
      pageNumber,
      hash: pageHashes[pageNumber - 1],
      name: `doc.pdf · page ${pageNumber}`,
      url: `/storage/${pageHashes[pageNumber - 1]}`,
      mimeType: 'image/jpeg',
    })),
  };
}

describe('PdfVisionTaskService', () => {
  let service: PdfVisionTaskService;
  let objectStorage: ReturnType<typeof createObjectStorageMock>;
  let describeService: { describePages: ReturnType<typeof vi.fn> };
  let memoryEncyclopedia: {
    indexEncyclopediaDocuments: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    objectStorage = createObjectStorageMock();
    describeService = { describePages: vi.fn() };
    memoryEncyclopedia = {
      indexEncyclopediaDocuments: vi.fn(async () => null),
    };
    describeService.describePages.mockResolvedValue(new Map());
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
    service = new PdfVisionTaskService(
      manifests,
      encyclopedia,
      objectStorage as unknown as ObjectStorageService,
      describeService as unknown as PdfPageDescribeService,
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

  it('describes only missing pages and persists their descriptions', async () => {
    seedPdfManifest({
      kind: 'pdf',
      name: 'doc.pdf',
      pageHashes: ['p1', 'p2', 'p3'],
      text: 't1 t2 t3',
      pageTexts: ['t1', 't2', 't3'],
      pageDescriptions: [null, 'existing d2', null],
    });
    describeService.describePages.mockResolvedValue(
      new Map([
        [1, 'd1'],
        [3, 'd3'],
      ]),
    );

    await expect(
      service.describePdfTask({
        task: pdfTask([1, 2, 3]),
        documents: [pdfEntry()],
        sessionId: 'sess-1',
        conversationId: 'conv-1',
        requestId: 'req-1',
        unitId: 'vision-1',
        domain: 'vision',
        model: 'vision-model',
      }),
    ).resolves.toEqual({
      documentName: 'doc.pdf',
      pageCount: 3,
      pages: [
        { pageNumber: 1, text: 'd1' },
        { pageNumber: 2, text: 'existing d2' },
        { pageNumber: 3, text: 'd3' },
      ],
    });

    expect(describeService.describePages).toHaveBeenCalledTimes(1);
    const call = describeService.describePages.mock.calls[0][0];
    expect(call).toMatchObject({
      model: 'vision-model',
      documentName: 'doc.pdf',
      pageCount: 3,
      requestId: 'req-1',
      unitId: 'vision-1',
      domain: 'vision',
    });
    expect(
      call.pages.map((page: { pageNumber: number }) => page.pageNumber),
    ).toEqual([1, 3]);
    expect(lastManifestUpload()?.pageDescriptions).toEqual([
      'd1',
      'existing d2',
      'd3',
    ]);
    expect(
      memoryEncyclopedia.indexEncyclopediaDocuments.mock.calls[0][0]
        .documents[0].content,
    ).toBe(['t1', 'd1', 't2', 'existing d2', 't3', 'd3'].join('\n\n'));
  });

  it('never re-describes pages that already have a description', async () => {
    seedPdfManifest({
      kind: 'pdf',
      name: 'doc.pdf',
      pageHashes: ['p1'],
      text: 't1',
      pageTexts: ['t1'],
      pageDescriptions: ['already described'],
    });

    await service.describePdfTask({
      task: pdfTask([1], ['p1']),
      documents: [pdfEntry()],
      sessionId: 'sess-1',
      conversationId: 'conv-1',
      requestId: 'req-1',
      unitId: 'vision-1',
      domain: 'vision',
      model: 'vision-model',
    });

    expect(describeService.describePages).not.toHaveBeenCalled();
    expect(lastManifestUpload()).toBeNull();
    expect(
      memoryEncyclopedia.indexEncyclopediaDocuments.mock.calls[0][0]
        .documents[0].content,
    ).toBe(['t1', 'already described'].join('\n\n'));
  });

  it('leaves the manifest untouched when the describe call fails', async () => {
    seedPdfManifest({
      kind: 'pdf',
      name: 'doc.pdf',
      pageHashes: ['p1'],
      text: 't1',
      pageTexts: ['t1'],
    });
    describeService.describePages.mockRejectedValue(
      new Error('model exploded'),
    );

    await expect(
      service.describePdfTask({
        task: pdfTask([1], ['p1']),
        documents: [pdfEntry()],
        sessionId: 'sess-1',
        conversationId: 'conv-1',
        requestId: 'req-1',
        unitId: 'vision-1',
        domain: 'vision',
        model: 'vision-model',
      }),
    ).rejects.toThrow('model exploded');

    expect(lastManifestUpload()).toBeNull();
    expect(
      memoryEncyclopedia.indexEncyclopediaDocuments,
    ).not.toHaveBeenCalled();
  });
});
