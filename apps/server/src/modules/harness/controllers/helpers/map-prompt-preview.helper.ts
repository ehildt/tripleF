import type { Prompt } from '../../dtos/prompt.dto.js';

import type { PromptPreview } from './map-prompt-preview.helper.types.js';

/** Project a prompt into a content-free diagnostic shape. */
export function mapPromptPreview(prompt: Prompt): PromptPreview {
  return {
    role: prompt.role,
    contentLength: prompt.content?.length ?? 0,
  };
}
