import type { InputMessage } from '@triplef/ai-sdk';

import type { BuildConversationWithImagesParams } from './build-conversation-with-images.helper.types.js';

/** Build the non-system conversation and attach image buffers to its latest user turn. */
export function buildConversationWithImages(
  params: BuildConversationWithImagesParams,
): InputMessage[] {
  const conversation = params.messages.filter(
    (message) => message.role !== 'system',
  );
  if (params.buffers.length === 0) return conversation;

  const lastUserIndex = conversation.findLastIndex(
    (message) => message.role === 'user',
  );
  if (lastUserIndex >= 0) {
    const original = conversation[lastUserIndex];
    conversation[lastUserIndex] = { ...original, images: params.buffers };
  } else {
    conversation.push({ role: 'user', content: '', images: params.buffers });
  }
  return conversation;
}
