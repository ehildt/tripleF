import { DEFAULT_MEDIA_COUNT } from '../../../schemas/constants/media-counts.constant.js';
import { buildDomainWorkerPrompt } from '../domain-worker.prompt.js';
import { buildFreshnessRules } from '../shared/freshness-rules.prompt.js';
import { QUERY_LANGUAGE_GUIDANCE } from '../shared/query-language.prompt.js';
import { STANDALONE_QUERY_RULES } from '../shared/standalone-query.prompt.js';

import { MEDIA_WORKER_QUERY_GUIDANCE } from './media-query.prompt.js';
import type { MediaWorkerPromptParams } from './media-worker.prompt.types.js';

/** Build the MediaAssistant prompt with bounded counts and creator restrictions. */
export function buildMediaWorkerPrompt(params: MediaWorkerPromptParams): string {
  const imageCount = params.imageCount
    ? `Retrieve ${params.imageCount} image(s) in total across image-search calls.`
    : `Use the default image count of ${DEFAULT_MEDIA_COUNT} per provider when no count is requested.`;
  const videoCount = params.videoCount
    ? `Retrieve ${params.videoCount} video(s) in total across video-search calls.`
    : `Use the default video count of ${DEFAULT_MEDIA_COUNT} per provider when no count is requested.`;
  const creator = params.contentCreator
    ? `Restrict video and supporting web queries to creator/channel "${params.contentCreator}" verbatim.`
    : '';

  return buildDomainWorkerPrompt({
    ...params,
    role: 'MediaAssistant',
    instructions: `${buildFreshnessRules(params.currentTimestamp)}\n${STANDALONE_QUERY_RULES}\n${QUERY_LANGUAGE_GUIDANCE}\n${MEDIA_WORKER_QUERY_GUIDANCE}\n${imageCount}\n${videoCount}${creator ? `\n${creator}` : ''}`,
  });
}
