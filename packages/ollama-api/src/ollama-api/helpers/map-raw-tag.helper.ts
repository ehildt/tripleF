import type { TaggedModel } from '../ollama-api.model.ts';

/** Normalize a raw Ollama /tags entry into the tagged-model shape. */
export function mapRawTag(tag: Record<string, unknown>): Pick<TaggedModel, 'name' | 'details'> {
  return {
    name: tag.model as string,
    details: tag.details as Record<string, unknown> | undefined,
  };
}
