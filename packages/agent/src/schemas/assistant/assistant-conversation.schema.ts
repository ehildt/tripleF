import { z } from 'zod';

import type { DomainDataDescriptor } from '../domain-contracts/domain-data-descriptor.model.js';

const ConversationMessageSchema = z.strictObject({
  /** Model-visible conversation role. */
  role: z.enum(['system', 'user', 'assistant']),
  /** Text content; binary image data is never accepted here. */
  content: z.string().max(64_000),
});

/** Serializable conversation and general-reasoning input for Assistant. */
export const AssistantConversationInputSchema = z.strictObject({
  /** Bounded text-only conversation history. */
  messages: z.array(ConversationMessageSchema).max(100),
  /** Self-contained task supplied by the caller or plan compiler. */
  task: z.string().trim().min(1).max(4000),
  /** Query-focused prior context required by the current task. */
  contextSummary: z.string().max(32_000).default(''),
  /** Optional two-letter response language code. */
  language: z
    .string()
    .regex(/^[a-z]{2}$/)
    .optional(),
  /** Stable attachment/storage references, never embedded media bytes. */
  attachmentRefs: z.array(z.string().trim().min(1).max(512)).max(50).default([]),
});

/** Versioned conversation-input contract shared by Assistant producers and consumers. */
export const AssistantConversationDataDescriptor = {
  dataType: 'assistant.conversation',
  schemaVersion: 1,
  schema: AssistantConversationInputSchema,
} as const satisfies DomainDataDescriptor<typeof AssistantConversationInputSchema>;

/** Validated text-only conversation and general-reasoning input for Assistant. */
export type AssistantConversationInput = z.infer<typeof AssistantConversationInputSchema>;
