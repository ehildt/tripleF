import {
  AssistantMessageDataDescriptor,
  AssistantResponseDataDescriptor,
  ObsidianResultDataDescriptor,
  ResearchResultDataDescriptor,
} from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Opt-in Obsidian consumer definition with sequential, explicitly gated side effects. */
export const OBSIDIAN_DOMAIN_DEFINITION = {
  domain: 'obsidian',
  role: 'ObsidianAssistant',
  description: 'Read or curate the explicitly enabled Obsidian vault.',
  activation: 'both',
  consumes: [
    AssistantMessageDataDescriptor,
    AssistantResponseDataDescriptor,
    ResearchResultDataDescriptor,
  ],
  produces: [ObsidianResultDataDescriptor],
  enablingTools: ['obsidianSearchNotes'],
  tools: [
    'obsidianSearchNotes',
    'obsidianReadNote',
    'obsidianCreateNote',
    'obsidianUpdateNote',
    'obsidianDeleteNote',
    'obsidianOpenNote',
  ],
  reactiveTask:
    'Curate the received compatible output under the configured vault and side-effect policy.',
  execution: {
    maxSteps: 5,
    parallelEligible: false,
    toolCallConcurrency: 1,
  },
  sideEffects: { mode: 'mixed', destructive: 'explicit-only' },
} as const satisfies DomainDefinition;
