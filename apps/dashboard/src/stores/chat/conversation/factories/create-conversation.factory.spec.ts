import { describe, expect, it } from 'vitest';

import { createConversation } from './create-conversation.factory';

describe('createConversation', () => {
  it('applies all defaults when no partial is given', () => {
    const conversation = createConversation('New chat');

    expect(conversation).toMatchObject({
      title: 'New chat',
      exchanges: [],
      savedFileInfos: [],
      uploadedImages: [],
      imageSelectionSnapshot: {},
      model: '',
      numCtx: '',
      think: 'medium',
      event: '',
      roomId: '',
      stream: true,
      obsidianAutoSave: false,
      subscriptions: [],
      type: 'temporary',
    });
    expect(conversation.id).toBeTruthy();
    expect(conversation.conversationId).toBeTruthy();
    expect(conversation.createdAt).toBe(conversation.updatedAt);
  });

  it('applies partial overrides', () => {
    const conversation = createConversation('New chat', {
      event: 'harness',
      type: 'persistent',
      model: 'model-a',
      obsidianAutoSave: true,
      obsidianWorkingNotePath: 'tripleF/Plan.md',
      obsidianConversationFolder: 'tripleF/Plan - conversation-123',
    });

    expect(conversation.event).toBe('harness');
    expect(conversation.type).toBe('persistent');
    expect(conversation.model).toBe('model-a');
    expect(conversation.stream).toBe(true);
    expect(conversation.obsidianAutoSave).toBe(true);
    expect(conversation.obsidianWorkingNotePath).toBe('tripleF/Plan.md');
    expect(conversation.obsidianConversationFolder).toBe(
      'tripleF/Plan - conversation-123',
    );
  });
});
