import { describe, expect, it } from 'vitest';

import { buildClassifySystemPrompt } from './build-classify-system-prompt.helper.js';

describe('buildClassifySystemPrompt', () => {
  it('adds only the supplied timestamp', () => {
    expect(
      buildClassifySystemPrompt('Base prompt', '2026-12-08T18:00:00Z'),
    ).toBe(
      'Base prompt\n\nCurrent date and time: 2026-12-08T18:00:00Z\nUse this temporal context when classifying time-sensitive requests.',
    );
  });
});
