import { describe, expect, it } from 'vitest';

import { VisionDescribeDataDescriptor } from '../response/describe-json.schema.js';
import type { VisionResult } from '../vision/vision-result.schema.js';

import type { AssistantCompositionInput, AssistantCompositionResult } from './assistant-composition.schema.js';
import { AssistantCompositionDataDescriptor, AssistantCompositionInputSchema } from './assistant-composition.schema.js';
import type { AssistantConversationInput } from './assistant-conversation.schema.js';

function makeConversation(): AssistantConversationInput {
  return {
    messages: [{ role: 'user', content: 'Describe the image' }],
    task: 'Compose the final image description',
    contextSummary: '',
    attachmentRefs: ['image-hash'],
  };
}

function makeVisionOutput(): Extract<VisionResult, { operation: 'describe' }> {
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

function makeResult(unitId = 'vision-main'): AssistantCompositionResult {
  return {
    unitId,
    domain: 'vision',
    outputRef: `request-1/${unitId}/vision.describe`,
    output: makeVisionOutput(),
  };
}

function makeComposition(results: AssistantCompositionResult[] = [makeResult()]): AssistantCompositionInput {
  return {
    conversation: makeConversation(),
    responseTemplate: 'describe',
    results,
  };
}

describe('AssistantCompositionInputSchema', () => {
  it('accepts ordered, typed required vision results', () => {
    const input = makeComposition([makeResult('vision-first'), makeResult('vision-second')]);
    expect(AssistantCompositionDataDescriptor.schema.parse(input)).toEqual(input);
    expect(input.results.map((result) => result.unitId)).toEqual(['vision-first', 'vision-second']);
  });

  it('rejects malformed typed vision output', () => {
    const output = makeVisionOutput();
    output.result.title = '';
    const invalid = { ...makeResult(), output };
    expect(
      AssistantCompositionInputSchema.safeParse({
        ...makeComposition(),
        results: [invalid],
      }).success,
    ).toBe(false);
  });

  it('rejects undeclared producer domains instead of accepting arbitrary JSON', () => {
    const invalid = {
      ...makeResult(),
      domain: 'unknown',
    };
    expect(
      AssistantCompositionInputSchema.safeParse({
        ...makeComposition(),
        results: [invalid],
      }).success,
    ).toBe(false);
  });
});
