import type { VariantName } from '@triplef/agent/schemas';
import type { ToolResult } from '@triplef/ai-sdk';

/** Collect only enabled variants actually requested by successful request-tool results. */
export function collectToolRequestedVariants(
  toolResults: readonly ToolResult[],
  availableVariants: readonly VariantName[],
): VariantName[] {
  const requested = new Set<VariantName>();
  for (const toolResult of toolResults) {
    if (!toolResult.toolName.startsWith('request')) continue;
    if (!toolResult.result || typeof toolResult.result !== 'object') continue;
    const variant = (toolResult.result as { variant?: unknown }).variant;
    const available = availableVariants.find((name) => name === variant);
    if (available) requested.add(available);
  }
  return [...requested];
}
