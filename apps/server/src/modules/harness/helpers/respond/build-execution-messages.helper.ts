import { buildContentSystemPrompt } from '@triplef/agent/prompts';
import { isImageTaskTemplate } from '@triplef/agent/schemas';
import type { InputMessage } from '@triplef/ai-sdk';

import { selectStepHistory } from '../history/select-step-history.helper.js';

import type {
  BuildExecutionMessagesParams,
  HistorySelection,
} from './build-execution-messages.helper.types.js';
import { buildImageContextMessages } from './build-image-context-messages.helper.js';
import { getOptionalTemplateKeys } from './get-optional-template-keys.helper.js';
import { getRequiredTemplateKeys } from './get-required-template-keys.helper.js';
import { resolveResponseInstructions } from './resolve-response-instructions.helper.js';

interface BuildExecutionMessagesResult {
  messages: InputMessage[];
  historySelection?: HistorySelection;
}

/** Assemble the system + context messages the response model sees. */
export function buildExecutionMessages(
  params: BuildExecutionMessagesParams,
): BuildExecutionMessagesResult {
  const { intent, messages, availableImages, sources, language } = params;

  const isImageTask = isImageTaskTemplate(intent.template);
  const requiredKeys = getRequiredTemplateKeys(intent.template);
  const optionalKeys = getOptionalTemplateKeys(intent.template);
  const instructions = resolveResponseInstructions(
    intent.template,
    intent.prompt,
  );

  const executionSystem = buildContentSystemPrompt({
    template: intent.template,
    instructions,
    tools: intent.tools,
    requiredKeys,
    optionalKeys,
    isImageTask,
    contextSummary: intent.contextSummary,
    language: intent.language ?? language,
    sources,
  });

  const systemMessages = messages.filter((m) => m.role === 'system');
  const nonSystemMessages = messages.filter((m) => m.role !== 'system');

  if (!isImageTask) {
    // Downstream steps consume the query-focused contextSummary (already
    // injected into the execution system prompt) instead of the raw
    // transcript — except when the history is short, the template recaps
    // it, or free-form chat needs the last exchange for tone.
    const selection = selectStepHistory({
      messages: nonSystemMessages,
      template: intent.template,
    });

    return {
      messages: [
        { role: 'system', content: executionSystem },
        ...systemMessages,
        ...selection.messages,
      ],
      historySelection: {
        mode: selection.mode,
        keptCount: selection.messages.length,
        droppedCount: nonSystemMessages.length - selection.messages.length,
      },
    };
  }

  const contextMessages = buildImageContextMessages(messages, availableImages);

  return {
    messages: [
      { role: 'system', content: executionSystem },
      ...systemMessages,
      ...contextMessages,
    ],
  };
}
