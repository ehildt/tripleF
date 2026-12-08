import { describe, expect, it } from 'vitest';

import { getObsidianCurationToolNames } from './get-obsidian-curation-tool-names.helper.js';

describe('getObsidianCurationToolNames', () => {
  it('offers green autonomy without open or delete', () => {
    expect(getObsidianCurationToolNames(true, [])).toEqual([
      'obsidianSearchNotes',
      'obsidianReadNote',
      'obsidianCreateNote',
      'obsidianUpdateNote',
    ]);
  });

  it('defers open until an explicit create/update can complete', () => {
    expect(
      getObsidianCurationToolNames(false, [
        'obsidianCreateNote',
        'obsidianOpenNote',
      ]),
    ).toEqual([
      'obsidianSearchNotes',
      'obsidianReadNote',
      'obsidianCreateNote',
      'obsidianOpenNote',
    ]);
  });

  it('adds only an explicitly requested destructive operation', () => {
    expect(
      getObsidianCurationToolNames(true, ['obsidianDeleteNote']),
    ).toContain('obsidianDeleteNote');
    expect(getObsidianCurationToolNames(false, ['obsidianCreateNote'])).toEqual(
      ['obsidianSearchNotes', 'obsidianReadNote', 'obsidianCreateNote'],
    );
  });
});
