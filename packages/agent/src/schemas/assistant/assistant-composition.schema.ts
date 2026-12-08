import { z } from 'zod';

import { CommerceResultSchema } from '../commerce/commerce-result.schema.js';
import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';
import { DomainExecutionIdSchema } from '../domain-contracts/domain-execution.schema.js';
import { FinanceResultSchema } from '../finance/finance-result.schema.js';
import { TemplateNameSchema } from '../harness/intent.schema.js';
import { KnowledgeResultSchema } from '../knowledge/knowledge-result.schema.js';
import { MediaResultSchema } from '../media/media-result.schema.js';
import { MemoryResultSchema } from '../memory/memory-result.schema.js';
import { ObsidianResultSchema } from '../obsidian/obsidian-result.schema.js';
import { PlacesResultSchema } from '../places/places-result.schema.js';
import { ResearchResultSchema } from '../research/research-result.schema.js';
import { VisionResultSchema } from '../vision/vision-result.schema.js';

import { AssistantConversationInputSchema } from './assistant-conversation.schema.js';

/** Shared correlation fields for every typed required domain result. */
const compositionResultFields = {
  unitId: DomainExecutionIdSchema,
  outputRef: z.string().trim().min(1).max(512),
} as const;

const VisionCompositionResultSchema = z.strictObject({
  ...compositionResultFields,
  domain: z.literal('vision'),
  output: VisionResultSchema,
});

const ResearchCompositionResultSchema = z.strictObject({
  ...compositionResultFields,
  domain: z.literal('research'),
  output: ResearchResultSchema,
});

const MediaCompositionResultSchema = z.strictObject({
  ...compositionResultFields,
  domain: z.literal('media'),
  output: MediaResultSchema,
});

const CommerceCompositionResultSchema = z.strictObject({
  ...compositionResultFields,
  domain: z.literal('commerce'),
  output: CommerceResultSchema,
});

const PlacesCompositionResultSchema = z.strictObject({
  ...compositionResultFields,
  domain: z.literal('places'),
  output: PlacesResultSchema,
});

const FinanceCompositionResultSchema = z.strictObject({
  ...compositionResultFields,
  domain: z.literal('finance'),
  output: FinanceResultSchema,
});

const ObsidianCompositionResultSchema = z.strictObject({
  ...compositionResultFields,
  domain: z.literal('obsidian'),
  output: ObsidianResultSchema,
});

const MemoryCompositionResultSchema = z.strictObject({
  ...compositionResultFields,
  domain: z.literal('memory'),
  output: MemoryResultSchema,
});

const KnowledgeCompositionResultSchema = z.strictObject({
  ...compositionResultFields,
  domain: z.literal('knowledge'),
  output: KnowledgeResultSchema,
});

/** One validated required output supplied to final Assistant composition. */
export const AssistantCompositionResultSchema = z.discriminatedUnion('domain', [
  VisionCompositionResultSchema,
  ResearchCompositionResultSchema,
  MediaCompositionResultSchema,
  CommerceCompositionResultSchema,
  PlacesCompositionResultSchema,
  FinanceCompositionResultSchema,
  ObsidianCompositionResultSchema,
  MemoryCompositionResultSchema,
  KnowledgeCompositionResultSchema,
]);

/** Input for the primary Assistant's single final-composition call. */
export const AssistantCompositionInputSchema = z.strictObject({
  /** Serializable conversation and current task. */
  conversation: AssistantConversationInputSchema,
  /** Primary response template owned by the parent harness. */
  responseTemplate: TemplateNameSchema,
  /** Required outputs ordered by selected-plan position. */
  results: z.array(AssistantCompositionResultSchema).max(8),
});

/** Versioned descriptor for required-result composition input. */
export const AssistantCompositionDataDescriptor = {
  dataType: 'assistant.composition',
  schemaVersion: 2,
  schema: AssistantCompositionInputSchema,
} as const satisfies DomainDataDescriptor<typeof AssistantCompositionInputSchema>;

/** One validated required domain output supplied to Assistant composition. */
export type AssistantCompositionResult = z.infer<typeof AssistantCompositionResultSchema>;
/** Validated conversation, template, and ordered outputs used for final composition. */
export type AssistantCompositionInput = z.infer<typeof AssistantCompositionInputSchema>;
