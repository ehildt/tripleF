import type { ToolName, VariantName } from '@triplef/agent/schemas';

import type { ExecutableToolName } from '../tools/tool-selection.service.types.js';

/** Tools whose follow-up decisions require a bounded multi-round model loop. */
export const CHAINED_TOOL_NAMES: ReadonlySet<ExecutableToolName> = new Set([
  'memory-partition-delete',
  'encyclopedia-search',
  'encyclopedia-read',
]);

/** Maximum model/tool rounds for research that includes chained tools. */
export const TOOL_CHAIN_MAX_STEPS = 3;

/** Statically typed mapping from image variants to their request tools. */
export const VARIANT_REQUEST_TOOL_NAMES: Readonly<
  Record<VariantName, ToolName>
> = {
  grayscale: 'requestGrayscale',
  denoised: 'requestDenoised',
  sharpened: 'requestSharpened',
  clahe: 'requestClahe',
};
