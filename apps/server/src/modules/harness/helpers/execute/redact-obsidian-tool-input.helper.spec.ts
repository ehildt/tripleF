import { describe, expect, it } from 'vitest';

import { redactObsidianToolInput } from './redact-obsidian-tool-input.helper.js';

describe('redactObsidianToolInput', () => {
  it('omits note content, revisions, and replacement values', () => {
    expect(
      redactObsidianToolInput({
        path: 'tripleF/Design.md',
        operation: 'patchHeading',
        version: 'secret-revision',
        content: '# Sensitive design',
        value: { secret: true },
      }),
    ).toEqual({
      path: 'tripleF/Design.md',
      operation: 'patchHeading',
    });
  });
});
