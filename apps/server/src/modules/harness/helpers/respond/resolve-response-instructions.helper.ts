import {
  buildSnippetInstruction,
  resolveVariantInstructions,
  SNIPPET_TEMPLATE_PRESETS,
} from '@triplef/agent/prompts';

/** Resolve snippet-composed or variant-specific instructions for a response template. */
export function resolveResponseInstructions(
  template: string,
  prompt: string,
): string {
  const preset = SNIPPET_TEMPLATE_PRESETS[template];
  if (!preset) return resolveVariantInstructions(template, prompt);
  return buildSnippetInstruction(preset, preset.supportedLayouts);
}
