import {
  buildContextSummarySection,
  buildImageExecutePrompt,
  buildToolExecutePrompt,
} from '@triplef/agent/prompts';
import type { IntentResult, VariantName } from '@triplef/agent/schemas';

import type { FastifyMultipartMeta } from '../../dtos/harness-job.dto.js';

import { buildExecuteConversationMessages } from './build-execute-conversation-messages.helper.js';
import type {
  ExecuteMessagesContext,
  ExecuteMessagesResult,
} from './build-execute-messages.helper.types.js';
import { buildImageInventory } from './build-image-inventory.helper.js';

/** Assemble the full execute-mode message list for the tool model call. */
export function buildExecuteMessages(
  ctx: ExecuteMessagesContext,
  buffers: Buffer[],
  meta: FastifyMultipartMeta[],
  availableVariants: VariantName[],
  intent: IntentResult | undefined = ctx.outputs.intent,
): ExecuteMessagesResult {
  const baseSystem = ctx.request.messages
    .filter((message) => message.role === 'system')
    .map((message) => message.content)
    .join('\n\n');
  const executePrompt =
    buffers.length > 0
      ? buildImageExecutePrompt(
          availableVariants,
          intent?.language ?? undefined,
          intent?.tools ?? [],
        )
      : buildToolExecutePrompt(intent);
  const imageInventory = buildImageInventory(buffers, meta);
  const contextSummary = intent?.contextSummary?.trim();
  const contextSection = contextSummary
    ? buildContextSummarySection(contextSummary)
    : '';
  const systemContent = `${baseSystem}\n\n${executePrompt}${
    imageInventory ? `\n\n${imageInventory}` : ''
  }${contextSection ? `\n\n${contextSection}` : ''}`;
  const { messages: conversationMessages, historySelection } =
    buildExecuteConversationMessages({ ctx, buffers });

  return {
    messages: [
      { role: 'system' as const, content: systemContent },
      ...conversationMessages,
    ],
    historySelection,
  };
}
