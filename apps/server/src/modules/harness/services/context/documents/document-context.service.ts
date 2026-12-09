import { Injectable } from '@nestjs/common';

import { DocumentOriginalsService } from '../../documents/originals/document-originals.service.js';
import { truncateDocumentSection } from '../../helpers/truncate-document-section.helper.js';

import { mergeDocumentMeta } from './helpers/merge-document-meta.helper.js';
import type {
  DocumentContextResult,
  ResolveDocumentContextParams,
} from './document-context.service.types.js';

/** Resolves referenced/new originals into document-owned parent context. */
@Injectable()
export class DocumentContextService {
  constructor(private readonly documentOriginals: DocumentOriginalsService) {}

  /** Merge, resolve, and truncate document context without altering stored full sections. */
  async resolve(
    params: ResolveDocumentContextParams,
  ): Promise<DocumentContextResult> {
    const originals = mergeDocumentMeta({
      referenced: params.referencedOriginals,
      incoming: params.incoming,
    });
    const attachedPageHashes = new Set(
      params.attachedImages.map((entry) => entry.hash),
    );
    const resolved = await this.documentOriginals.resolveOriginals(
      params.sessionId,
      params.conversationId,
      params.requestId,
      originals,
      attachedPageHashes,
    );
    const pageImageMeta = resolved.pageImageMeta.filter(
      (entry) => !attachedPageHashes.has(entry.hash),
    );
    const limit = params.documentTextLimit;
    const promptSections =
      limit === undefined || limit <= 0
        ? resolved.textSections
        : resolved.textSections.map((section) =>
            truncateDocumentSection(section, limit),
          );

    return {
      originals,
      pageImageMeta,
      textSections: resolved.textSections,
      promptSections,
      visionTasks: resolved.visionTasks,
    };
  }
}
