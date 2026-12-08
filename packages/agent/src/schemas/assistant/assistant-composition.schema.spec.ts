import { describe, expect, it } from 'vitest';

import { VisionDescribeDataDescriptor } from '../response/describe-json.schema.js';
import type { VisionResult } from '../vision/vision-result.schema.js';

import type { AssistantCompositionInput, AssistantCompositionResult } from './assistant-composition.schema.js';
import { AssistantCompositionDataDescriptor, AssistantCompositionInputSchema } from './assistant-composition.schema.js';
import type { AssistantConversationInput } from './assistant-conversation.schema.js';

function createConversation(): AssistantConversationInput {
  return {
    messages: [{ role: 'user', content: 'Describe the image' }],
    task: 'Compose the final image description',
    contextSummary: '',
    attachmentRefs: ['image-hash'],
  };
}

function createVisionOutput(): Extract<VisionResult, { operation: 'describe' }> {
  return {
    operation: 'describe',
    outputType: VisionDescribeDataDescriptor.dataType,
    schemaVersion: VisionDescribeDataDescriptor.schemaVersion,
    result: {
      category: 'Image',
      title: 'Attached image',
      subtitle: '',
      sectionContent: 'A diagram.',
    },
    processedMedia: [],
    usage: { inputTokens: 10, outputTokens: 5 },
  };
}

function createResult(unitId = 'vision-main'): AssistantCompositionResult {
  return {
    unitId,
    domain: 'vision',
    outputRef: `request-1/${unitId}/vision.describe`,
    output: createVisionOutput(),
  };
}

function createComposition(results: AssistantCompositionResult[] = [createResult()]): AssistantCompositionInput {
  return {
    conversation: createConversation(),
    responseTemplate: 'describe',
    results,
  };
}

describe('AssistantCompositionInputSchema', () => {
  it('accepts ordered, typed required vision results', () => {
    const input = createComposition([createResult('vision-first'), createResult('vision-second')]);
    expect(AssistantCompositionDataDescriptor.schema.parse(input)).toEqual(input);
    expect(AssistantCompositionDataDescriptor.schemaVersion).toBe(2);
    expect(input.results.map((result) => result.unitId)).toEqual(['vision-first', 'vision-second']);
  });

  it.each([
    ['research', { sources: [] }],
    ['media', { images: [], videos: [] }],
    ['commerce', { offers: [] }],
    ['places', { places: [], reviews: [] }],
    ['finance', { instruments: [], quotes: [], articles: [], charts: [] }],
    ['obsidian', { status: 'no_action', notes: [] }],
    ['memory', { facts: [], mutations: [] }],
    ['knowledge', { passages: [], documents: [] }],
  ] as const)('accepts the typed %s result branch', (domain, output) => {
    const result = {
      unitId: `${domain}-unit`,
      domain,
      outputRef: `request-1/${domain}-unit`,
      output,
    };

    expect(
      AssistantCompositionInputSchema.parse({
        ...createComposition([]),
        results: [result],
      }).results[0],
    ).toEqual(result);
  });

  it('rejects malformed typed vision output', () => {
    const output = createVisionOutput();
    output.result.title = '';
    const invalid = { ...createResult(), output };
    expect(
      AssistantCompositionInputSchema.safeParse({
        ...createComposition(),
        results: [invalid],
      }).success,
    ).toBe(false);
  });

  it('rejects undeclared producer domains instead of accepting arbitrary JSON', () => {
    const invalid = {
      ...createResult(),
      domain: 'unknown',
    };
    expect(
      AssistantCompositionInputSchema.safeParse({
        ...createComposition(),
        results: [invalid],
      }).success,
    ).toBe(false);
  });
});
