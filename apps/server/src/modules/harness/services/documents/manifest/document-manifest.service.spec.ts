import type { CoreLoggerService } from '@triplef/core-logger';
import type { PdfPage, PdfService } from '@triplef/pdf';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';
import { buildManifestJson } from '../../../helpers/documents/document-manifest.helper.js';
import { reencodePdfPageImages } from '../../../helpers/documents/re-encode-pdf-pages.helper.js';

import { DocumentManifestService } from './document-manifest.service.js';

vi.mock('../../../helpers/documents/re-encode-pdf-pages.helper.js', () => ({
  reencodePdfPageImages: vi.fn(),
}));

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

describe('DocumentManifestService', () => {
  let service: DocumentManifestService;
  let objectStorage: ReturnType<typeof createObjectStorageMock>;
  let pdfService: {
    renderPages: ReturnType<typeof vi.fn>;
    extractText: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    objectStorage = createObjectStorageMock();
    pdfService = { renderPages: vi.fn(), extractText: vi.fn() };
    pdfService.extractText.mockResolvedValue(['']);
    vi.mocked(reencodePdfPageImages).mockImplementation(
      async (pages: PdfPage[]) =>
        pages.map((page) => ({
          buffer: page.buffer,
          hash: `page-hash-${page.pageNumber}`,
          page: page.pageNumber,
        })),
    );
    service = new DocumentManifestService(
      { warn: vi.fn() } as unknown as CoreLoggerService,
      objectStorage as unknown as ObjectStorageService,
      pdfService as unknown as PdfService,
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

  it('heals and persists a legacy PDF manifest missing page texts', async () => {
    seedPdfManifest({
      kind: 'pdf',
      name: 'doc.pdf',
      pageHashes: ['p1'],
      text: '',
    });
    pdfService.extractText.mockResolvedValue(['healed t1']);

    const resolved = await service.resolveOriginal(
      'sess-1',
      'conv-1',
      'req-1',
      pdfEntry(),
    );

    const uploaded = lastManifestUpload();
    expect(resolved?.pageTexts).toEqual(['healed t1']);
    expect(resolved?.text).toBe('healed t1');
    expect(uploaded?.pageTexts).toEqual(['healed t1']);
    expect(uploaded?.text).toBe('healed t1');
  });

  it('converts and persists a fresh PDF original and its derived pages', async () => {
    objectStorage.downloadBuffer.mockResolvedValue(null);
    pdfService.renderPages.mockResolvedValue([
      { buffer: Buffer.from('png-1'), mimeType: 'image/png', pageNumber: 1 },
      { buffer: Buffer.from('png-2'), mimeType: 'image/png', pageNumber: 2 },
    ]);
    pdfService.extractText.mockResolvedValue(['t1', '']);

    const manifest = await service.convertAndPersist(
      'sess-1',
      'conv-1',
      'req-1',
      pdfEntry(),
      Buffer.from('pdf-bytes'),
    );

    expect(pdfService.renderPages).toHaveBeenCalledWith(
      Buffer.from('pdf-bytes'),
    );
    expect(
      objectStorage.uploadBuffers.mock.calls[0][4].map(
        (meta: { hash: string }) => meta.hash,
      ),
    ).toEqual(['page-hash-1', 'page-hash-2']);
    expect(manifest).toMatchObject({
      kind: 'pdf',
      pageHashes: ['page-hash-1', 'page-hash-2'],
      pageTexts: ['t1', ''],
      text: 't1',
    });
  });
});
