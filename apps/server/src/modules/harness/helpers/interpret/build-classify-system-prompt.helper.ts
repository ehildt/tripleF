/** Add the caller-supplied temporal context to the classifier system prompt. */
export function buildClassifySystemPrompt(
  basePrompt: string,
  currentTimestamp: string,
): string {
  return `${basePrompt}\n\nCurrent date and time: ${currentTimestamp}\nUse this temporal context when classifying time-sensitive requests.`;
}
