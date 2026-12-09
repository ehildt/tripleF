import { Injectable } from '@nestjs/common';
import type { VisionTask } from '@triplef/agent/schemas';
import { CoreLoggerService } from '@triplef/core-logger';

import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import type { FastifyMultipartMeta } from '../../../dtos/harness-job.dto.js';
import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';
import type { DocumentSection } from '../../../helpers/documents/document-section.types.js';
import { shouldSynthesizePages } from '../../helpers/should-synthesize-pages.helper.js';
import { DocumentEncyclopediaService } from '../encyclopedia/document-encyclopedia.service.js';
import { createDocumentSection } from '../helpers/create-document-section.helper.js';
import { createVisionPdfTask } from '../helpers/create-vision-pdf-task.helper.js';
import { DocumentManifestService } from '../manifest/document-manifest.service.js';

import type { ResolveOriginalsResult } from './document-originals.service.types.js';

/** Resolves conversation originals into prompt content and deferred Vision work. */
@Injectable()
export class DocumentOriginalsService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly manifests: DocumentManifestService,
    private readonly encyclopedia: DocumentEncyclopediaService,
    private readonly objectStorage: ObjectStorageService,
  ) {}

  /** Resolve every original while isolating individual conversion failures. */
  async resolveOriginals(
    sessionId: string | undefined,
    conversationId: string | undefined,
    requestId: string,
    originals: FastifyMultipartMeta[],
    referencedImageHashes: ReadonlySet<string>,
  ): Promise<ResolveOriginalsResult> {
    if (originals.length === 0) {
      return { pageImageMeta: [], textSections: [], visionTasks: [] };
    }

    const pageImageMeta: FastifyMultipartMeta[] = [];
    const textSections: DocumentSection[] = [];
    const visionTasks: VisionTask[] = [];

    for (const entry of originals) {
      try {
        const resolved = await this.resolveOriginalEntry(
          sessionId,
          conversationId,
          requestId,
          entry,
          referencedImageHashes,
        );
        pageImageMeta.push(...resolved.pageImageMeta);
        textSections.push(...resolved.textSections);
        visionTasks.push(...resolved.visionTasks);
      } catch (error) {
        this.logger.warn(DocumentOriginalsService.name, {
          msg: 'Document conversion failed; skipping original',
          requestId,
          step: 'documents',
          hash: entry.hash,
          name: entry.name,
          err: error instanceof Error ? error : new Error(String(error)),
        });
      }
    }

    return { pageImageMeta, textSections, visionTasks };
  }

  /** Resolve one original into independent prompt content and deferred Vision work. */
  private async resolveOriginalEntry(
    sessionId: string | undefined,
    conversationId: string | undefined,
    requestId: string,
    entry: FastifyMultipartMeta,
    referencedImageHashes: ReadonlySet<string>,
  ): Promise<ResolveOriginalsResult> {
    const manifest = await this.manifests.resolveOriginal(
      sessionId,
      conversationId,
      requestId,
      entry,
    );
    if (!manifest) {
      return { pageImageMeta: [], textSections: [], visionTasks: [] };
    }

    if (manifest.kind === 'pdf') {
      this.encyclopedia.indexManifest(
        sessionId,
        conversationId,
        entry,
        manifest,
      );
      const task = createVisionPdfTask({
        sessionId,
        conversationId,
        entry,
        manifest,
        referencedImageHashes,
        buildFileUrl: (session, conversation, hash) =>
          this.objectStorage.buildFileUrl(session, conversation, hash),
      });
      return {
        pageImageMeta: this.toPageImageMeta(
          manifest,
          entry,
          referencedImageHashes,
        ),
        textSections: [],
        visionTasks: task ? [task] : [],
      };
    }

    return {
      pageImageMeta: [],
      textSections: manifest.text.trim()
        ? [
            createDocumentSection({
              sessionId,
              conversationId,
              entry,
              text: manifest.text,
              buildFileUrl: (session, conversation, hash) =>
                this.objectStorage.buildFileUrl(session, conversation, hash),
            }),
          ]
        : [],
      visionTasks: [],
    };
  }

  /** Return fallback PDF page metadata only when no client selection is authoritative. */
  private toPageImageMeta(
    manifest: DocumentManifest,
    entry: FastifyMultipartMeta,
    referencedImageHashes: ReadonlySet<string>,
  ): FastifyMultipartMeta[] {
    if (manifest.kind !== 'pdf') return [];
    if (!shouldSynthesizePages(manifest.pageHashes, referencedImageHashes))
      return [];
    return manifest.pageHashes.map((pageHash, index) => ({
      name: `${entry.name} · page ${index + 1}`,
      type: 'image/jpeg',
      hash: pageHash,
      size: 0,
    }));
  }
}
