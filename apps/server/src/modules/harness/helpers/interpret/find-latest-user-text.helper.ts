import type { InputMessage } from '@triplef/ai-sdk';

/** Returns the latest substantive user text, excluding generated image inventories. */
export function findLatestUserText(
  messages: InputMessage[],
): string | undefined {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index];
    if (
      message.role === 'user' &&
      message.content &&
      !message.content.startsWith('Image(s):')
    ) {
      return message.content;
    }
  }
  return undefined;
}
