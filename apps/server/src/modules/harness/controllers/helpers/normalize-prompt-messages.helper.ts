import type { Prompt } from '../../dtos/prompt.dto.js';

/** Normalize scalar/array prompt input into plain serializable messages. */
export function normalizePromptMessages(
  prompt: Prompt | Prompt[] | undefined,
): Prompt[] | undefined {
  if (prompt === undefined) return undefined;
  const messages = Array.isArray(prompt) ? prompt : [prompt];
  return messages.map((message) => ({
    role: message.role,
    content: message.content,
  }));
}
