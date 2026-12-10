import {
  AssistantMessageDataDescriptor,
  AssistantResponseDataDescriptor,
  ObsidianResultDataDescriptor,
  ObsidianTaskDataDescriptor,
  ResearchResultDataDescriptor,
} from '@triplef/agent/schemas';

import type { DomainDefinition } from '../registry/domain-definition.model.js';

/** Opt-in Obsidian consumer definition with sequential, explicitly gated side effects. */
export const OBSIDIAN_DOMAIN_DEFINITION = {
  domain: 'obsidian',
  role: 'ObsidianAssistant',
  description:
    'Read or curate the explicitly enabled Obsidian vault. Explicit units must supply input with dataType "obsidian.task", schemaVersion 1, and data.operations listing only the requested operation categories: read, create, update, delete, or open. Delete and open are never autonomous defaults.',
  activation: 'both',
  consumes: [
    ObsidianTaskDataDescriptor,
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
  reactiveInput: {
    dataType: ObsidianTaskDataDescriptor.dataType,
    schemaVersion: ObsidianTaskDataDescriptor.schemaVersion,
    data: { operations: ['create', 'update'] },
  },
  execution: {
    maxSteps: 5,
    parallelEligible: false,
    toolCallConcurrency: 1,
  },
  sideEffects: { mode: 'mixed', destructive: 'explicit-only' },
} as const satisfies DomainDefinition;
