import { Test, TestingModule } from '@nestjs/testing';
import type { VisionTask } from '@triplef/agent/schemas';
import { vi } from 'vitest';

import { DocumentOriginalsService } from '../../documents/originals/document-originals.service.js';

import { DocumentContextService } from './document-context.service.js';

describe('DocumentContextService', () => {
  let service: DocumentContextService;
  let documentOriginals: DocumentOriginalsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DocumentContextService,
        {
          provide: DocumentOriginalsService,
          useValue: { resolveOriginals: vi.fn() },
        },
      ],
    }).compile();

    service = module.get<DocumentContextService>(DocumentContextService);
    documentOriginals = module.get<DocumentOriginalsService>(
      DocumentOriginalsService,
    );
  });

  it('resolves originals, filters attached pages, and preserves full sections', async () => {
    const fullSection = {
      name: 'new.txt',
      text: 'abcdef',
      url: '/files/new-doc',
    };
    const visionTasks: VisionTask[] = [
      {
        operation: 'describe',
        task: 'Describe the image',
        images: [
          {
            url: '/files/image',
            name: 'image.png',
            hash: 'image-hash',
            mimeType: 'image/png',
          },
        ],
        preprocessing: { resize: true, variants: [] },
      },
    ];
    const attachedPage = {
      name: 'doc.pdf · page 1',
      type: 'image/jpeg',
      hash: 'attached-page',
    };
    const fallbackPage = {
      name: 'doc.pdf · page 2',
      type: 'image/jpeg',
      hash: 'fallback-page',
    };
    vi.mocked(documentOriginals.resolveOriginals).mockResolvedValue({
      pageImageMeta: [attachedPage, fallbackPage],
      textSections: [fullSection],
      visionTasks,
    });

    const result = await service.resolve({
      sessionId: 'session-1',
      conversationId: 'conversation-1',
      requestId: 'request-1',
      referencedOriginals: [{ name: 'ref.txt', hash: 'ref-doc' }],
      incoming: [{ name: 'new.txt', type: 'text/plain', hash: 'new-doc' }],
      attachedImages: [attachedPage],
      documentTextLimit: 3,
    });

    expect(documentOriginals.resolveOriginals).toHaveBeenCalledWith(
      'session-1',
      'conversation-1',
      'request-1',
      [
        { name: 'ref.txt', type: '', hash: 'ref-doc' },
        { name: 'new.txt', type: 'text/plain', hash: 'new-doc' },
      ],
      new Set(['attached-page']),
    );
    expect(result.originals).toHaveLength(2);
    expect(result.pageImageMeta).toEqual([fallbackPage]);
    expect(result.textSections).toEqual([fullSection]);
    expect(result.promptSections).toEqual([{ ...fullSection, text: 'abc' }]);
    expect(result.visionTasks).toBe(visionTasks);
  });

  it.each([undefined, 0, -1])(
    'does not truncate prompt sections for limit %s',
    async (documentTextLimit) => {
      const fullSection = {
        name: 'doc.txt',
        text: 'abcdef',
        url: '/files/doc',
      };
      vi.mocked(documentOriginals.resolveOriginals).mockResolvedValue({
        pageImageMeta: [],
        textSections: [fullSection],
        visionTasks: [],
      });

      const result = await service.resolve({
        requestId: 'request-1',
        referencedOriginals: [],
        incoming: [],
        attachedImages: [],
        documentTextLimit,
      });

      expect(result.promptSections).toEqual([fullSection]);
    },
  );
});
