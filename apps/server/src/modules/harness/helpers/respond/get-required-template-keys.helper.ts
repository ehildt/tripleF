import {
  getSnippetTemplateKeys,
  isSnippetTemplate,
} from '@triplef/agent/prompts';

import { TEMPLATE_PLACEHOLDERS } from './template-placeholders.constant.js';

/** Return the required renderable keys for one response template. */
export function getRequiredTemplateKeys(template: string): string[] {
  if (isSnippetTemplate(template)) {
    return getSnippetTemplateKeys(template).requiredKeys;
  }
  return TEMPLATE_PLACEHOLDERS[template]?.required ?? [];
}
