import { Injectable } from '@nestjs/common';
import { OllamaApiService } from '@triplef/ollama-api';

import { ObjectStorageService } from '../../../../object-storage/services/object-storage.service.js';
import type { FastifyMultipartMeta } from '../../../dtos/harness-job.dto.js';
import { buildImageDisabledNotice } from '../../../helpers/media/build-image-disabled-notice.helper.js';
import { buildImageFingerprint } from '../../../helpers/media/build-image-fingerprint.helper.js';
import { buildVisionExclusionNotice } from '../../../helpers/media/build-vision-exclusion-notice.helper.js';

import type {
  ImageContextResult,
  ResolveImageContextParams,
} from './image-context.service.types.js';

/** Resolves model support, stored image buffers, fingerprints, and exclusion notices. */
@Injectable()
export class ImageContextService {
  constructor(
    private readonly objectStorage: ObjectStorageService,
    private readonly ollamaApiService: OllamaApiService,
  ) {}

  /** Prepare images only when both request policy and the selected model permit them. */
  async resolve(
    params: ResolveImageContextParams,
  ): Promise<ImageContextResult> {
    if (params.imageMeta.length === 0)
      return {
        buffers: [],
        processedMeta: params.imageMeta,
        visionExcluded: false,
      };

    const supportsVision = params.imageBehaviorEnabled
      ? params.model
        ? await this.ollamaApiService.supportsCapability(params.model, 'vision')
        : false
      : false;

    if (supportsVision) {
      const download = await this.objectStorage.downloadBuffers(
        params.sessionId,
        params.conversationId,
        params.imageMeta,
      );

      return {
        buffers: download.buffers,
        processedMeta: await this.fingerprintMeta(
          download.buffers,
          download.keptMeta,
        ),
        visionExcluded: false,
      };
    }

    return {
      buffers: [],
      processedMeta: [],
      visionExcluded: true,
      notice: params.imageBehaviorEnabled
        ? buildVisionExclusionNotice(params.model!, params.imageMeta)
        : buildImageDisabledNotice(params.imageMeta),
    };
  }

  private async fingerprintMeta(
    buffers: Buffer[],
    meta: FastifyMultipartMeta[],
  ): Promise<FastifyMultipartMeta[]> {
    const results: FastifyMultipartMeta[] = [];

    for (let i = 0; i < buffers.length; i++) {
      const entry = meta[i];
      if (!entry) continue;

      if (entry.fingerprint) {
        results.push({ ...entry, source: entry.source ?? 'local' });
        continue;
      }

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
}
