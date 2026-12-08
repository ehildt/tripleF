import type { InputMessage } from '@triplef/ai-sdk';

/** Combine the latest user text with its non-binary image attachment marker. */
export function buildImageUserContent(messages: InputMessage[]): string {
  const userMessages = messages.filter((message) => message.role === 'user');
  const latestText = userMessages.at(-1)?.content ?? '';
  const imageCount =
    userMessages.findLast(
      (message) => message.images && message.images.length > 0,
    )?.images?.length ?? 0;
  const marker =
    imageCount > 0
      ? imageCount === 1
        ? ' [1 image attached]'
        : ` [${imageCount} images attached]`
      : '';

  return [latestText, marker].filter(Boolean).join(' ');
}
