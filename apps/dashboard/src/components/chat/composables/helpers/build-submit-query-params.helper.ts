import { buildQueryParams } from '@/components/chat/composables/helpers/build-query-params.helper';

import type { BuildSubmitQueryParamsOptions } from './build-submit-query-params.helper.types';

/**
 * Assemble the harness query string for a submit. Pure: the memory/cognition
 * overrides and the conversation's stream/context/think settings are passed
 * in, and the conversation defaults (stream true, no explicit numCtx,
 * 'medium' think) are applied in one testable place.
 */
export function buildSubmitQueryParams(
  options: BuildSubmitQueryParamsOptions,
): URLSearchParams {
  const {
    requestId,
    sessionId,
    memoryPartition,
    memoryCognition,
    conversationId,
    conversationTitle,
    conversationFirstTurn,
    conversationRetry,
    roomId,
    stream,
    event,
    numCtx,
    think,
    obsidianAutoSave,
    obsidianWorkingNotePath,
    obsidianConversationFolder,
    hasNewImages,
    conversationMetadata,
    language,
  } = options;

  return buildQueryParams({
    requestId,
    sessionId,
    memoryPartition,
    memoryCognition,
    conversationId,
    conversationTitle,
    conversationFirstTurn,
    conversationRetry,
    roomId,
    stream: stream ?? true,
    event,
    numCtx: numCtx ?? '',
    think: think ?? 'medium',
    obsidianAutoSave: obsidianAutoSave ?? false,
    obsidianWorkingNotePath,
    obsidianConversationFolder,
    hasNewImages,
    conversationMetadata,
    language,
  });
}
