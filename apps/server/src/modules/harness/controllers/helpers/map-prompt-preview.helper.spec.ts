import { describe, expect, it } from 'vitest';

import { mapPromptPreview } from './map-prompt-preview.helper.js';

describe('mapPromptPreview', () => {
  it('logs role and content length without exposing prompt text', () => {
    expect(
      mapPromptPreview({ role: 'user', content: 'private content' }),
    ).toEqual({ role: 'user', contentLength: 15 });
  });
});
