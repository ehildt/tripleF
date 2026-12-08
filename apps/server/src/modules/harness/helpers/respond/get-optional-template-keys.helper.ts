import {
  getSnippetTemplateKeys,
  isSnippetTemplate,
} from '@triplef/agent/prompts';

import { TEMPLATE_PLACEHOLDERS } from './template-placeholders.constant.js';

/** Return the optional renderable keys for one response template. */
export function getOptionalTemplateKeys(template: string): string[] {
  if (isSnippetTemplate(template)) {
    return getSnippetTemplateKeys(template).optionalKeys;
  }
  return TEMPLATE_PLACEHOLDERS[template]?.optional ?? [];
}
