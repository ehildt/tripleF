import type { FormQueryOptions } from '@/types/form-query-params.model';

export function buildQueryParams(options: FormQueryOptions): URLSearchParams {
  const params = new URLSearchParams();
  params.append('requestId', options.requestId);
  if (options.sessionId) params.append('sessionId', options.sessionId);
  if (options.memoryPartition)
    params.append('memoryPartition', options.memoryPartition);
  if (options.memoryCognition)
    params.append('memoryCognition', options.memoryCognition);
  if (options.conversationId)
    params.append('conversationId', options.conversationId);
  if (options.roomId) params.append('roomId', options.roomId);
  params.append('stream', options.stream ? 'true' : 'false');
  params.append('event', options.event.trim());
  if (options.numCtx) params.append('numCtx', options.numCtx);
  if (options.think) params.append('think', options.think);
  params.append(
    'obsidianAutoSave',
    options.obsidianAutoSave ? 'true' : 'false',
  );
  if (options.obsidianWorkingNotePath) {
    params.append('obsidianWorkingNotePath', options.obsidianWorkingNotePath);
  }
  if (options.hasNewImages !== undefined)
    params.append('hasNewImages', options.hasNewImages ? 'true' : 'false');
  if (options.conversationMetadata)
    params.append(
      'sessionMetadata',
      JSON.stringify(options.conversationMetadata),
    );
  if (options.language) params.append('language', options.language);
  return params;
}
