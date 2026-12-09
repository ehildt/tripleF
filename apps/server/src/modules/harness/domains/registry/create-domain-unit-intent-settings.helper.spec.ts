import type { IntentResult } from '@triplef/agent/schemas';
import { describe, expect, it } from 'vitest';

import { createDomainUnitIntentSettings } from './create-domain-unit-intent-settings.helper.js';

const intent = {
  language: 'en',
  template: 'describe',
  prompt: 'detailed',
  getDate: false,
} as IntentResult;

describe('createDomainUnitIntentSettings', () => {
  it('exposes language and recency without terminal Vision settings to Research', () => {
    expect(createDomainUnitIntentSettings(intent, 'research')).toEqual({
      language: 'en',
      getDate: false,
    });
  });

  it('exposes response template and prompt only to Vision', () => {
    expect(createDomainUnitIntentSettings(intent, 'vision')).toEqual({
      language: 'en',
      responseTemplate: 'describe',
      responsePrompt: 'detailed',
      getDate: false,
    });
  });

  it('defaults recency to enabled when intent is absent', () => {
    expect(createDomainUnitIntentSettings(undefined, 'research')).toEqual({
      getDate: true,
    });
  });
});
