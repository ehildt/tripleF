import { describe, expect, it } from 'vitest';

import type { HarnessContext } from '../../services/context/harness-context.types.js';

import { cloneDomainUnitRequest } from './clone-domain-unit-request.helper.js';

function createRequest(): HarnessContext['request'] {
  return {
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
  };
}

describe('cloneDomainUnitRequest', () => {
  it('preserves image messages in a fresh Vision request', () => {
    const request = createRequest();
    const clone = cloneDomainUnitRequest(request, 'vision');

    expect(clone).not.toBe(request);
    expect(clone.messages).not.toBe(request.messages);
    expect(clone.messages[0].images).toEqual([
      'data:image/png;base64,aW1hZ2U=',
    ]);
  });

  it('removes image content for non-Vision domains without mutating the parent', () => {
    const request = createRequest();
    const clone = cloneDomainUnitRequest(request, 'research');

    expect(clone.messages[0].images).toBeUndefined();
    expect(request.messages[0].images).toEqual([
      'data:image/png;base64,aW1hZ2U=',
    ]);
  });
});
