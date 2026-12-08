import type { ToolName, VariantName } from '@triplef/agent/schemas';

/** Legacy tools requiring multiple model/tool rounds. */
export const CHAINED_TOOL_NAMES: ReadonlySet<string> = new Set([
  'memory-partition-recall',
  'memory-partition-delete',
  'memory-cognition-forget',
  'encyclopedia-search',
  'obsidianSearchNotes',
  'obsidianReadNote',
]);

/** Maximum model/tool rounds retained by the temporary global path. */
export const TOOL_CHAIN_MAX_STEPS = 3;

/** Explicit mapping from enabled preprocessing variants to their request tools. */
export const VARIANT_REQUEST_TOOL_NAMES: Record<VariantName, ToolName> = {
  grayscale: 'requestGrayscale',
  denoised: 'requestDenoised',
  sharpened: 'requestSharpened',
  clahe: 'requestClahe',
};
