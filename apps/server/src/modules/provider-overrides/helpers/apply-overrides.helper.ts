import type { ProviderOverridesSnapshot } from '../services/provider-overrides.service.types.js';

/**
 * Deep-copy the pristine env snapshot and merge the live overrides on top.
 * The copy is essential — merging into the shared snapshot object would
 * permanently pollute the pristine env config.
 */
export function applyOverrides(
  snapshot: ProviderOverridesSnapshot,
  overrides: Record<string, unknown>,
): ProviderOverridesSnapshot {
  const result: ProviderOverridesSnapshot = {
    serper: { ...snapshot.serper },
    brightData: { ...snapshot.brightData },
    sources: { ...snapshot.sources },
    youtube: { ...snapshot.youtube },
    eodhd: { ...snapshot.eodhd },
    ...(snapshot.obsidian ? { obsidian: { ...snapshot.obsidian } } : {}),
  };
  for (const [provider, values] of Object.entries(overrides)) {
    if (!(provider in result)) continue;
    const target = result[
      provider as keyof ProviderOverridesSnapshot
    ] as Record<string, unknown>;
    for (const [key, val] of Object.entries(
      values as Record<string, unknown>,
    )) {
      target[key] = val;
    }
  }
  return result;
}
