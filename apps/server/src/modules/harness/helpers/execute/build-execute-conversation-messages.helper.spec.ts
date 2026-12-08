import { describe, expect, it } from 'vitest';

import { buildExecuteConversationMessages } from './build-execute-conversation-messages.helper.js';
import type { ExecuteMessagesContext } from './build-execute-messages.helper.types.js';

function createContext(): ExecuteMessagesContext {
  return {
    request: {
      messages: [
        { role: 'system', content: 'Base' },
        { role: 'user', content: 'Hello' },
      ],
    },
    outputs: {},
  };
}

describe('buildExecuteConversationMessages', () => {
  it('selects non-system history and reports selection accounting', () => {
    const result = buildExecuteConversationMessages({
      ctx: createContext(),
      buffers: [],
    });

    expect(result.messages).toEqual([{ role: 'user', content: 'Hello' }]);
    expect(result.historySelection).toEqual({
      mode: 'full',
      keptCount: 1,
      droppedCount: 0,
    });
  });

  it('attaches images to the latest selected user turn', () => {
    const result = buildExecuteConversationMessages({
      ctx: createContext(),
      buffers: [Buffer.from('image')],
    });

    expect(result.messages[0].role).toBe('user');
    expect(result.messages[0].images).toEqual([Buffer.from('image')]);
  });

  it('creates a user turn when history has no user message', () => {
    const ctx = createContext();
    ctx.request.messages = [{ role: 'system', content: 'Base' }];
    const result = buildExecuteConversationMessages({
      ctx,
      buffers: [Buffer.from('image')],
    });

    expect(result.messages).toEqual([
      {
        role: 'user',
        content: '',
        images: [Buffer.from('image')],
      },
    ]);
  });
});
