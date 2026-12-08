import { buildIntentSelectionPrompt } from '@triplef/agent/prompts';
import { buildStructuredJsonPrompt } from '@triplef/agent/prompts';
import { buildClassifyTranscript } from '@triplef/agent/prompts';
import type { InputMessage } from '@triplef/ai-sdk';

import type { BuildClassifyMessagesParams } from './build-classify-messages.helper.types.js';
import { buildClassifySystemPrompt } from './build-classify-system-prompt.helper.js';
import { buildImageUserContent } from './build-image-user-content.helper.js';

/**
 * Build the classify messages for the interpret step. Earlier turns become a
 * delimited transcript; the current request remains the final user message.
 */
export function buildClassifyMessages(
  params: BuildClassifyMessagesParams,
): InputMessage[] {
  const {
    messages,
    enabledToolNames,
    language,
    memoryProbe,
    personaName,
    domainCapabilities,
    currentTimestamp,
  } = params;
  const prompt = `${buildIntentSelectionPrompt(
    enabledToolNames,
    language,
    domainCapabilities,
  )}\n\n${buildStructuredJsonPrompt()}`;
  const systemContent = buildClassifySystemPrompt(prompt, currentTimestamp);
  const hasImages = messages.some(
    (message) =>
      message.role === 'user' && message.images && message.images.length > 0,
  );
  const nonSystem = messages.filter((message) => message.role !== 'system');
  const latestUserIndex = nonSystem.findLastIndex(
    (message) => message.role === 'user',
  );
  const latestUser =
    latestUserIndex >= 0 ? nonSystem[latestUserIndex] : undefined;
  const transcriptSource = nonSystem.slice(
    0,
    latestUserIndex < 0 ? nonSystem.length : latestUserIndex,
  );
  const transcript = buildClassifyTranscript(transcriptSource);
  const latestUserContent = hasImages
    ? buildImageUserContent(nonSystem)
    : (latestUser?.content ?? '');
  const identityLine = personaName
    ? `\n\nYOUR IDENTITY: the user named you "${personaName}". A bare address like "${personaName}?" is the user calling YOU — classify it as a plain conversational turn (template "text", prompt "default", no tools), never as a familiarity question about a public figure. A question ABOUT "${personaName}" as a topic (e.g. "tell me about ${personaName}") is still a topic question.`
    : '';

  return [
    {
      role: 'system' as const,
      content: `${systemContent}${identityLine}${transcript ? `\n\n${transcript}` : ''}${memoryProbe ? `\n\n${memoryProbe}` : ''}`,
    },
    ...(latestUserContent
      ? [{ role: 'user' as const, content: latestUserContent }]
      : []),
  ];
}
