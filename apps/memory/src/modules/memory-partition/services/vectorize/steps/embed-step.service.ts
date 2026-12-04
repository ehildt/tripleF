import { Injectable } from '@nestjs/common';
import { CoreLoggerService } from '@triplef/core-logger';

import { EmbeddingService } from '../../../../vector-database/services/embedding.service.js';
import type { VectorizeContext } from '../vectorize-context.types.js';
import type { VectorizeStepHandler } from '../vectorize-step.types.js';

/**
 * 'embed' — one batch embed of the extracted facts. An out-of-spec vector
 * count mismatch throws — the queue retries instead of silently storing a
 * half-turn.
 */
@Injectable()
export class EmbedStepService implements VectorizeStepHandler {
  constructor(
    private readonly logger: CoreLoggerService,
    private readonly embeddingService: EmbeddingService,
  ) {}

  async execute(ctx: VectorizeContext): Promise<void> {
    const facts = ctx.outputs.extraction?.facts ?? [];
    if (facts.length === 0) {
      ctx.outputs.vectors = [];
      this.logger.info(EmbedStepService.name, {
        msg: 'No facts to embed',
        jobId: ctx.jobId,
        requestId: ctx.requestId,
        step: 'embed',
      });
      return;
    }

    const vectors = await this.embeddingService.embed(
      facts.map((fact) => fact.text),
      'document',
    );
    if (vectors.length !== facts.length) {
      // An out-of-spec Ollama response — throw so the queue retries instead
      // of silently storing nothing for this turn.
      throw new Error(
        `Ollama embed returned ${vectors.length} vectors for ${facts.length} inputs`,
      );
    }
    ctx.outputs.vectors = vectors;
    this.logger.info(EmbedStepService.name, {
      msg: 'Facts embedded',
      jobId: ctx.jobId,
      requestId: ctx.requestId,
      step: 'embed',
      facts,
      count: facts.length,
    });
  }
}
