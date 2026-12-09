import { randomUUID } from 'node:crypto';

import { Injectable } from '@nestjs/common';

import { mapPageImage } from '../helpers/map-page-image.helper.js';

import { DocumentEncyclopediaService } from './encyclopedia/document-encyclopedia.service.js';
import { DocumentManifestService } from './manifest/document-manifest.service.js';
import type {
  ConvertedDocumentResult,
  DocumentConversionPayload,
} from './document-conversion.service.types.js';

/** Converts and indexes one select-time upload batch. */
@Injectable()
export class DocumentConversionService {
  constructor(
    private readonly manifests: DocumentManifestService,
    private readonly encyclopedia: DocumentEncyclopediaService,
  ) {}

  /** Convert each supplied original and return dashboard-ready references. */
  async convertDocuments(
    sessionId: string | undefined,
    conversationId: string | undefined,
    payloads: DocumentConversionPayload[],
  ): Promise<ConvertedDocumentResult[]> {
    const documents: ConvertedDocumentResult[] = [];
    const requestId = randomUUID();
    for (const { buffer, meta } of payloads) {
      const manifest = await this.manifests.convertAndPersist(
        sessionId,
        conversationId,
        requestId,
        meta,
        buffer,
      );
      if (!manifest) continue;
      this.encyclopedia.indexManifest(
        sessionId,
        conversationId,
        meta,
        manifest,
      );
      documents.push({
        name: meta.name,
        hash: meta.hash,
        type: meta.type,
        kind: manifest.kind,
        pageImages:
          manifest.kind === 'pdf'
            ? manifest.pageHashes.map((hash, index) =>
                mapPageImage(hash, index, meta.name),
              )
            : undefined,
      });
    }

    return documents;
  }
}
