import type { InputMessage } from '@triplef/ai-sdk';

/** Build the response model's image, tool, and verified-media context messages. */
export function buildImageContextMessages(
  allMessages: InputMessage[],
  availableImages: Array<Record<string, unknown>> = [],
): InputMessage[] {
  const nonSystemMessages = allMessages.filter(
    (message) => message.role !== 'system',
  );
  const imageMessage = nonSystemMessages.findLast(
    (message) =>
      message.role === 'user' && message.images && message.images.length > 0,
  );
  const toolContextMessage = allMessages.findLast(
    (message) =>
      message.role === 'system' &&
      (message.content.startsWith('[TOOL CONTEXT') ||
        message.content.startsWith('[AVAILABLE IMAGES')),
  );
  const contextMessages: InputMessage[] = [];

  if (imageMessage) {
    contextMessages.push(imageMessage);
  } else {
    const lastUser = nonSystemMessages.findLast(
      (message) => message.role === 'user',
    );
    if (lastUser) contextMessages.push(lastUser);
  }

  if (toolContextMessage) contextMessages.push(toolContextMessage);
  if (availableImages.length > 0) {
    contextMessages.push({
      role: 'system',
      content: `[AVAILABLE IMAGES — DO NOT OUTPUT]\n${JSON.stringify(
        availableImages,
        null,
        2,
      )}`,
    });
  }

  return contextMessages;
}
