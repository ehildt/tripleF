import type { HarnessDomainEffects } from './domain-result.model.js';
import type { DomainEffectsMergeState } from './merge-domain-effects.helper.types.js';

/** Merge server-only effects without exposing them in public domain payloads. */
export function mergeDomainEffects(
  state: DomainEffectsMergeState,
  effects: HarnessDomainEffects | undefined,
): DomainEffectsMergeState {
  if (!effects) return state;
  let next = state;

  if (effects.buffers || effects.processedMeta) {
    if (state.visionContent)
      throw new Error('Multiple Vision image terminal outputs are ambiguous');

    next = {
      ...next,
      ...(effects.buffers ? { buffers: effects.buffers } : {}),
      ...(effects.processedMeta
        ? { processedMeta: effects.processedMeta }
        : {}),
    };
  }

  if (effects.visionContent) {
    if (state.visionContent)
      throw new Error('Multiple Vision image terminal outputs are ambiguous');

    next = {
      ...next,
      visionContent: effects.visionContent,
      visionData: effects.visionData,
    };
  }

  if (effects.obsidianWorkingNotePath !== undefined)
    next = {
      ...next,
      obsidianWorkingNotePath: effects.obsidianWorkingNotePath,
    };

  if (effects.obsidianConversationFolder)
    next = {
      ...next,
      obsidianConversationFolder: effects.obsidianConversationFolder,
    };

  if (effects.obsidianClarification)
    next = {
      ...next,
      obsidianClarification: effects.obsidianClarification,
    };

  return next;
}
