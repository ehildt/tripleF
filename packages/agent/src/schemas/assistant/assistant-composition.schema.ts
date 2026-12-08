import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';
import { DomainExecutionIdSchema } from '../domain-contracts/domain-execution.schema.js';
import { TemplateNameSchema } from '../harness/intent.schema.js';
import { VisionResultSchema } from '../vision/vision-result.schema.js';

import { AssistantConversationInputSchema } from './assistant-conversation.schema.js';

/** One validated required output supplied to final Assistant composition. */
export const AssistantCompositionResultSchema = z.strictObject({
  /** Request-local unit that produced this output. */
  unitId: DomainExecutionIdSchema,
  /** Producer domain; additional domain branches are added explicitly. */
  domain: z.literal('vision'),
  /** Logical reference retained for correlation and later durable handoffs. */
  outputRef: z.string().trim().min(1).max(512),
  /** Strongly typed, versioned vision output rather than arbitrary JSON. */
  output: VisionResultSchema,
});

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
  schemaVersion: 1,
  schema: AssistantCompositionInputSchema,
} as const satisfies DomainDataDescriptor<typeof AssistantCompositionInputSchema>;

/** One validated required domain output supplied to Assistant composition. */
export type AssistantCompositionResult = z.infer<typeof AssistantCompositionResultSchema>;
/** Validated conversation, template, and ordered outputs used for final composition. */
export type AssistantCompositionInput = z.infer<typeof AssistantCompositionInputSchema>;
