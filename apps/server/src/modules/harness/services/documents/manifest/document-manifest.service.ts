import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';
import { PdfService } from '@triplef/pdf';

import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import type { FastifyMultipartMeta } from '../../../dtos/harness-job.dto.js';
import {
  classifyDocumentKind,
  type DocumentKind,
} from '../../../helpers/documents/classify-document-kind.helper.js';
import { convertDocx } from '../../../helpers/documents/convert-docx.helper.js';
import type { DocumentManifest } from '../../../helpers/documents/document-manifest.helper.js';
import {
  buildManifestHash,
  buildManifestJson,
  parseManifestJson,
} from '../../../helpers/documents/document-manifest.helper.js';
import { extractTextFromPptxBuffer } from '../../../helpers/documents/extract-text-from-pptx-buffer.helper.js';
import { reencodePdfPageImages } from '../../../helpers/documents/re-encode-pdf-pages.helper.js';
import { mapPageMeta } from '../../helpers/map-page-meta.helper.js';

import type { BuiltDocumentManifest } from './document-manifest.service.types.js';

const MANIFEST_CONTENT_TYPE = 'application/json';

/** Owns original conversion, manifest healing, and object-storage persistence. */
@Injectable()
export class DocumentManifestService {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly objectStorage: ObjectStorageService,
    private readonly pdfService: PdfService,
  ) {}

  /** Load an original's manifest, converting and persisting it when absent. */
  async resolveOriginal(
    sessionId: string | undefined,
    conversationId: string | undefined,
    requestId: string,
    entry: FastifyMultipartMeta,
  ): Promise<DocumentManifest | null> {
    const download = await this.objectStorage.downloadBuffers(
      sessionId,
      conversationId,
      [entry],
    );
    if (download.buffers.length === 0) return null;

    return this.convertAndPersist(
      sessionId,
      conversationId,
      requestId,
      entry,
      download.buffers[0],
    );
  }

  /** Reuse, heal, or create one original's manifest and derived page images. */
  async convertAndPersist(
    sessionId: string | undefined,
    conversationId: string | undefined,
    requestId: string,
    entry: FastifyMultipartMeta,
    buffer: Buffer,
  ): Promise<DocumentManifest | null> {
    const existing = await this.objectStorage.downloadBuffer(
      sessionId,
      conversationId,
      buildManifestHash(entry.hash),
    );
    if (existing) {
      const manifest = parseManifestJson(existing);
      if (manifest?.kind === 'pdf' && !manifest.pageTexts) {
        const pageTexts = await this.extractPdfPageTexts(
          requestId,
          entry.name,
          buffer,
        );
        if (pageTexts) {
          const healedManifest = this.toHealedPdfManifest(manifest, pageTexts);
          await this.persistManifest(
            sessionId,
            conversationId,
            requestId,
            entry,
            healedManifest,
          );
          return healedManifest;
        }
      }
      if (manifest) return manifest;
    }

    const kind = classifyDocumentKind(entry.type, entry.name);
    const manifest = await this.buildManifest(
      kind,
      entry.name,
      buffer,
      requestId,
    );

    if (manifest.pageBuffers.length > 0) {
      await this.objectStorage.uploadBuffers(
        sessionId,
        conversationId,
        requestId,
        manifest.pageBuffers.map((page) => page.buffer),
        manifest.pageBuffers.map((page) => mapPageMeta(page, entry.name)),
      );
    }

    await this.persistManifest(
      sessionId,
      conversationId,
      requestId,
      entry,
      manifest.json,
    );

    return manifest.json;
  }

  /** Persist one conversion manifest under the original's hash. */
  async persistManifest(
    sessionId: string | undefined,
    conversationId: string | undefined,
    requestId: string,
    entry: FastifyMultipartMeta,
    manifest: DocumentManifest,
  ): Promise<void> {
    const manifestJson = buildManifestJson(manifest);
    await this.objectStorage.uploadBuffers(
      sessionId,
      conversationId,
      requestId,
      [manifestJson],
      [
        {
          name: `${entry.name} conversion manifest`,
          type: MANIFEST_CONTENT_TYPE,
          hash: buildManifestHash(entry.hash),
          size: manifestJson.length,
        },
      ],
    );
  }

  /** A legacy pdf manifest completed with its per-page text layer. */
  private toHealedPdfManifest(
    manifest: DocumentManifest,
    pageTexts: string[],
  ): DocumentManifest {
    return {
      ...manifest,
      pageTexts,
      text: pageTexts.filter(Boolean).join('\n\n'),
    };
  }

  /** Extract text without freezing a transient extraction failure into the manifest. */
  private async extractPdfPageTexts(
    requestId: string,
    name: string,
    buffer: Buffer,
  ): Promise<string[] | null> {
    try {
      return await this.pdfService.extractText(buffer);
    } catch (error) {
      this.logger.warn(DocumentManifestService.name, {
        msg: 'PDF text-layer extraction failed; pages only',
        requestId,
        step: 'documents',
        name,
        err: error instanceof Error ? error : new Error(String(error)),
      });
      return null;
    }
  }

  /** Render and encode PDF pages into their derived storage artifacts. */
  private async renderPdfPages(
    buffer: Buffer,
  ): Promise<BuiltDocumentManifest['pageBuffers']> {
    const pages = await this.pdfService.renderPages(buffer);
    return reencodePdfPageImages(pages);
  }

  /** Convert one original buffer into its manifest and derived artifacts. */
  private async buildManifest(
    kind: DocumentKind,
    name: string,
    buffer: Buffer,
    requestId: string,
  ): Promise<BuiltDocumentManifest> {
    if (kind === 'pdf') {
      const [pageBuffers, pageTexts] = await Promise.all([
        this.renderPdfPages(buffer),
        this.extractPdfPageTexts(requestId, name, buffer),
      ]);
      return {
        json: {
          kind,
          name,
          pageHashes: pageBuffers.map((page) => page.hash),
          text: (pageTexts ?? []).filter(Boolean).join('\n\n'),
          ...(pageTexts ? { pageTexts } : {}),
        },
        pageBuffers,
      };
    }

    if (kind === 'docx') {
      const { html, text } = await convertDocx(buffer);
      return {
        json: { kind, name, pageHashes: [], text, html },
        pageBuffers: [],
      };
    }

    if (kind === 'pptx') {
      const text = await extractTextFromPptxBuffer(buffer);
      return {
        json: { kind, name, pageHashes: [], text, slides: text.split('\n\n') },
        pageBuffers: [],
      };
    }

    return {
      json: { kind, name, pageHashes: [], text: buffer.toString('utf-8') },
      pageBuffers: [],
    };
  }
}
