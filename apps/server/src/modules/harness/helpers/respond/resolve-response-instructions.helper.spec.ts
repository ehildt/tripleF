import { describe, expect, it } from 'vitest';

import { resolveResponseInstructions } from './resolve-response-instructions.helper.js';

describe('resolveResponseInstructions', () => {
  it('builds snippet instructions for composed templates', () => {
    expect(resolveResponseInstructions('news', 'default')).toContain(
      'headline',
    );
  });

  it('uses the selected variant for other templates', () => {
    expect(resolveResponseInstructions('text', 'default')).toContain(
      'MODE: TEXT',
    );
    expect(resolveResponseInstructions('text', 'coding')).toContain(
      'MODE: TEXT — CODING',
    );
  });
});
