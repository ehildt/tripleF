import { describe, expect, it } from 'vitest';

import { pruneConversationRequest } from './prune-conversation-request.helper.js';

describe('pruneConversationRequest', () => {
  it('removes the complete request pair and preserves all other exchanges', () => {
    const content = {
      title: 'Persistent',
      exchanges: [
        { id: 'keep-user', requestId: 'request-1' },
        { id: 'remove-user', requestId: 'request-2' },
        { id: 'remove-assistant', requestId: 'request-2' },
        { id: 'keep-assistant', requestId: 'request-1' },
        { id: 'legacy-without-request' },
      ],
    };

    expect(pruneConversationRequest(content, 'request-2', [])).toEqual({
      title: 'Persistent',
      exchanges: [
        { id: 'keep-user', requestId: 'request-1' },
        { id: 'keep-assistant', requestId: 'request-1' },
        { id: 'legacy-without-request' },
      ],
    });
    expect(content.exchanges).toHaveLength(5);
  });

  it('preserves snapshots without an exchanges array', () => {
    const content = { title: 'Legacy' };
    expect(pruneConversationRequest(content, 'request-1', [])).toBe(content);
  });

  it('prunes legacy pairs by exchange ID without a request ID', () => {
    const content = {
      exchanges: [
        { id: 'legacy-user' },
        { id: 'legacy-assistant' },
        { id: 'remaining' },
      ],
    };

    expect(
      pruneConversationRequest(content, undefined, [
        'legacy-user',
        'legacy-assistant',
      ]).exchanges,
    ).toEqual([{ id: 'remaining' }]);
  });
});
