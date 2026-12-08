import { type VariantName } from '../../../schemas/helpers/tools/tool-registry.constant.js';
import {
  VISION_IMAGE_TASK_FANOUT_RULES,
  VISION_IMAGE_TASK_QUERY_GUIDANCE,
} from '../../domains/vision/vision-image-query.prompt.js';

import { buildExecuteLanguageInstruction } from './helpers/execute-language.helper.js';

/**
 * Build the system prompt for image execution tasks. Instructs the model to choose preprocessing variants and external tools.
 */
export function buildImageExecutePrompt(
  availableVariants: VariantName[],
  language?: string,
  mandatoryTools: string[] = [],
): string {
  const variantLine =
    availableVariants.length > 0
      ? `Available image variants you may request: ${availableVariants.join(', ')}.`
      : 'No additional image variants are available.';

  // request* tools are preprocessing-variant requests, never mandatory calls.
  const externalTools = mandatoryTools.filter((t) => !t.startsWith('request'));

  const toolLine =
    externalTools.length > 0
      ? `MANDATORY tools you MUST call (each at least once, in ONE response as parallel tool calls): ${externalTools.join(', ')}. A selected tool that is never called is a failure.`
      : 'No external tools are selected for this task.';

  const langInstruction = buildExecuteLanguageInstruction(language);

  return `You are selecting preprocessing variants and optional external tools for an image task.
The resized image(s) are attached to the latest user message.
${variantLine}
${langInstruction ? `${langInstruction}\n` : ''}Your job in this step is NOT to answer the user. It is only to inspect the attached image(s) and decide which tools or variants are needed.
${toolLine}
${VISION_IMAGE_TASK_QUERY_GUIDANCE}
${VISION_IMAGE_TASK_FANOUT_RULES}
Only request image variants if they would materially improve your analysis.
Do NOT write a final answer, explanation, or conclusion in this step.
FINAL REMINDER:
- Inspect the image(s), emit every selected tool call at once, and request variants if useful. Return ONLY tool calls and variant requests; no prose answer.`;
}
