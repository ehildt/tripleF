import {
  type MemoryClusterSummary,
  MemoryClusterSummarySchema,
} from '@triplef/agent/schemas';
import { parseLlmJson } from '@triplef/helpers/parse-llm-json';

import {
  CLUSTER_SUMMARY_LIMIT,
  CLUSTER_TITLE_LIMIT,
} from '../../../../../vector-database/constants/cluster.constant.js';

/** Parse, validate, trim, and bound one LLM cluster summary. */
export function parseMemoryClusterSummary(
  text: string | undefined,
): MemoryClusterSummary | undefined {
  if (!text?.trim()) return undefined;
  try {
    const parsed = MemoryClusterSummarySchema.safeParse(parseLlmJson(text));
    if (!parsed.success) return undefined;
    return {
      title: parsed.data.title.trim().slice(0, CLUSTER_TITLE_LIMIT),
      summary: parsed.data.summary.trim().slice(0, CLUSTER_SUMMARY_LIMIT),
    };
  } catch {
    return undefined;
  }
}
