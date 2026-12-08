import { describe, expect, it } from 'vitest';

import type { AssistantConversationInput } from './assistant-conversation.schema.js';
import {
  AssistantConversationDataDescriptor,
  AssistantConversationInputSchema,
} from './assistant-conversation.schema.js';

function makeConversation(): AssistantConversationInput {
  return {
    messages: [{ role: 'user', content: 'Explain the result' }],
    task: 'Explain the validated result',
    contextSummary: '',
    attachmentRefs: [],
  };
}

describe('AssistantConversationInputSchema', () => {
  it('applies empty context and attachment defaults', () => {
    const input = {
      messages: [{ role: 'user' as const, content: 'Explain the result' }],
      task: 'Explain the validated result',
    };
    expect(AssistantConversationInputSchema.parse(input)).toEqual(makeConversation());
    expect(AssistantConversationDataDescriptor.schemaVersion).toBe(1);
  });

  it('rejects binary image fields in the text-only message contract', () => {
    const result = AssistantConversationInputSchema.safeParse({
      ...makeConversation(),
      messages: [
        {
          role: 'user',
          content: 'Describe this',
          images: [new Uint8Array([1, 2, 3])],
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it('rejects malformed language codes', () => {
    expect(
      AssistantConversationInputSchema.safeParse({
        ...makeConversation(),
        language: 'EN',
      }).success,
    ).toBe(false);
  });
});
