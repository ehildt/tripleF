import {
  type MemoryProfileResponse,
  memoryProfileResponseSchema,
} from '@triplef/agent/schemas';
import { parseLlmJson } from '@triplef/helpers/parse-llm-json';

/** Tolerant parse + schema validation; undefined when the answer is unusable. */
export function parseMemoryProfileVerdict(
  text: string | undefined,
): MemoryProfileResponse | undefined {
  if (!text?.trim()) return undefined;
  try {
    const parsed = memoryProfileResponseSchema.safeParse(parseLlmJson(text));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}
