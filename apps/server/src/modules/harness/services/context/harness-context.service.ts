import { Injectable } from '@nestjs/common';
import { OllamaApiService } from '@triplef/ollama-api';
import { Job } from 'bullmq';

import { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import { OllamaConfigService } from '../../../ollama/configs/ollama-config.service.js';
import { SharpService } from '../../../sharp/services/sharp.service.js';
import { HarnessJobPayload } from '../../dtos/harness-job.dto.js';
import type { DocumentSection } from '../../helpers/documents/document-section.types.js';
import { parseSessionMetadata } from '../../helpers/json/parse-session-metadata.helper.js';
import { buildImageDisabledNotice } from '../../helpers/media/build-image-disabled-notice.helper.js';
import { buildImageFingerprint } from '../../helpers/media/build-image-fingerprint.helper.js';
import { buildVisionExclusionNotice } from '../../helpers/media/build-vision-exclusion-notice.helper.js';
import { isImageContentType } from '../../helpers/media-classification/is-image-content-type.helper.js';
import { buildChatRequest } from '../../helpers/request/build-chat-request.helper.js';
import { normalizeHarnessJobPayload } from '../../jobs/normalize-harness-job-payload.helper.js';
import { HarnessContext } from '../context/harness-context.types.js';
import { DocumentOriginalsService } from '../documents/originals/document-originals.service.js';
import type { AssistantId } from '../engine/harness-step.types.js';
import { HarnessStepRegistryService } from '../engine/harness-step-registry.service.js';
import { mapFileEntry } from '../helpers/map-file-entry.helper.js';
import { mapReferencedDocument } from '../helpers/map-referenced-document.helper.js';
import { truncateDocumentSection } from '../helpers/truncate-document-section.helper.js';

@Injectable()
export class HarnessContextService {
  constructor(
    private readonly documentOriginals: DocumentOriginalsService,
    private readonly objectStorage: ObjectStorageService,
    private readonly ollamaConfigService: OllamaConfigService,
    private readonly ollamaApiService: OllamaApiService,
    private readonly sharpService: SharpService,
    private readonly stepRegistryService: HarnessStepRegistryService,
  ) {}

  async buildContext(job: Job<HarnessJobPayload>): Promise<HarnessContext> {
    const payload = normalizeHarnessJobPayload(job.data);
    if (payload.kind !== 'parent-request') {
      throw new Error('Harness context requires a parent-request job');
    }
    const { filters, meta } = payload;
    const requestId = payload.requestId;
    const sessionId = filters.sessionId;
    const memoryPartition = filters.memoryPartition;
    const memoryCognition = filters.memoryCognition;
    // Milestone 0 activates only the primary Assistant. Later phases replace
    // this static selection with the validated classifier execution plan.
    const activeDomains: AssistantId[] = ['assistant'];
    const requestRegistry = this.stepRegistryService.createRequestRegistry({
      domains: activeDomains,
    });

    const sessionMetadata = parseSessionMetadata(filters.sessionMetadata);
    const referencedMeta = sessionMetadata?.images ?? [];
    const referencedOriginals = sessionMetadata?.originals ?? [];
    const hasNewImages = (filters.hasNewImages ?? false) && meta.length > 0;

    this.validateInput(meta);

    const allMeta = this.mergeMeta(referencedMeta, meta);
    // Uploaded images and document originals both travel as meta entries;
    // originals are converted here (pdf → page images, docx/pptx/text →
    // extracted text in object-storage manifests) so their derived content can reach
    // the model: page images ride the image pipeline, text sections are
    // injected into the prompt (text needs no vision capability; pdf pages
    // are vision-gated together with the images below).
    const imageUploadMeta = allMeta.filter((entry) =>
      isImageContentType(entry.type),
    );
    const documentUploadMeta = allMeta.filter(
      (entry) => !isImageContentType(entry.type),
    );
    const documentMeta = this.mergeDocuments(
      referencedOriginals,
      documentUploadMeta,
    );

    // Page images already ride in as referenced images (the client registers
    // them at select time). The conversion service treats a referenced page as
    // an authoritative selection: it only synthesizes pages for originals with
    // no referenced pages at all (bootstrap fallback for legacy clients).
    const attachedPageHashes = new Set(
      imageUploadMeta.map((entry) => entry.hash),
    );

    // Milestone 0 deliberately registers no execute/vision worker. Exclude
    // image behavior until VisionAssistant owns preprocessing and model calls.
    const imageBehaviorEnabled = requestRegistry.has('execute');

    // One capability probe per job, shared by the document pipeline (pdf page
    // descriptions need a vision model) and the image gate below. Lazy, so a
    // text-only turn never pays for it.
    let visionSupport: boolean | undefined;
    const resolveVisionSupport = async (): Promise<boolean> => {
      if (!imageBehaviorEnabled) return false;
      if (visionSupport !== undefined) return visionSupport;
      visionSupport = filters.model
        ? await this.ollamaApiService.supportsCapability(
            filters.model,
            'vision',
          )
        : false;
      return visionSupport;
    };

    const resolvedDocuments = await this.documentOriginals.resolveOriginals(
      sessionId,
      filters.conversationId,
      requestId,
      documentMeta,
      attachedPageHashes,
    );
    // Belt-and-braces dedup for the fallback path — never attach the same
    // page twice.
    const newPageImageMeta = resolvedDocuments.pageImageMeta.filter(
      (entry) => !attachedPageHashes.has(entry.hash),
    );
    const imageMeta = [...imageUploadMeta, ...newPageImageMeta];
    const hasImages = imageMeta.length > 0;

    // Every file of this turn (attachments, referenced images, page images,
    // document originals) rides the embedding payload by storage url so
    // recalled memory points can reference their files.
    const files = [
      ...imageMeta.map((entry) =>
        mapFileEntry(
          entry,
          this.objectStorage.buildFileUrl(
            sessionId,
            filters.conversationId,
            entry.hash,
          ),
        ),
      ),
      ...documentMeta.map((entry) =>
        mapFileEntry(
          entry,
          this.objectStorage.buildFileUrl(
            sessionId,
            filters.conversationId,
            entry.hash,
          ),
        ),
      ),
    ];

    let buffers: Buffer[] = [];
    let visionExcluded = false;
    let effectiveMeta = imageMeta;

    if (hasImages) {
      const supportsVision = await resolveVisionSupport();

      if (supportsVision) {
        const download = await this.objectStorage.downloadBuffers(
          sessionId,
          filters.conversationId,
          imageMeta,
        );
        buffers = download.buffers;

        effectiveMeta = await this.fingerprintMeta(buffers, download.keptMeta);
      } else {
        visionExcluded = true;
        effectiveMeta = [];
      }
    }

    const notice = visionExcluded
      ? imageBehaviorEnabled
        ? buildVisionExclusionNotice(filters.model!, imageMeta)
        : buildImageDisabledNotice(imageMeta)
      : undefined;

    const request = buildChatRequest(
      buffers,
      '',
      filters,
      this.ollamaConfigService.config.keepAlive,
      undefined,
      notice,
      this.truncateDocumentSections(
        resolvedDocuments.textSections,
        filters.documentTextLimit,
      ),
    );

    if (visionExcluded) {
      request.messages = request.messages.map((message) =>
        message.images?.length ? { ...message, images: undefined } : message,
      );
    }

    const lastUserPrompt = filters.prompt
      ?.filter((p) => p.role === 'user')
      ?.at(-1)?.content;

    // Seed only the core and activated domain steps from the same selective
    // registry policy used by the engine; inactive domains never enter state.
    const stepsMap: HarnessContext['steps'] = new Map();
    for (const id of requestRegistry.keys()) {
      stepsMap.set(id, { status: 'idle' });
    }

    return {
      requestId,
      sessionId,
      memoryPartition,
      memoryCognition,
      // Preprocessing resolves from the live server-side config at execution
      // time: the next query — fresh or requeued — always uses the latest
      // Settings values, never whatever the client sent.
      filters: {
        ...filters,
        preprocessing: this.sharpService.buildOptions(),
      },
      model: request.model,
      request,
      processedMeta: effectiveMeta,
      buffers,
      files,
      documentSections: resolvedDocuments.textSections,
      documentOriginals: documentMeta.map((entry) => ({ ...entry })),
      visionTasks: resolvedDocuments.visionTasks,
      roomId: filters.roomId,
      event: filters.event,
      stream: filters.stream ?? false,
      hasNewImages: hasNewImages && !visionExcluded,
      visionExcluded,
      lastUserPrompt,
      abortSignal: new AbortController().signal,
      activeDomains,
      steps: stepsMap,
      outputs: {
        toolResults: [],
        selectedPlan: [],
        domainDependencies: [],
        domainSubscriptions: [],
        domainResults: [],
        domainEvents: [],
      },
      done: false,
    };
  }

  private validateInput(meta: unknown): void {
    if (!Array.isArray(meta)) throw new Error('Invalid meta');
  }

  /**
   * Merge originals referenced from earlier turns with the freshly uploaded
   * ones (incoming entries win — they carry the true content type).
   */
  private mergeDocuments(
    referencedDocuments: Array<{ name: string; hash: string; type?: string }>,
    incoming: HarnessJobPayload['meta'],
  ): HarnessJobPayload['meta'] {
    const seen = new Set(incoming.map((entry) => entry.hash));
    const merged = referencedDocuments
      .filter((entry) => !seen.has(entry.hash))
      .map(mapReferencedDocument);
    return [...merged, ...incoming];
  }

  /** Cap each document section's text at the client-configured limit. */
  private truncateDocumentSections(
    sections: DocumentSection[],
    limit: number | undefined,
  ): DocumentSection[] {
    if (limit === undefined || limit <= 0) return sections;
    return sections.map((section) => truncateDocumentSection(section, limit));
  }

  private async fingerprintMeta(
    buffers: Buffer[],
    meta: HarnessJobPayload['meta'],
  ): Promise<HarnessJobPayload['meta']> {
    const results: HarnessJobPayload['meta'] = [];

    for (let i = 0; i < buffers.length; i++) {
      const entry = meta[i];
      if (!entry) continue;

      try {
        const fingerprint = await buildImageFingerprint(buffers[i]);
        results.push({
          ...entry,
          fingerprint,
          source: entry.source ?? 'local',
        });
      } catch {
        results.push({ ...entry, source: entry.source ?? 'local' });
      }
    }

    return results;
  }

  private mergeMeta(
    referenced: Array<{ name: string; hash: string; source?: string }>,
    incoming: HarnessJobPayload['meta'],
  ): HarnessJobPayload['meta'] {
    const seen = new Set<string>();
    const result: HarnessJobPayload['meta'] = [];

    for (const entry of referenced) {
      if (seen.has(entry.hash)) continue;
      seen.add(entry.hash);
      result.push({
        name: entry.name,
        type: 'image/*',
        hash: entry.hash,
        source:
          entry.source === 'cloud' ? ('cloud' as const) : ('local' as const),
      });
    }

    for (const entry of incoming) {
      if (seen.has(entry.hash)) continue;
      seen.add(entry.hash);
      result.push(entry);
    }

    return result;
  }
}
