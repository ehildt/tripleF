import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  buildExtractionCorrectionPrompt,
  buildExtractionPrompt,
} from '@triplef/agent/prompts';
import { createMemoryTaxonomyProbeTool } from '@triplef/agent/tools';
import { AiSdkService } from '@triplef/ai-sdk';
import { limitText } from '@triplef/helpers/limit-text';

import { applyTaxonomyResolution } from '../../../../memory-taxonomy/helpers/apply-taxonomy-resolution.helper.js';
import { buildTaxonomyLabelInputs } from '../../../../memory-taxonomy/helpers/build-taxonomy-label-inputs.helper.js';
import { TaxonomyProbeService } from '../../../../memory-taxonomy/services/taxonomy-probe.service.js';
import { TaxonomyResolutionService } from '../../../../memory-taxonomy/services/taxonomy-resolution.service.js';
import { buildProviderOptions } from '../../../../ollama/helpers/provider-options.helper.js';
import { VECTOR_DATABASE_CONFIG } from '../../../../vector-database/constants/vector-database.constants.js';
import { derivePayloadChars } from '../../../../vector-database/helpers/derive-payload-chars.helper.js';
import type { VectorDatabaseConfig } from '../../../../vector-database/models/vector-database-config.model.js';
import { buildPriorMemorySection } from '../../../helpers/build-prior-memory-section.helper.js';
import { parseExtraction } from '../../../helpers/parse-extraction.helper.js';
import { MemorySearchService } from '../../memory-search.service.js';
import type { VectorizeContext } from '../vectorize-context.types.js';
import type { VectorizeStepHandler } from '../vectorize-step.types.js';
/** One initial attempt + one correction pass — mirror of the interpret retry. */
const MAX_EXTRACTION_ATTEMPTS = 2;
/** Probe steps an extraction may take before answering (cluster → community → hub → node, with slack). */
const EXTRACT_MAX_STEPS = 5;

/**
 * 'extract' — the judged LLM step of the vectorize pipeline: the chat model
 * reads the turn-side text with its full judging context (attached file
 * names, the turn's gathered tool data, the ALREADY STORED prior-memory
 * probe) and commits a schema-enforced verdict FIRST — `remember: false` is
 * the complete, correct outcome of an ordinary turn (one-off requests,
 * answered questions, filler) and means nothing is prepared for embedding.
 * Only on `remember: true` does it distill durable, self-contained facts
 * with their topic labels under the structured {remember, facts, tags}
 * contract.
 *
 * Mirrors the harness LLM-step contract: template + structured prompt,
 * tolerant parse, one correction retry — then graceful degrade to an empty
 * extraction. No model on the job (manual ingestion) skips extraction by
 * design.
 *
 * Prior-memory-aware: before extraction the step probes the fact partition
 * with the raw turn text and appends the hits as an ALREADY STORED block, so
 * the model only emits genuinely new or refined facts (a probe miss degrades
 * to an unchanged prompt — searchByText never throws).
 */
@Injectable()
export class ExtractStepService implements VectorizeStepHandler {
  private readonly logger = new Logger(ExtractStepService.name);

  constructor(
    private readonly aiSdkService: AiSdkService,
    private readonly memorySearch: MemorySearchService,
    private readonly taxonomyResolution: TaxonomyResolutionService,
    private readonly taxonomyProbe: TaxonomyProbeService,
    @Inject(VECTOR_DATABASE_CONFIG)
    private readonly vectorDatabaseConfig: VectorDatabaseConfig,
  ) {}

  async execute(ctx: VectorizeContext): Promise<void> {
    if (!ctx.model) {
      ctx.outputs.extraction = { remember: false, facts: [], tags: [] };
      return;
    }

    const sourceText = limitText(
      ctx.text,
      derivePayloadChars(
        ctx.numCtx,
        this.vectorDatabaseConfig.vectorizeTextRatio,
        this.vectorDatabaseConfig.vectorizeTextChars,
      ),
    );

    const priorSection = buildPriorMemorySection(
      await this.memorySearch.searchByText({
        memoryPartition: ctx.memoryPartition,
        text: sourceText,
        limit: 6,
        // Bookkeeping probe feeding the extraction prompt — not user engagement.
        trackHeat: false,
      }),
    );

    // The partition's taxonomy vocabulary ranked by similarity to the source
    // text — the reuse-first hint that keeps the model extending the
    // taxonomy instead of minting near-duplicate labels.
    const vocabulary = await this.taxonomyProbe.rankVocabulary(
      'partition',
      ctx.memoryPartition,
      sourceText,
    );

    const messages = [
      {
        role: 'system' as const,
        content: buildExtractionPrompt(vocabulary, ctx.role),
      },
      {
        role: 'user' as const,
        content:
          sourceText +
          // The judging context rides the SAME message as the source text so
          // the verdict sees the whole turn at once: what the user uploaded,
          // what the tools gathered, and what memory already knows.
          (ctx.files?.length
            ? `\n\nATTACHED FILES (the user's uploads this turn):\n${ctx.files.map((file) => `- ${file.name}`).join('\n')}`
            : '') +
          (ctx.gathered?.trim()
            ? `\n\nGATHERED DATA (this turn's tool results — judge it, never echo it):\n${ctx.gathered}`
            : '') +
          (priorSection ? `\n\n${priorSection}` : ''),
      },
    ];

    // The interactive probe: the model may confirm the ranked vocabulary
    // top-down (cluster → community → hub → node) before answering, adopting
    // existing nodes VERBATIM instead of minting near-duplicate labels.
    const taxonomyProbeTool = createMemoryTaxonomyProbeTool({
      probe: (input) =>
        this.taxonomyProbe.probe('partition', ctx.memoryPartition, input),
    });

    ctx.outputs.extraction = await this.runExtraction(
      ctx,
      messages,
      taxonomyProbeTool,
    );

    // Taxonomy snap: rewrite every minted label to its canonical registry
    // form (exact → alias → fuzzy → mint) before embed/store, so case-,
    // format-, and wording-drift can never reach the constellation.
    const labels = buildTaxonomyLabelInputs(ctx.outputs.extraction);
    if (labels.length > 0) {
      const resolved = await this.taxonomyResolution.resolveLabels(
        'partition',
        ctx.memoryPartition,
        labels,
      );
      ctx.outputs.extraction = applyTaxonomyResolution(
        ctx.outputs.extraction,
        resolved,
      );
    }

    const { facts, tags } = ctx.outputs.extraction;
    this.logger.log(
      {
        jobId: ctx.jobId,
        requestId: ctx.requestId,
        step: 'extract',
        remember: ctx.outputs.extraction.remember,
        factCount: facts.length,
        tags,
        sourceChars: ctx.text.length,
      },
      `extracted ${facts.length} facts`,
    );
    this.logger.debug(
      {
        jobId: ctx.jobId,
        requestId: ctx.requestId,
        step: 'extract',
        text: ctx.text.slice(0, 8000),
      },
      'extraction source',
    );
  }

  private async runExtraction(
    ctx: VectorizeContext,
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    taxonomyProbeTool: ReturnType<typeof createMemoryTaxonomyProbeTool>,
  ) {
    for (let attempt = 1; attempt <= MAX_EXTRACTION_ATTEMPTS; attempt++) {
      const text = await this.fetchExtractionText(
        ctx,
        messages,
        taxonomyProbeTool,
      );
      if (text === null) return { remember: false, facts: [], tags: [] };

      try {
        return parseExtraction(text);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (attempt >= MAX_EXTRACTION_ATTEMPTS) {
          this.logger.warn(
            {
              jobId: ctx.jobId,
              requestId: ctx.requestId,
              step: 'extract',
              err: error instanceof Error ? error : new Error(message),
            },
            `extraction still invalid after correction — degrading to empty for job ${ctx.jobId}`,
          );
          return { remember: false, facts: [], tags: [] };
        }
        // One correction pass: the model sees its failed output and the error.
        messages.push(
          { role: 'assistant', content: text },
          { role: 'user', content: buildExtractionCorrectionPrompt(message) },
        );
      }
    }
    return { remember: false, facts: [], tags: [] };
  }

  /**
   * One chat call for the extraction. A failed LLM call (model down / network)
   * degrades to null — infrastructure failures are the queue's retry domain,
   * and the turn is still stored text-only by later steps.
   */
  private async fetchExtractionText(
    ctx: VectorizeContext,
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    taxonomyProbeTool: ReturnType<typeof createMemoryTaxonomyProbeTool>,
  ): Promise<string | null> {
    try {
      const { text } = await this.aiSdkService.generateWithTools({
        model: ctx.model!,
        messages: messages as never,
        tools: { 'memory-taxonomy-probe': taxonomyProbeTool } as any,
        // Zero probes is a correct outcome — the ranked vocabulary already
        // lists likely fits; the probe confirms them or finds better ones.
        toolChoice: 'auto',
        maxSteps: EXTRACT_MAX_STEPS,
        providerOptions: buildProviderOptions({
          think: false,
        }),
      });
      return text;
    } catch (error) {
      this.logger.warn(
        {
          jobId: ctx.jobId,
          requestId: ctx.requestId,
          step: 'extract',
          err: error instanceof Error ? error : new Error(String(error)),
        },
        `extraction call failed for job ${ctx.jobId}`,
      );
      return null;
    }
  }
}
