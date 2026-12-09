import { describe, expect, it } from 'vitest';

import { getObsidianCurationToolNames } from './get-obsidian-curation-tool-names.helper.js';

describe('getObsidianCurationToolNames', () => {
  it('maps create/update grants without granting open or delete', () => {
    expect(getObsidianCurationToolNames(['create', 'update'])).toEqual([
      'obsidianSearchNotes',
      'obsidianReadNote',
      'obsidianCreateNote',
      'obsidianUpdateNote',
    ]);
  });

  it('maps an explicit open grant alongside create', () => {
    expect(getObsidianCurationToolNames(['create', 'open'])).toEqual([
      'obsidianSearchNotes',
      'obsidianReadNote',
      'obsidianCreateNote',
      'obsidianOpenNote',
    ]);
  });

  it('adds only an explicitly requested destructive operation', () => {
    expect(getObsidianCurationToolNames(['delete'])).toContain(
      'obsidianDeleteNote',
    );
    expect(getObsidianCurationToolNames(['create'])).toEqual([
      'obsidianSearchNotes',
      'obsidianReadNote',
      'obsidianCreateNote',
    ]);
  });
});
