import type { IntentResult } from '@triplef/agent/schemas';

import type { DomainUnitIntentSettings } from './create-domain-unit-intent-settings.helper.types.js';
import type { DomainUnitContext } from './domain-unit-context.model.js';

/** Map interpreted response settings into the isolated unit boundary. */
export function createDomainUnitIntentSettings(
  intent: IntentResult | undefined,
  domain: DomainUnitContext['domain'],
): DomainUnitIntentSettings {
  const isVision = domain === 'vision';
  return {
    ...(intent?.language ? { language: intent.language } : {}),
    ...(isVision && intent?.template
      ? { responseTemplate: intent.template }
      : {}),
    ...(isVision && intent?.prompt ? { responsePrompt: intent.prompt } : {}),
    getDate: intent?.getDate !== false,
  };
}
