import { describe, expect, it } from 'vitest';

import { resolveObsidianWorkingNote } from './resolve-obsidian-working-note.helper.js';

describe('resolveObsidianWorkingNote', () => {
  it('adopts explicit create/open/update paths only', () => {
    expect(
      resolveObsidianWorkingNote(
        ['obsidianCreateNote'],
        [
          {
            toolName: 'obsidianCreateNote',
            result: { created: true, path: 'tripleF/Plan.md' },
          },
        ],
      ),
    ).toBe('tripleF/Plan.md');
  });

  it('does not retarget the binding for autonomous saves', () => {
    expect(
      resolveObsidianWorkingNote(
        [],
        [
          {
            toolName: 'obsidianCreateNote',
            result: { created: true, path: 'tripleF/Research.md' },
          },
        ],
        'tripleF/Existing.md',
      ),
    ).toBeUndefined();
  });

  it('clears only a confirmed missing or deleted current binding', () => {
    expect(
      resolveObsidianWorkingNote(
        ['obsidianReadNote'],
        [
          {
            toolName: 'obsidianReadNote',
            result: { ok: false, code: 'not_found', path: 'tripleF/Gone.md' },
          },
        ],
        'tripleF/Gone.md',
      ),
    ).toBeNull();
    expect(
      resolveObsidianWorkingNote(
        ['obsidianDeleteNote'],
        [
          {
            toolName: 'obsidianDeleteNote',
            result: { deleted: true, path: 'tripleF/Other.md' },
          },
        ],
        'tripleF/Current.md',
      ),
    ).toBeUndefined();
  });
});
