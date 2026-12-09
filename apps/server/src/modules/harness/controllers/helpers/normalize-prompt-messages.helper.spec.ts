import { describe, expect, it } from 'vitest';

import type { Prompt } from '../../dtos/prompt.dto.js';

import { normalizePromptMessages } from './normalize-prompt-messages.helper.js';

describe('normalizePromptMessages', () => {
  it('normalizes scalar input and strips non-message fields', () => {
    expect(
      normalizePromptMessages({
        role: 'user',
        content: 'private question',
        extra: 'discard',
      } as Prompt & { extra: string }),
    ).toEqual([{ role: 'user', content: 'private question' }]);
  });

  it('normalizes every array entry through the same projection', () => {
    expect(
      normalizePromptMessages([
        { role: 'user', content: 'first' },
        { role: 'assistant', content: 'second' },
      ]),
    ).toEqual([
      { role: 'user', content: 'first' },
      { role: 'assistant', content: 'second' },
    ]);
  });

  it('preserves an omitted prompt', () => {
    expect(normalizePromptMessages(undefined)).toBeUndefined();
  });
});
