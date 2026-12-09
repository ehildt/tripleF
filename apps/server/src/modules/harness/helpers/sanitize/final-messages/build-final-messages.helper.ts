import type { InputMessage } from '@triplef/ai-sdk';

import { buildCognitionMessages } from './build-cognition-messages.helper.js';
import { buildConversationWithImages } from './build-conversation-with-images.helper.js';
import { buildDomainCompositionMessages } from './build-domain-composition-messages.helper.js';
import { buildEncyclopediaMessages } from './build-encyclopedia-messages.helper.js';
import type { BuildFinalMessagesParams } from './build-final-messages.helper.types.js';
import { buildObsidianContextMessages } from './build-obsidian-context-messages.helper.js';
import { buildToolContextMessage } from './build-tool-context-message.helper.js';

/** Compose context, tool data, and conversation into the sanitize step's final messages. */
export function buildFinalMessagesForSanitize(
  params: BuildFinalMessagesParams,
): InputMessage[] {
  const conversation = buildConversationWithImages({
    messages: params.ctx.request.messages,
    buffers: params.buffers,
  });

  const contextSystemMessages: InputMessage[] = [
    ...params.ctx.request.messages.filter(
      (message) => message.role === 'system',
    ),
    ...buildCognitionMessages(params.cognition),
    ...buildDomainCompositionMessages(params.ctx.outputs?.domainResults ?? []),
    ...buildEncyclopediaMessages(params.sources.encyclopediaPassages),
    ...buildObsidianContextMessages({
      toolResults: params.toolResults,
      clarification: params.ctx.outputs?.obsidianClarification,
    }),
  ];

  if (params.toolResults.length === 0)
    return [...contextSystemMessages, ...conversation];

  return [
    ...contextSystemMessages,
    buildToolContextMessage({
      intent: params.ctx.outputs?.intent,
      sources: params.sources,
    }),
    ...conversation,
  ];
}
