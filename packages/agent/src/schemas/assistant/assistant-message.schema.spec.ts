import { describe, expect, it } from 'vitest';

import type { AssistantMessage } from './assistant-message.schema.js';
import { AssistantMessageDataDescriptor, AssistantMessageSchema } from './assistant-message.schema.js';

function makeMessage(): AssistantMessage {
  return { message: 'A normal assistant response.' };
}

describe('AssistantMessageSchema', () => {
  it('validates normal textual output through its descriptor', () => {
    expect(AssistantMessageDataDescriptor.schema.parse(makeMessage())).toEqual(makeMessage());
    expect(AssistantMessageDataDescriptor.dataType).toBe('assistant.message');
  });

  it('rejects an empty message', () => {
    expect(AssistantMessageSchema.safeParse({ message: '' }).success).toBe(false);
  });
});
