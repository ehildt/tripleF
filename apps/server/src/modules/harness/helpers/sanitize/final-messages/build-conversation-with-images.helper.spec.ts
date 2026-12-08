import { describe, expect, it } from 'vitest';

import { buildConversationWithImages } from './build-conversation-with-images.helper.js';

describe('buildConversationWithImages', () => {
  it('removes system messages and attaches buffers to the latest user turn', () => {
    expect(
      buildConversationWithImages({
        messages: [
          { role: 'system', content: 'base' },
          { role: 'user', content: 'first' },
          { role: 'assistant', content: 'answer' },
          { role: 'user', content: 'latest' },
        ],
        buffers: [Buffer.from('image')],
      }),
    ).toEqual([
      { role: 'user', content: 'first' },
      { role: 'assistant', content: 'answer' },
      {
        role: 'user',
        content: 'latest',
        images: [Buffer.from('image')],
      },
    ]);
  });

  it('adds a user turn when the original request has none', () => {
    expect(
      buildConversationWithImages({
        messages: [{ role: 'system', content: 'base' }],
        buffers: [Buffer.from('image')],
      }),
    ).toEqual([{ role: 'user', content: '', images: [Buffer.from('image')] }]);
  });
});
