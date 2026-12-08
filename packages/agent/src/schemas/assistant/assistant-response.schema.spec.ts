import { describe, expect, it } from 'vitest';

import type { AssistantResponse } from './assistant-response.schema.js';
import { AssistantResponseDataDescriptor, AssistantResponseSchema } from './assistant-response.schema.js';

function makeResponse(): AssistantResponse {
  return {
    template: 'article',
    content: 'Final composed response',
    data: { title: 'Response', sections: ['one', 'two'] },
  };
}

describe('AssistantResponseSchema', () => {
  it('accepts final text and JSON-compatible structured data', () => {
    expect(AssistantResponseDataDescriptor.schema.parse(makeResponse())).toEqual(makeResponse());
    expect(AssistantResponseDataDescriptor.schemaVersion).toBe(1);
  });

  it('rejects unknown response templates and non-JSON data', () => {
    expect(
      AssistantResponseSchema.safeParse({
        ...makeResponse(),
        template: 'unknown',
      }).success,
    ).toBe(false);
    expect(
      AssistantResponseSchema.safeParse({
        ...makeResponse(),
        data: { bytes: new Uint8Array([1]) },
      }).success,
    ).toBe(false);
  });
});
