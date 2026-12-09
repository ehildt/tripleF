import { Injectable } from '@nestjs/common';

import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import { PdfPageDescribeService } from '../../../domains/vision/pdf-page-describe.service.js';
import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';
import { DocumentEncyclopediaService } from '../encyclopedia/document-encyclopedia.service.js';
import { DocumentManifestService } from '../manifest/document-manifest.service.js';

import type {
  DescribeMissingPagesParams,
  DescribePdfVisionTaskParams,
  DescribePdfVisionTaskResult,
} from './pdf-vision-task.service.types.js';

/** Describes selected PDF pages and persists complete document knowledge. */
@Injectable()
export class PdfVisionTaskService {
  constructor(
    private readonly manifests: DocumentManifestService,
    private readonly encyclopedia: DocumentEncyclopediaService,
    private readonly objectStorage: ObjectStorageService,
    private readonly describeService: PdfPageDescribeService,
  ) {}

  /** Describe missing task pages sequentially and return their completed text. */
  async describePdfTask(
    params: DescribePdfVisionTaskParams,
  ): Promise<DescribePdfVisionTaskResult> {
    for (const entry of params.documents) {
      const resolvedManifest = await this.manifests.resolveOriginal(
        params.sessionId,
        params.conversationId,
        params.requestId,
        entry,
      );
      if (
        !resolvedManifest ||
        resolvedManifest.kind !== 'pdf' ||
        resolvedManifest.name !== params.task.documentName ||
        resolvedManifest.pageHashes.length !== params.task.pageCount ||
        !params.task.pages.every(
          (page) =>
            resolvedManifest.pageHashes[page.pageNumber - 1] === page.hash,
        )
      ) {
        continue;
      }

      const matchedManifest = resolvedManifest;
      let manifest = matchedManifest;
      const missing = params.task.pages.flatMap((page) =>
        matchedManifest.pageDescriptions?.[page.pageNumber - 1] == null
          ? [page.pageNumber - 1]
          : [],
      );
      if (missing.length > 0) {
        manifest = await this.describeMissingPages({
          sessionId: params.sessionId,
          conversationId: params.conversationId,
          requestId: params.requestId,
          unitId: params.unitId,
          domain: params.domain,
          entry,
          manifest: matchedManifest,
          model: params.model,
          missingIndexes: missing,
          abortSignal: params.abortSignal,
          onUsage: params.onUsage,
        });
      }
      const completedManifest = manifest;
      if (!completedManifest) {
        throw new Error(
          `No converted manifest matches Vision task ${params.task.documentName}`,
        );
      }
      this.encyclopedia.indexManifest(
        params.sessionId,
        params.conversationId,
        entry,
        completedManifest,
      );

      return {
        documentName: completedManifest.name,
        pageCount: completedManifest.pageHashes.length,
        pages: params.task.pages.map((page) => {
          const text =
            completedManifest.pageDescriptions?.[page.pageNumber - 1];
          if (text == null) {
            throw new Error(
              `PDF page ${page.pageNumber} of ${completedManifest.name} has no description`,
            );
          }
          return { pageNumber: page.pageNumber, text };
        }),
      };
    }
    throw new Error(
      `No converted document matches Vision task ${params.task.documentName}`,
    );
  }

  /** Download, describe, and persist only missing pages after successful execution. */
  private async describeMissingPages(
    params: DescribeMissingPagesParams,
  ): Promise<DocumentManifest> {
    const {
      sessionId,
      conversationId,
      requestId,
      unitId,
      domain,
      entry,
      manifest,
      model,
      missingIndexes,
      abortSignal,
      onUsage,
    } = params;
    const pages: Array<{ buffer: Buffer; pageNumber: number }> = [];
    for (const index of missingIndexes) {
      const buffer = await this.objectStorage.downloadBuffer(
        sessionId,
        conversationId,
        manifest.pageHashes[index],
      );
      if (!buffer) {
        throw new Error(
          `PDF page ${index + 1} of ${manifest.name} is missing from object storage`,
        );
      }
      pages.push({ buffer, pageNumber: index + 1 });
    }
    if (!pages.length) return manifest;

    const descriptions = await this.describeService.describePages({
      model,
      documentName: manifest.name,
      pageCount: manifest.pageHashes.length,
      pages,
      requestId,
      unitId,
      domain,
      abortSignal,
      onUsage,
    });
    if (!descriptions.size) return manifest;

    const pageDescriptions =
      manifest.pageDescriptions ??
      new Array<string | null>(manifest.pageHashes.length).fill(null);
    for (const [pageNumber, description] of descriptions) {
      pageDescriptions[pageNumber - 1] = description;
    }
    const enriched = { ...manifest, pageDescriptions };
    await this.manifests.persistManifest(
      sessionId,
      conversationId,
      requestId,
      entry,
      enriched,
    );
    return enriched;
  }
}
