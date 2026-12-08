import {
  AssistantCompositionDataDescriptor,
  AssistantConversationDataDescriptor,
  AssistantMessageDataDescriptor,
  AssistantResponseDataDescriptor,
} from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Primary Assistant conversation and parent-owned final-composition definition. */
export const ASSISTANT_DOMAIN_DEFINITION = {
  domain: 'assistant',
  role: 'Assistant',
  description:
    'General conversation, reasoning, and final response composition.',
  activation: 'parent',
  consumes: [
    AssistantConversationDataDescriptor,
    AssistantCompositionDataDescriptor,
  ],
  produces: [AssistantMessageDataDescriptor, AssistantResponseDataDescriptor],
  execution: { maxSteps: 1, parallelEligible: false },
  sideEffects: { mode: 'read-only', destructive: 'forbidden' },
} as const satisfies DomainDefinition;
