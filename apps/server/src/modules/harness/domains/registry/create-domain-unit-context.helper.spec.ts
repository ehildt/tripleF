import type { IntentResult } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

import type { CompiledDomainUnit } from '../../helpers/planning/compile-domain-plan.helper.types.js';
import type { HarnessContext } from '../../services/context/harness-context.types.js';
import { RESEARCH_DOMAIN_DEFINITION } from '../research/research.definition.js';
import { VISION_DOMAIN_DEFINITION } from '../vision/vision.definition.js';

import { createDomainUnitContext } from './create-domain-unit-context.helper.js';

function createParent(): HarnessContext {
  return {
    requestId: 'request-1',
    activeDomains: ['assistant'],
    sessionId: 'session-1',
    memoryPartition: 'partition-1',
    memoryCognition: 'cognition-1',
    filters: { conversationId: 'conversation-1', think: 'low' },
    model: 'model',
    request: {
      model: 'model',
      messages: [
        {
          role: 'user',
          content: 'Analyze this',
          images: ['data:image/png;base64,aW1hZ2U='],
        },
      ],
      options: { num_ctx: 4096 },
      stream: false,
      keep_alive: '5m',
      think: 'low',
    },
    processedMeta: [
      { name: 'image.png', type: 'image/png', hash: 'image-hash', size: 4 },
    ],
    buffers: [Buffer.from('image')],
    documentOriginals: [
      { name: 'doc.pdf', type: 'application/pdf', hash: 'doc-hash', size: 10 },
    ],
    visionTasks: [],
    lastUserPrompt: 'Analyze this',
    stream: false,
    hasNewImages: true,
    abortSignal: new AbortController().signal,
    steps: new Map(),
    outputs: {
      intent: {
        template: 'describe',
        language: 'en',
        prompt: 'detailed',
        getDate: true,
      } as IntentResult,
      selectedPlan: [],
      domainDependencies: [],
      domainSubscriptions: [],
      domainResults: [],
      domainEvents: [],
      toolResults: [],
    },
    done: false,
  };
}

function createUnit(domain: string): CompiledDomainUnit {
  return {
    id: `${domain}-1`,
    domain,
    task: `Run ${domain}`,
    dependsOn: [],
    required: true,
    activation: 'classifier',
  };
}

describe('createDomainUnitContext', () => {
  it('clones parent settings but removes images, bytes, and documents from Research', () => {
    const parent = createParent();
    const ctx = createDomainUnitContext({
      parent,
      unit: createUnit('research'),
      definition: RESEARCH_DOMAIN_DEFINITION,
      records: new Map(),
    });

    expect(ctx.request).not.toBe(parent.request);
    expect(ctx.filters).not.toBe(parent.filters);
    expect(ctx.request.messages[0].images).toBeUndefined();
    expect(ctx.buffers).toEqual([]);
    expect(ctx.documents).toEqual([]);
    expect(ctx.processedMeta).toEqual([]);
    expect(ctx.attachments).toEqual(parent.processedMeta);
    expect(ctx.attachments[0]).not.toBe(parent.processedMeta[0]);
    expect(ctx.toolResults).toEqual([]);
    expect(ctx.language).toBe('en');
    expect(ctx.getDate).toBe(true);
  });

  it('gives Vision fresh image/document state and preserves image messages', () => {
    const parent = createParent();
    const ctx = createDomainUnitContext({
      parent,
      unit: createUnit('vision'),
      definition: VISION_DOMAIN_DEFINITION,
      records: new Map(),
    });

    expect(ctx.request.messages[0].images).toEqual([
      'data:image/png;base64,aW1hZ2U=',
    ]);
    expect(ctx.buffers).toEqual(parent.buffers);
    expect(ctx.buffers[0]).not.toBe(parent.buffers[0]);
    expect(ctx.documents).toEqual(parent.documentOriginals);
    expect(ctx.documents[0]).not.toBe(parent.documentOriginals[0]);
    expect(ctx.processedMeta).toEqual(parent.processedMeta);
    expect(ctx.processedMeta[0]).not.toBe(parent.processedMeta[0]);
    expect(ctx.responsePrompt).toBe('detailed');
    expect(ctx.responseTemplate).toBe('describe');
  });
});
