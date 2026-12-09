import type { ModelCatalogEntry } from '@triplef/ollama-api';

/** Return a deterministic model catalog without mutating the provider response. */
export function sortCatalogModels(
  models: ModelCatalogEntry[],
): ModelCatalogEntry[] {
  return models
    .map((model) => ({
      ...model,
      capabilities: [...model.capabilities].sort(),
    }))
    .sort(
      (left, right) =>
        left.model.localeCompare(right.model) ||
        left.origin.localeCompare(right.origin),
    );
}
