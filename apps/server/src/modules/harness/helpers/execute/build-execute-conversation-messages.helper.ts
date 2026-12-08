import { selectStepHistory } from '../history/select-step-history.helper.js';

import type { BuildExecuteConversationMessagesParams } from './build-execute-conversation-messages.helper.types.js';
import type { ExecuteMessagesResult } from './build-execute-messages.helper.types.js';

/** Select execute history and attach current images to its latest user turn. */
export function buildExecuteConversationMessages(
  params: BuildExecuteConversationMessagesParams,
): ExecuteMessagesResult {
  const { ctx, buffers } = params;
  const fullConversation = ctx.request.messages.filter(
    (message) => message.role !== 'system',
  );
  const selection = selectStepHistory({
    messages: fullConversation,
    template: ctx.outputs.intent?.template,
  });
  const conversation = selection.messages;
  const historySelection = {
    mode: selection.mode,
    keptCount: selection.messages.length,
    droppedCount: fullConversation.length - selection.messages.length,
  } as const;

  if (buffers.length === 0) {
    return { messages: conversation, historySelection };
  }

  const lastUserIndex = conversation.findLastIndex(
    (message) => message.role === 'user',
  );
  if (lastUserIndex >= 0) {
    conversation[lastUserIndex] = {
      ...conversation[lastUserIndex],
      images: buffers,
    };
  } else {
    conversation.push({ role: 'user', content: '', images: buffers });
  }

  return { messages: conversation, historySelection };
}
