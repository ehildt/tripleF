import { Injectable } from '@nestjs/common';
import { Job } from 'bullmq';

import type { HarnessDomainRun } from '../../../../generated/prisma/client.js';
import { ObjectStorageService } from '../../../object-storage/services/object-storage.service.js';
import { OllamaConfigService } from '../../../ollama/configs/ollama-config.service.js';
import { SharpService } from '../../../sharp/services/sharp.service.js';
import { parseSessionMetadata } from '../../helpers/json/parse-session-metadata.helper.js';
import { isImageContentType } from '../../helpers/media-classification/is-image-content-type.helper.js';
import { buildChatRequest } from '../../helpers/request/build-chat-request.helper.js';
import { HarnessQueueJobPayloadSchema } from '../../jobs/harness-job-payload.schema.js';
import { HarnessContext } from '../context/harness-context.types.js';
import type { AssistantId } from '../engine/harness-step.types.js';
import { HarnessStepRegistryService } from '../engine/harness-step-registry.service.js';
import { mapFileEntry } from '../helpers/map-file-entry.helper.js';

import { DocumentContextService } from './documents/document-context.service.js';
import { mergeImageMeta } from './images/helpers/merge-image-meta.helper.js';
import { ImageContextService } from './images/image-context.service.js';

@Injectable()
export class HarnessContextService {
  constructor(
    private readonly documents: DocumentContextService,
    private readonly images: ImageContextService,
    private readonly objectStorage: ObjectStorageService,
    private readonly ollamaConfigService: OllamaConfigService,
    private readonly sharpService: SharpService,
    private readonly stepRegistryService: HarnessStepRegistryService,
  ) {}

  async buildContext(job: Job<unknown>): Promise<HarnessContext> {
    return this.buildPayloadContext(job.data);
  }

  /** Rebuild from durable input, independently of BullMQ parent retention. */
  async buildStoredContext(
    run: HarnessDomainRun,
    fallbackPayload?: unknown,
  ): Promise<HarnessContext> {
    const payload = run.parentPayload ?? fallbackPayload;

    if (payload === null || payload === undefined)
      throw new Error('Harness durable parent payload is missing');

    return this.buildPayloadContext(payload);
  }

  private async buildPayloadContext(input: unknown): Promise<HarnessContext> {
    const payload = HarnessQueueJobPayloadSchema.parse(input);
    if (payload.kind !== 'parent-request')
      throw new Error('Harness context requires a parent-request job');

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

    const allMeta = mergeImageMeta({
      referenced: referencedMeta,
      incoming: meta,
    });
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

    const documents = await this.documents.resolve({
      sessionId,
      conversationId: filters.conversationId,
      requestId,
      referencedOriginals,
      incoming: documentUploadMeta,
      attachedImages: imageUploadMeta,
      documentTextLimit: filters.documentTextLimit,
    });

    // Milestone 0 deliberately registers no execute/vision worker. Exclude
    // image behavior until VisionAssistant owns preprocessing and model calls.
    const imageBehaviorEnabled = requestRegistry.has('execute');
    const imageMeta = [...imageUploadMeta, ...documents.pageImageMeta];

    // Every file of this turn (attachments, referenced images, page images,
    // document originals) rides the embedding payload by storage url so
    // recalled memory points can reference their files.
    const files = [...imageMeta, ...documents.originals].map((entry) =>
      mapFileEntry(
        entry,
        this.objectStorage.buildFileUrl(
          sessionId,
          filters.conversationId,
          entry.hash,
        ),
      ),
    );

    const images = await this.images.resolve({
      sessionId,
      conversationId: filters.conversationId,
      imageMeta,
      model: filters.model,
      imageBehaviorEnabled,
    });

    const request = buildChatRequest(
      images.buffers,
      '',
      filters,
      this.ollamaConfigService.config.keepAlive,
      undefined,
      images.notice,
      documents.promptSections,
    );

    if (images.visionExcluded)
      request.messages = request.messages.map((message) =>
        message.images?.length ? { ...message, images: undefined } : message,
      );

    const lastUserPrompt = filters.prompt
      ?.filter((p) => p.role === 'user')
      ?.at(-1)?.content;

    // Seed only the core and activated domain steps from the same selective
    // registry policy used by the engine; inactive domains never enter state.
    const stepsMap: HarnessContext['steps'] = new Map();

    for (const id of requestRegistry.keys())
      stepsMap.set(id, { status: 'idle' });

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
      processedMeta: images.processedMeta,
      buffers: images.buffers,
      files,
      documentSections: documents.textSections,
      documentOriginals: documents.originals.map((entry) => ({ ...entry })),
      visionTasks: documents.visionTasks,
      roomId: filters.roomId,
      event: filters.event,
      stream: filters.stream ?? false,
      hasNewImages: hasNewImages && !images.visionExcluded,
      visionExcluded: images.visionExcluded,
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
}
