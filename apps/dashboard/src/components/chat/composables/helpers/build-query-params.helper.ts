import type { FormQueryOptions } from '@/types/form-query-params.model';

export function buildQueryParams(options: FormQueryOptions): URLSearchParams {
  const params = new URLSearchParams();
  params.append('requestId', options.requestId);
  const optionalParams: Record<string, string | undefined> = {
    sessionId: options.sessionId,
    memoryPartition: options.memoryPartition,
    memoryCognition: options.memoryCognition,
    conversationId: options.conversationId,
    conversationTitle: options.conversationTitle,
    roomId: options.roomId,
    numCtx: options.numCtx,
    think: options.think,
    obsidianWorkingNotePath: options.obsidianWorkingNotePath,
    obsidianConversationFolder: options.obsidianConversationFolder,
    language: options.language,
  };
  for (const [key, value] of Object.entries(optionalParams)) {
    if (value) params.append(key, value);
  }
  params.append('stream', options.stream ? 'true' : 'false');
  params.append('event', options.event.trim());
  params.append(
    'obsidianAutoSave',
    options.obsidianAutoSave ? 'true' : 'false',
  );
  if (options.hasNewImages !== undefined)
    params.append('hasNewImages', options.hasNewImages ? 'true' : 'false');
  if (options.conversationFirstTurn !== undefined)
    params.append(
      'conversationFirstTurn',
      options.conversationFirstTurn ? 'true' : 'false',
    );
  if (options.conversationRetry) params.append('conversationRetry', 'true');
  if (options.conversationMetadata)
    params.append(
      'sessionMetadata',
      JSON.stringify(options.conversationMetadata),
    );
  return params;
}
