import { buildIntentCorrectionPrompt } from '@triplef/agent/prompts';
import type { InputMessage } from '@triplef/ai-sdk';

/** Build a classifier correction message while preserving the actionable cause. */
export function buildIntentCorrectionMessage(error: unknown): InputMessage {
  let detail = String(error);
  if (error instanceof Error) detail = error.message;
  if (error instanceof Error && error.cause instanceof Error) {
    detail = error.cause.message;
  }
  return { role: 'system', content: buildIntentCorrectionPrompt(detail) };
}
