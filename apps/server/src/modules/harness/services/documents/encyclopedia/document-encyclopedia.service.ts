import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import { MemoryEncyclopediaService } from '../../../../memory-client/services/memory-encyclopedia.service.js';
import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import type { FastifyMultipartMeta } from '../../../dtos/harness-job.dto.js';
import { composeEncyclopediaContent } from '../../../helpers/documents/compose-encyclopedia-content.helper.js';
import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';
import { mapDocumentSection } from '../../engine/steps/helpers/map-document-section.helper.js';
import { createDocumentSection } from '../helpers/create-document-section.helper.js';

/** Owns best-effort document indexing into the Memory encyclopedia. */
@Injectable()
export class DocumentEncyclopediaService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly memoryEncyclopedia: MemoryEncyclopediaService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  /** Index extracted text and known page descriptions without blocking a turn. */
  indexManifest(
    sessionId: string | undefined,
    conversationId: string | undefined,
    entry: FastifyMultipartMeta,
    manifest: DocumentManifest,
  ): void {
    const content = composeEncyclopediaContent(manifest);
    if (!content) return;
    void this.indexManifestContent(sessionId, conversationId, entry, content);
  }

  /** Delegate one document while containing Memory outages in application logs. */
  private async indexManifestContent(
    sessionId: string | undefined,
    conversationId: string | undefined,
    entry: FastifyMultipartMeta,
    content: string,
  ): Promise<void> {
    try {
      await this.memoryEncyclopedia.indexEncyclopediaDocuments({
        documents: [
          mapDocumentSection(
            createDocumentSection({
              sessionId,
              conversationId,
              entry,
              text: content,
              buildFileUrl: (session, conversation, hash) =>
                this.objectStorage.buildFileUrl(session, conversation, hash),
            }),
          ),
        ],
        partitionScope: sessionId,
      });
    } catch (error) {
      this.logger.warn(DocumentEncyclopediaService.name, {
        msg: 'Encyclopedia delegation failed',
        step: 'documents',
        hash: entry.hash,
        name: entry.name,
        err: error instanceof Error ? error : new Error(String(error)),
      });
    }
  }
}
