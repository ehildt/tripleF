import type {
  IntentResult,
  ToolName,
  VariantName,
} from '@triplef/agent/schemas';

import { VARIANT_REQUEST_TOOL_NAMES } from '../../services/execution/legacy-tool-execution.constant.js';

/** Resolve the temporary global tool vocabulary, including enabled Vision request bridges. */
export function resolveLegacyToolNames(
  intent: IntentResult,
  requestedVariants: readonly VariantName[],
): ToolName[] {
  return [
    ...intent.tools.filter((name) => !name.startsWith('request')),
    ...requestedVariants.map((variant) => VARIANT_REQUEST_TOOL_NAMES[variant]),
  ];
}
