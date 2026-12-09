import { buildIntentCorrectionPrompt } from '@triplef/agent/prompts';
import type { InputMessage } from '@triplef/ai-sdk';

/** Build a classifier correction message while preserving the actionable cause. */
export function buildIntentCorrectionMessage(error: unknown): InputMessage {
  let detail = String(error);
  if (error instanceof Error) detail = error.message;
  if (error instanceof Error && error.cause instanceof Error) {
    detail = error.cause.message;
  }
  const hints: string[] = [];
  if (
    detail.includes('input') &&
    (detail.includes('executionPlan') || detail.includes('unsupported input'))
  ) {
    hints.push(
      'For executionPlan units, omit the input property entirely unless the selected domain description explicitly advertises an exact task descriptor. Never emit input: null, input: {}, or an invented dataType/schemaVersion. Research, Media, Commerce, Places, Finance, Memory, and Knowledge units normally omit input. Vision units must omit input too: the server binds the exact vision.task after interpretation. Use one Vision unit for all attached images and one per PDF document, never one unit per page.',
    );
  }
  if (detail.includes('Legacy tool selections')) {
    hints.push(
      'Replace legacy-only tool names with explicit executionPlan units for the required domains, and set tools to []. Do not downgrade a tool-backed request to Assistant-only work.',
    );
  }
  return {
    role: 'system',
    content: `${buildIntentCorrectionPrompt(detail)}${hints.length ? `\n${hints.join('\n')}` : ''}`,
  };
}
