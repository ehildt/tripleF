import { describe, expect, it } from 'vitest';

import { shouldRunObsidianCuration } from './should-run-obsidian-curation.helper.js';

describe('shouldRunObsidianCuration', () => {
  it('does nothing for ordinary yellow-mode chat', () => {
    expect(shouldRunObsidianCuration(false, ['serperWebSearch'])).toBe(false);
  });

  it('runs for autonomous mode or an explicit write', () => {
    expect(shouldRunObsidianCuration(true, [])).toBe(true);
    expect(shouldRunObsidianCuration(false, ['obsidianCreateNote'])).toBe(true);
  });
});
