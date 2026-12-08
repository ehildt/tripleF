import { sanitizeToolResult } from './sanitize-tool-result.helper.js';
import type {
  IngestedReplacement,
  SanitizeToolResultOptions,
} from './sanitize-tool-result.helper.types.js';

/** Replace external image URLs in search results with their ingested local-storage URLs. */
export function sanitizeToolResultsWithIngestedUrls(
  toolResults: Array<{ toolName: string; result: unknown }>,
  ingestedByUrl: Map<string, IngestedReplacement>,
  brokenImageUrls?: Set<string>,
  brokenPageUrls?: Set<string>,
): Array<{ toolName: string; result: unknown }> {
  const options: SanitizeToolResultOptions = {
    ingestedByUrl,
    brokenImageUrls,
    brokenPageUrls,
  };

  return toolResults.map((toolResult) => {
    if (
      !toolResult.toolName.endsWith('ImageSearch') &&
      !toolResult.toolName.endsWith('WebSearch') &&
      !toolResult.toolName.endsWith('NewsSearch')
    ) {
      return toolResult;
    }

    return {
      toolName: toolResult.toolName,
      result: sanitizeToolResult(
        toolResult.toolName,
        toolResult.result,
        options,
      ),
    };
  });
}
